import { ZodError, type ZodType } from "zod";

const DEFAULT_MAX_BODY_BYTES = 256 * 1024;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details?: unknown
  ) {
    super(message);
  }
}

export function jsonError(error: unknown): Response {
  if (error instanceof ApiError) {
    return Response.json(
      { error: error.message, ...(error.details ? { details: error.details } : {}) },
      { status: error.status }
    );
  }

  console.error("Unhandled API error:", error);
  return Response.json({ error: "Internal server error" }, { status: 500 });
}

export async function parseJson<T>(
  request: Request,
  schema: ZodType<T>,
  maxBytes = DEFAULT_MAX_BODY_BYTES
): Promise<T> {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxBytes) {
    throw new ApiError("Request body is too large", 413);
  }

  let text: string;
  try {
    text = await request.text();
  } catch {
    throw new ApiError("Could not read request body", 400);
  }

  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    throw new ApiError("Request body is too large", 413);
  }

  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new ApiError("Request body must be valid JSON", 400);
  }

  try {
    return schema.parse(value);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new ApiError("Invalid request data", 400, error.flatten());
    }
    throw error;
  }
}

export function parseQueryParam<T>(
  value: string | null,
  schema: ZodType<T>,
  name: string
): T {
  if (value === null) {
    throw new ApiError(`Missing ${name}`, 400);
  }

  try {
    return schema.parse(value);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new ApiError(`Invalid ${name}`, 400, error.flatten());
    }
    throw error;
  }
}

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new ApiError(`Server is missing ${name}`, 500);
  }
  return value;
}

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const rateLimits = new Map<string, RateLimitEntry>();

export function enforceRateLimit(
  key: string,
  options: { limit: number; windowMs: number }
): void {
  const now = Date.now();
  const entry = rateLimits.get(key);

  if (!entry || entry.resetAt <= now) {
    rateLimits.set(key, { count: 1, resetAt: now + options.windowMs });
    return;
  }

  if (entry.count >= options.limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    throw new ApiError("Too many requests", 429, { retryAfterSeconds });
  }

  entry.count += 1;
}

export function clientRateLimitKey(request: Request, identity?: string | null): string {
  if (identity) return `user:${identity}`;

  const forwardedFor = request.headers.get("x-forwarded-for");
  const ip = forwardedFor?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  return `ip:${ip}`;
}
