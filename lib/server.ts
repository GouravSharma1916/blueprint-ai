import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ApiError, requireEnv } from "@/lib/api";

let supabaseAdmin: SupabaseClient | undefined;

export function getSupabaseAdmin(): SupabaseClient {
  if (!supabaseAdmin) {
    supabaseAdmin = createClient(
      requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
      requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );
  }
  return supabaseAdmin;
}

export function getOpenRouterApiKey(): string {
  return requireEnv("OPENROUTER_API_KEY");
}

export async function fetchOpenRouter(
  body: Record<string, unknown>,
  timeoutMs = 60_000
): Promise<Response> {
  return fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getOpenRouterApiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  }).catch((error: unknown) => {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new ApiError("The AI provider timed out", 504);
    }
    throw new ApiError("Could not reach the AI provider", 502);
  });
}
