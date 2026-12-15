// app/api/generate-mvp/route.ts
export const runtime = "nodejs"; // need Node buffers for zipping + the Supabase service client
export const maxDuration = 300;  // Vercel Pro+ only — Hobby caps at 60s regardless of this value

import { auth } from "@clerk/nextjs/server";
import JSZip from "jszip";
import { transform as esbuildTransform } from "esbuild";
import { z } from "zod";
import {
  ApiError,
  clientRateLimitKey,
  enforceRateLimit,
  jsonError,
  parseJson,
  parseQueryParam,
} from "@/lib/api";
import { blueprintSchema, generateMvpSchema } from "@/lib/schemas";
import { fetchOpenRouter, getSupabaseAdmin } from "@/lib/server";

const MAX_FILES = 8;

interface FileManifestEntry { path: string; purpose: string; }
interface GeneratedFile { path: string; content: string; }
interface FileVerification {
  path: string;
  syntaxOk: boolean;
  syntaxError?: string;
  neededFix?: boolean;
  unresolvedImports?: string[];
}

interface Verification {
  files: FileVerification[];
  unresolvedImports: Record<string, string[]>;
}

interface OpenRouterResponse {
  choices?: Array<{ message?: { content?: unknown } }>;
}

const generatedFileSchema = z.object({
  path: z.string(),
  content: z.string(),
});

const verificationSchema = z.object({
  files: z.array(
    z.object({
      path: z.string(),
      syntaxOk: z.boolean(),
      syntaxError: z.string().optional(),
      neededFix: z.boolean().optional(),
      unresolvedImports: z.array(z.string()).optional(),
    })
  ),
  unresolvedImports: z.record(z.string(), z.array(z.string())),
});

async function callLLM(prompt: string, maxTokens = 1800): Promise<string> {
  const res = await fetchOpenRouter({
    model: "deepseek/deepseek-chat",
    messages: [{ role: "user", content: prompt }],
    temperature: 0.4,
    max_tokens: maxTokens,
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`LLM call failed (${res.status}): ${errText.slice(0, 300)}`);
  }
  const data = (await res.json()) as OpenRouterResponse;
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("LLM returned an empty response");
  }
  return content;
}

// Strips accidental ```markdown fences``` — models do this even when told not to.
function stripFences(text: string): string {
  return text.replace(/^```[a-zA-Z]*\n?/, "").replace(/```\s*$/, "").trim();
}

// ── Syntax verification via esbuild's parser. No node_modules or bundling
// required — this is a pure parse/transform check, so it catches broken JSX,
// unclosed braces, and malformed syntax without needing a real build. ──
async function checkSyntax(path: string, content: string): Promise<{ ok: boolean; error?: string }> {
  const ext = path.split(".").pop() ?? "";
  const loaderMap: Record<string, "ts" | "tsx" | "js" | "jsx"> = {
    ts: "ts", tsx: "tsx", js: "js", jsx: "jsx",
  };
  const loader = loaderMap[ext];
  if (!loader) return { ok: true }; // not a JS/TS file (README, .env, sql) — skip

  try {
    await esbuildTransform(content, { loader, jsx: "automatic" });
    return { ok: true };
  } catch (error: unknown) {
    const esbuildError = error as {
      errors?: Array<{ text?: string; location?: { line?: number } }>;
      message?: string;
    };
    const first = esbuildError.errors?.[0];
    const msg = first?.text || esbuildError.message || "Unknown syntax error";
    const line = first?.location?.line;
    return { ok: false, error: line ? `Line ${line}: ${msg}` : msg };
  }
}

// One targeted retry: send the model the exact esbuild error and ask it to
// fix ONLY that. Cheaper and more reliable than regenerating from scratch.
async function fixSyntaxError(path: string, badContent: string, error: string): Promise<string> {
  const fixPrompt = `This file has a syntax error caught by a parser. Fix it and output ONLY the corrected raw file content — no markdown fences, no explanation, no preamble.

FILE: ${path}
PARSER ERROR: ${error}

ORIGINAL FILE CONTENT:
${badContent}

Fix the exact syntax error above. Do not change anything else about the file's logic or structure.`;
  const fixed = await callLLM(fixPrompt, 1800);
  return stripFences(fixed);
}

