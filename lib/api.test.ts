import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  ApiError,
  enforceRateLimit,
  parseJson,
  parseQueryParam,
} from "./api";

describe("parseJson", () => {
  it("returns validated JSON", async () => {
    const request = new Request("https://example.com", {
      method: "POST",
      body: JSON.stringify({ name: "Blueprint" }),
    });

    await expect(parseJson(request, z.object({ name: z.string() }))).resolves.toEqual({
      name: "Blueprint",
    });
  });

  it("rejects invalid request data", async () => {
    const request = new Request("https://example.com", {
      method: "POST",
      body: JSON.stringify({ name: 42 }),
    });

    await expect(parseJson(request, z.object({ name: z.string() }))).rejects.toMatchObject({
      status: 400,
    });
  });

  it("rejects oversized request bodies", async () => {
    const request = new Request("https://example.com", {
      method: "POST",
      body: JSON.stringify({ value: "x".repeat(100) }),
      headers: { "content-length": "101" },
    });

    await expect(parseJson(request, z.object({ value: z.string() }), 100)).rejects.toMatchObject({
      status: 413,
    });
  });
});

describe("query parsing", () => {
  it("rejects missing query parameters", () => {
    expect(() => parseQueryParam(null, z.string().uuid(), "id")).toThrow(ApiError);
  });

  it("rejects malformed query parameters", () => {
    expect(() => parseQueryParam("not-a-uuid", z.string().uuid(), "id")).toThrow(ApiError);
  });
});

describe("enforceRateLimit", () => {
  it("allows requests within the limit and rejects the next one", () => {
    const key = `test:${crypto.randomUUID()}`;
    enforceRateLimit(key, { limit: 2, windowMs: 60_000 });
    enforceRateLimit(key, { limit: 2, windowMs: 60_000 });

    expect(() => enforceRateLimit(key, { limit: 2, windowMs: 60_000 })).toThrow(ApiError);
  });
});
