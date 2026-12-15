import { auth } from "@clerk/nextjs/server";
import { ApiError, jsonError, parseQueryParam } from "@/lib/api";
import { generateMvpSchema } from "@/lib/schemas";
import { getSupabaseAdmin } from "@/lib/server";

export async function GET(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const rawId = searchParams.get("id");
    const id = rawId
      ? parseQueryParam(rawId, generateMvpSchema.shape.blueprint_id, "id")
      : null;

    // single blueprint by id
    if (id) {
      const { data, error } = await getSupabaseAdmin()
        .from("blueprints")
        .select("id, score, created_at, answers, blueprint")
        .eq("clerk_user_id", userId)
        .eq("id", id)
        .single();

      if (error) {
        console.error("Supabase blueprint lookup error:", error);
        throw new ApiError("Could not load blueprint", 500);
      }
      return Response.json({ blueprint: data });
    }

    // all blueprints for dashboard
    const { data, error } = await getSupabaseAdmin()
      .from("blueprints")
      .select("id, score, created_at, answers, blueprint")
      .eq("clerk_user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Supabase blueprints lookup error:", error);
      throw new ApiError("Could not load blueprints", 500);
    }
    return Response.json({ blueprints: data });

  } catch (error: unknown) {
    return jsonError(error);
  }
}