// ── Local import resolution check. Extracts relative (./  ../) and alias
// (@/) imports and verifies they point to a file that actually exists in the
// generated set. This is informational only — flagged, not auto-fixed, since
// guessing the "correct" fix for a broken import is riskier than surfacing it. ──
function extractLocalImports(content: string): string[] {
  const regex = /(?:import|from)\s+['"](\.[^'"]+|@\/[^'"]+)['"]/g;
  return [...content.matchAll(regex)].map(m => m[1]);
}

function normalizePath(path: string): string {
  const stack: string[] = [];
  for (const part of path.split("/")) {
    if (part === "." || part === "") continue;
    if (part === "..") stack.pop();
    else stack.push(part);
  }
  return stack.join("/");
}

function resolveImport(importPath: string, currentFilePath: string, allPaths: string[]): boolean {
  let resolved: string;
  if (importPath.startsWith("@/")) {
    resolved = importPath.slice(2);
  } else {
    const dir = currentFilePath.split("/").slice(0, -1).join("/");
    resolved = normalizePath(dir ? `${dir}/${importPath}` : importPath);
  }
  const candidates = [
    resolved, `${resolved}.ts`, `${resolved}.tsx`, `${resolved}.js`, `${resolved}.jsx`,
    `${resolved}/index.ts`, `${resolved}/index.tsx`,
  ];
  return candidates.some(c => allPaths.includes(c));
}

function checkImports(files: GeneratedFile[]): Record<string, string[]> {
  const allPaths = files.map(f => f.path);
  const unresolved: Record<string, string[]> = {};
  for (const f of files) {
    const ext = f.path.split(".").pop() ?? "";
    if (!["ts", "tsx", "js", "jsx"].includes(ext)) continue;
    const imports = extractLocalImports(f.content);
    const bad = imports.filter(imp => !resolveImport(imp, f.path, allPaths));
    if (bad.length > 0) unresolved[f.path] = bad;
  }
  return unresolved;
}

// ── GET: check whether this blueprint already has a build, without regenerating.
// Returns file paths + verification summary so the frontend can show a
// transparent "here's what's inside and its verification status" list. ──
export async function GET(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const blueprint_id = parseQueryParam(
      new URL(req.url).searchParams.get("blueprint_id"),
      generateMvpSchema.shape.blueprint_id,
      "blueprint_id"
    );

    const { data, error } = await getSupabaseAdmin()
      .from("mvp_generations")
      .select("files, verification, created_at")
      .eq("blueprint_id", blueprint_id)
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (error) {
      console.error("Supabase MVP lookup error:", error);
      throw new ApiError("Could not load generated MVP", 500);
    }
    if (!data) return Response.json({ generated: false });

    const files = z.array(generatedFileSchema).parse(data.files).map(f => ({ path: f.path }));
    return Response.json({
      generated: true,
      createdAt: data.created_at,
      files,
      verification: data.verification ?? null,
    });

  } catch (error: unknown) {
    return jsonError(error);
  }
}

