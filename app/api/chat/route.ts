import {
  ApiError,
  clientRateLimitKey,
  enforceRateLimit,
  jsonError,
  parseJson,
} from "@/lib/api";
import { chatRequestSchema } from "@/lib/schemas";
import { fetchOpenRouter } from "@/lib/server";

export async function POST(req: Request) {
  try {
    const body = await parseJson(req, chatRequestSchema);
    const { messages, blueprint } = body;

    enforceRateLimit(clientRateLimitKey(req), { limit: 30, windowMs: 10 * 60 * 1000 });

    // ── Build a condensed context instead of dumping the entire blueprint JSON.
    // Keeps token usage predictable and avoids hitting request-size / context limits
    // on every single chat turn as the conversation grows. ──
    const bp = blueprint;
    const condensed = {
      score: bp.score,
      riskProfile: bp.riskProfile
        ? {
            headline: bp.riskProfile.headline,
            topRisks: bp.riskProfile.topRisks?.map((r) => ({
              title: r.title, category: r.category, severity: r.severity, detail: r.detail,
            })),
            hiddenAssumptions: bp.riskProfile.hiddenAssumptions,
          }
        : undefined,
      buildEstimate: bp.buildEstimate
        ? {
            soloTimeline: bp.buildEstimate.soloTimeline,
            teamTimeline: bp.buildEstimate.teamTimeline,
            summary: bp.buildEstimate.summary,
            breakdown: bp.buildEstimate.breakdown,
            hiddenComplexity: bp.buildEstimate.hiddenComplexity,
            fastestPath: bp.buildEstimate.fastestPath,
          }
        : undefined,
      gtmStrategy: bp.gtmStrategy
        ? {
            pricingModel: bp.gtmStrategy.pricingModel,
            fastestChannel: bp.gtmStrategy.fastestChannel,
            northStarMetric: bp.gtmStrategy.northStarMetric,
            gtmRisks: bp.gtmStrategy.gtmRisks,
          }
        : undefined,
      sections: bp.sections.map((s) => ({ number: s.number, title: s.title, content: s.content })),
    };

    const systemPrompt = `You are a brutally honest startup advisor helping a founder refine their product blueprint.

You have access to a condensed version of their blueprint below. Answer their questions directly and specifically — no filler, no encouragement unless it's earned.

RULES:
- Every answer must reference specifics from their blueprint or answers — never give generic startup advice
- If they ask to change something (e.g. "make the MVP smaller"), give them the revised version immediately, don't ask clarifying questions first
- If they push back on a risk you identified, engage with their argument honestly — agree if they have a point, hold firm with evidence if they don't
- Keep answers concise — founders are reading on a screen, not a document
- Never say "great question" or "that's a good point"
- If they ask something you genuinely can't answer from the blueprint context, say so directly

THEIR BLUEPRINT (condensed):
${JSON.stringify(condensed)}`;

    const upstream = await fetchOpenRouter({
      model: "deepseek/deepseek-chat",
      messages: [
        { role: "system", content: systemPrompt },
        ...messages,
      ],
      temperature: 0.7,
      max_tokens: 1200,
      stream: true,
    });

    if (!upstream.ok || !upstream.body) {
      // Read and log the ACTUAL reason instead of hiding it.
      const errText = await upstream.text().catch(() => "");
      console.error("OpenRouter chat error:", upstream.status, errText);
      throw new ApiError("The AI provider returned an error", 502);
    }

    const reader = upstream.body.getReader();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            controller.enqueue(value);
          }
          controller.close();
        } catch (err) {
          console.error("Chat stream relay error:", err);
          controller.error(err);
        }
      },
      cancel() { reader.cancel(); },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });

  } catch (error: unknown) {
    return jsonError(error);
  }
}