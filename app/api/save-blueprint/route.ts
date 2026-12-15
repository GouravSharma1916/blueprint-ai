import { auth } from "@clerk/nextjs/server";
import {
  ApiError,
  clientRateLimitKey,
  enforceRateLimit,
  jsonError,
  parseJson,
} from "@/lib/api";
import { blueprintAnswersSchema, saveBlueprintSchema } from "@/lib/schemas";
import { getSupabaseAdmin } from "@/lib/server";

export async function POST(req: Request) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    enforceRateLimit(clientRateLimitKey(req, userId), {
      limit: 20,
      windowMs: 10 * 60 * 1000,
    });

    const body = await parseJson(req, saveBlueprintSchema);
    const { answers, blueprint, score } = body;

    let parsedAnswers = null;
    if (answers) {
      try {
        const candidate = typeof answers === "string" ? JSON.parse(answers) : answers;
        parsedAnswers = blueprintAnswersSchema.parse(candidate);
      } catch {
        throw new ApiError("Invalid answers", 400);
      }
    }

    const { data, error } = await getSupabaseAdmin()
      .from("blueprints")
      .insert({
        clerk_user_id: userId,
        answers: parsedAnswers,
        blueprint: blueprint,
        score: score,
      })
      .select("id")
      .single();

    if (error) {
      console.error("Supabase insert error:", error);
      throw new ApiError("Could not save blueprint", 500);
    }

    return Response.json({ success: true, id: data.id });

  } catch (error: unknown) {
    return jsonError(error);
  }
}