export async function POST(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
    enforceRateLimit(clientRateLimitKey(req, userId), {
      limit: 3,
      windowMs: 10 * 60 * 1000,
    });

    const { blueprint_id } = await parseJson(req, generateMvpSchema);

    const { data: bpRow, error: bpErr } = await getSupabaseAdmin()
      .from("blueprints")
      .select("id, blueprint")
      .eq("clerk_user_id", userId)
      .eq("id", blueprint_id)
      .single();

    if (bpErr || !bpRow) {
      return Response.json({ error: "Blueprint not found for this account" }, { status: 404 });
    }

    const blueprint = blueprintSchema.parse(bpRow.blueprint);
    const mvpSection = blueprint.sections.find((s) => s.number === 6);
    const startupSummary = blueprint.sections.find((s) => s.number === 1)?.content ?? "";
    const stack: string[] = blueprint.buildEstimate?.recommendedStack ?? [];
    const featureBreakdown = blueprint.buildEstimate?.breakdown ?? [];

    if (!mvpSection) {
      return Response.json(
        { error: "This blueprint has no MVP Scope section (Section 6) — cannot generate files" },
        { status: 400 }
      );
    }

    let files: GeneratedFile[];
    let verification: Verification | null = null;

    const { data: cached } = await getSupabaseAdmin()
      .from("mvp_generations")
      .select("files, verification")
      .eq("blueprint_id", blueprint_id)
      .maybeSingle();

    if (cached?.files) {
      files = z.array(generatedFileSchema).parse(cached.files);
      verification = cached.verification ? verificationSchema.parse(cached.verification) : null;
    } else {
      // ── PASS 1: file manifest ──
      const manifestPrompt = `You are a senior full-stack engineer scoping the file structure for an MVP.

STARTUP SUMMARY:
${startupSummary}

MVP SCOPE (the ONLY features to build — do not add anything beyond this):
${mvpSection.content}

RECOMMENDED STACK:
${stack.join(", ") || "Next.js, Supabase, Clerk, Vercel"}

FEATURE BUILD BREAKDOWN:
${featureBreakdown.map((f) => `- ${f.feature} (${f.complexity})`).join("\n")}

Output a JSON manifest of the CODE files needed to build exactly these MVP features.
Do NOT include README, .env, database schema, or a shared types file — those are generated separately.
Max ${MAX_FILES} files. Order by dependency (shared/lib files first, UI components after). Use realistic paths for the stated stack (e.g. for Next.js App Router: "app/page.tsx", "app/api/.../route.ts", "components/Foo.tsx", "lib/foo.ts").

Output ONLY this JSON, nothing else, no markdown fences:
{
  "appName": "short kebab-case app name",
  "files": [
    { "path": "...", "purpose": "one sentence tied to a specific MVP feature" }
  ]
}`;

      const manifestRaw = await callLLM(manifestPrompt, 1200);
      let manifest: { appName: string; files: FileManifestEntry[] };
      try {
        manifest = JSON.parse(stripFences(manifestRaw)) as {
          appName: string;
          files: FileManifestEntry[];
        };
      } catch {
        return Response.json(
          { error: "Failed to parse file manifest from model", detail: manifestRaw.slice(0, 300) },
          { status: 502 }
        );
      }

      const manifestFiles = (manifest.files || []).slice(0, MAX_FILES);
      if (manifestFiles.length === 0) {
        return Response.json({ error: "Model returned an empty file manifest" }, { status: 502 });
      }

      const fileListForContext = manifestFiles.map(f => `${f.path} — ${f.purpose}`).join("\n");

      // ── PASS 1.5 (NEW): shared contracts file. Generated BEFORE the
      // per-file loop, with REAL content (not a one-line summary) fed into
      // every subsequent prompt. This is what actually fixes cross-file
      // mismatches — prop names, types, API shapes — instead of hoping
      // the model guesses consistently across separate isolated calls. ──
      const contractsPrompt = `You are defining the shared TypeScript contracts for an MVP codebase BEFORE any component or route is written, so every file can import from it and stay consistent.

STARTUP SUMMARY:
${startupSummary}

MVP SCOPE:
${mvpSection.content}

FILES THAT WILL BE BUILT AGAINST THIS CONTRACT:
${fileListForContext}

Write a single TypeScript file containing:
- Interfaces/types for every core data entity implied by the MVP scope (e.g. the shape of a row in the database, matching what Supabase would return)
- Prop type interfaces for any shared/reusable UI components implied by the file list
- Request/response type shapes for any API routes implied by the file list

Output ONLY the raw TypeScript content. No markdown fences, no explanation. This file will be saved as lib/types.ts and imported by other files.`;

      const contractsContent = stripFences(await callLLM(contractsPrompt, 1200));
      const contractsFile: GeneratedFile = { path: "lib/types.ts", content: contractsContent };

      // ── PASS 2: generate each file, now with REAL prior content as context
      // (contracts file in full, plus every file generated so far in full) —
      // not just a path+purpose summary. Sequential on purpose, same as
      // before, to isolate failures and avoid rate limits. ──
      const generatedFiles: GeneratedFile[] = [contractsFile];

      for (const f of manifestFiles) {
        const priorFilesContext = generatedFiles
          .map(gf => `// ── ${gf.path} ──\n${gf.content}`)
          .join("\n\n");

        const filePrompt = `You are writing ONE file for a real MVP codebase — not a demo, not a placeholder.

FULL FILE MANIFEST (context only, for matching remaining paths — you are writing ONLY the file marked below):
${fileListForContext}

ACTUAL CONTENT OF FILES ALREADY WRITTEN (import from these using the exact types/exports shown — do not invent different shapes):
${priorFilesContext}

STARTUP SUMMARY:
${startupSummary}

MVP SCOPE:
${mvpSection.content}

STACK:
${stack.join(", ")}

NOW WRITE THIS FILE: ${f.path}
PURPOSE: ${f.purpose}

Rules:
- Output ONLY the raw file content. No markdown fences, no explanation, no preamble, no postamble.
- Code must be functional and minimal, directly implementing the stated purpose.
- Import shared types from "lib/types.ts" using the exact interface names shown above — do not redefine them locally.
- Match prop names, types, and function signatures EXACTLY to what's shown in the already-written files above.
- Reference the actual feature names from the MVP scope above, not generic placeholders like "Feature 1".
- If this file needs environment variables, use standard conventional names (e.g. process.env.NEXT_PUBLIC_SUPABASE_URL) — do not invent nonstandard variable names.`;

        const contentRaw = await callLLM(filePrompt, 1800);
        generatedFiles.push({ path: f.path, content: stripFences(contentRaw) });
      }

      // ── README, .env.example, schema — same as before, but schema now
      // gets the real contracts file so table columns actually match what
      // the code queries, instead of being generated blind to it. ──
      const readmePrompt = `Write a README.md for this specific MVP repo.

STARTUP SUMMARY:
${startupSummary}

MVP FEATURES:
${mvpSection.content}

STACK:
${stack.join(", ")}

FILES IN THIS REPO:
${fileListForContext}
lib/types.ts, README.md, .env.example${stack.some(s => /supabase/i.test(s)) ? ", supabase/schema.sql" : ""}

Include: 1) what this app actually does (use the real idea above, not generic placeholder text), 2) the MVP feature list, 3) setup steps (install, env vars from .env.example, run command) matching the stack above, 4) a short note that this was scaffolded by Blueprint AI and needs review before production.
Output ONLY the markdown content, no fences.`;
      let readme = stripFences(await callLLM(readmePrompt, 900));

      const envPrompt = `Based on this stack: ${stack.join(", ")}, output a .env.example file.
List only the environment variable names a developer setting this up would actually need (e.g. NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, Clerk env vars, Stripe keys, an LLM API key — only include ones relevant to the stack given, do not include ones that don't apply).
One VAR=placeholder per line, with a one-line comment above each explaining what it's for.
Output ONLY the file content, no fences.`;
      const envExample = stripFences(await callLLM(envPrompt, 500));
      generatedFiles.push({ path: ".env.example", content: envExample });

      if (stack.some(s => /supabase/i.test(s))) {
        const schemaPrompt = `Write a Postgres schema.sql for Supabase modeling the data needed for these MVP features:
${mvpSection.content}

SHARED TYPESCRIPT CONTRACTS THIS SCHEMA MUST MATCH (column names/types must align with these interfaces):
${contractsContent}

Include: tables with columns/types, primary keys, foreign keys where relevant, and either real Row Level Security policy SQL per table or a clearly marked TODO comment if you're not confident in the exact policy.
Output ONLY SQL, no fences, no explanation.`;
        const schema = stripFences(await callLLM(schemaPrompt, 900));
        generatedFiles.push({ path: "supabase/schema.sql", content: schema });
      }

      // ── VERIFICATION PASS (NEW): syntax-check every code file via esbuild.
      // One retry per failing file with the exact parser error fed back in.
      // Anything still broken after the retry is flagged honestly, not hidden. ──
      const fileVerifications: FileVerification[] = [];
      for (const gf of generatedFiles) {
        const ext = gf.path.split(".").pop() ?? "";
        if (!["ts", "tsx", "js", "jsx"].includes(ext)) continue;

        let result = await checkSyntax(gf.path, gf.content);
        let neededFix = false;

        if (!result.ok) {
          neededFix = true;
          try {
            const fixed = await fixSyntaxError(gf.path, gf.content, result.error ?? "Unknown error");
            const retryResult = await checkSyntax(gf.path, fixed);
            if (retryResult.ok) {
              gf.content = fixed; // apply the fix in place
              result = retryResult;
            } else {
              result = retryResult; // still broken — keep the fixed attempt anyway, flag it
              gf.content = fixed;
            }
          } catch {
            // fix attempt itself failed (LLM error) — keep original, flag as broken
          }
        }

        fileVerifications.push({
          path: gf.path,
          syntaxOk: result.ok,
          syntaxError: result.error,
          neededFix,
        });
      }

      const unresolvedImports = checkImports(generatedFiles);
      for (const [path, imports] of Object.entries(unresolvedImports)) {
        const existing = fileVerifications.find(v => v.path === path);
        if (existing) existing.unresolvedImports = imports;
      }

      verification = { files: fileVerifications, unresolvedImports };

      // ── Append a deterministic (non-LLM) verification summary to the README
      // so this is an honest, mechanically-generated report, not a claim. ──
      const brokenFiles = fileVerifications.filter(v => !v.syntaxOk);
      const fixedFiles = fileVerifications.filter(v => v.neededFix && v.syntaxOk);
      const importIssues = Object.keys(unresolvedImports);

      readme += `\n\n---\n\n## Code Verification\n\nThis build was checked automatically before being zipped:\n\n`;
      readme += `- **Syntax check:** ${fileVerifications.length - brokenFiles.length}/${fileVerifications.length} files passed a parser check (esbuild)\n`;
      if (fixedFiles.length > 0) {
        readme += `- **Auto-fixed:** ${fixedFiles.length} file(s) had a syntax error that was automatically corrected: ${fixedFiles.map(f => f.path).join(", ")}\n`;
      }
      if (brokenFiles.length > 0) {
        readme += `\n### ⚠️ Needs review before use\n\nThese files still have a syntax error after an automatic fix attempt — check them manually:\n\n`;
        for (const f of brokenFiles) {
          readme += `- \`${f.path}\`: ${f.syntaxError}\n`;
        }
      }
      if (importIssues.length > 0) {
        readme += `\n### Import paths to double-check\n\nThese local imports didn't resolve to a generated file — may need a path fix:\n\n`;
        for (const path of importIssues) {
          readme += `- \`${path}\` imports: ${unresolvedImports[path].join(", ")}\n`;
        }
      }
      if (brokenFiles.length === 0 && importIssues.length === 0) {
        readme += `\nNo syntax errors or unresolved local imports detected. This does not guarantee the app builds or runs correctly — no full \`npm install && npm run build\` has been performed — but the code is structurally sound.\n`;
      }

      generatedFiles.push({ path: "README.md", content: readme });
      files = generatedFiles;

      const { error: cacheErr } = await getSupabaseAdmin()
        .from("mvp_generations")
        .upsert(
          { blueprint_id, clerk_user_id: userId, files, verification },
          { onConflict: "blueprint_id" }
        );
      if (cacheErr) {
        console.error("Failed to cache mvp_generations row:", cacheErr.message);
      }
    }

    // ── Zip and return ──
    const zip = new JSZip();
    for (const f of files) {
      zip.file(f.path, f.content);
    }
    const zipBuffer = await zip.generateAsync({ type: "arraybuffer" });

    return new Response(zipBuffer, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="mvp.zip"`,
      },
    });

  } catch (error: unknown) {
    return jsonError(error);
  }
}