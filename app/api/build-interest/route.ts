// app/api/build-interest/route.ts
import { auth, clerkClient } from "@clerk/nextjs/server";
import {
  ApiError,
  clientRateLimitKey,
  enforceRateLimit,
  jsonError,
  parseJson,
} from "@/lib/api";
import { buildInterestSchema } from "@/lib/schemas";
import { getSupabaseAdmin } from "@/lib/server";

export async function POST(req: Request) {
  try {
    const body = await parseJson(req, buildInterestSchema);
    const { blueprint_id, response, feedback, email, image_url } = body;

    // Try to get logged-in user
    const { userId } = await auth();
    enforceRateLimit(clientRateLimitKey(req, userId), {
      limit: 10,
      windowMs: 10 * 60 * 1000,
    });

    // Guest users must provide an email
    if (!userId && !email) {
      return Response.json({ error: "Email required for guests" }, { status: 400 });
    }

    // For signed-in users, prefer the email/image the client sent (from Clerk's
    // useUser() hook). If for some reason the client didn't send one, fall back
    // to fetching it server-side from Clerk directly so we never save it empty.
    let resolvedEmail = email ?? null;
    let resolvedImageUrl = image_url ?? null;

    if (userId && (!resolvedEmail || !resolvedImageUrl)) {
      try {
        const client = await clerkClient();
        const user = await client.users.getUser(userId);
        if (!resolvedEmail) {
          resolvedEmail = user.emailAddresses?.[0]?.emailAddress ?? null;
        }
        if (!resolvedImageUrl) {
          resolvedImageUrl = user.imageUrl ?? null;
        }
      } catch (e) {
        console.error("Clerk user lookup failed:", e);
        // not fatal — we still save the response even without email/image
      }
    }

    const { error } = await getSupabaseAdmin().from("build_interest").insert({
      clerk_user_id: userId ?? null,
      blueprint_id,
      response,            // "yes" | "maybe" | "no"
      feedback: feedback ?? null,
      guest_email: userId ? null : email,
      email: resolvedEmail,
      image_url: resolvedImageUrl,
    });

    if (error) {
      console.error("Supabase build-interest insert error:", error);
      throw new ApiError("Could not save response", 500);
    }

    return Response.json({ success: true });
  } catch (error: unknown) {
    return jsonError(error);
  }
}