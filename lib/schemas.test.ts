import { describe, expect, it } from "vitest";
import {
  blueprintAnswersSchema,
  blueprintSchema,
  buildInterestSchema,
  chatRequestSchema,
  generateMvpSchema,
} from "./schemas";

const answers = {
  idea: "A tool for freelance designers to track invoices",
  user: "Freelance designers with three to ten clients",
  problem: "They forget to follow up on overdue invoices",
  timing: "Freelancing has grown and payment tools are fragmented",
  success: "Thirty users collect invoices 50 percent faster",
};

const blueprint = {
  score: {
    value: 7,
    confidence: "Medium",
    reason: "Clear customer and problem, but unproven willingness to pay.",
  },
  sections: [
    {
      number: 1,
      title: "Startup Summary",
      content: "A focused invoice follow-up tool.",
    },
  ],
};

describe("request schemas", () => {
  it("accepts valid interview answers", () => {
    expect(blueprintAnswersSchema.parse(answers)).toEqual(answers);
  });

  it("rejects incomplete interview answers", () => {
    expect(() => blueprintAnswersSchema.parse({ ...answers, timing: "" })).toThrow();
  });

  it("accepts a minimal valid blueprint", () => {
    expect(blueprintSchema.parse(blueprint)).toEqual(blueprint);
  });

  it("rejects invalid chat messages", () => {
    expect(() =>
      chatRequestSchema.parse({
        messages: [{ role: "system", content: "Not allowed" }],
        blueprint,
      })
    ).toThrow();
  });

  it("accepts valid build-interest responses", () => {
    expect(
      buildInterestSchema.parse({
        blueprint_id: "e778f9e7-b279-48b7-a5a8-b6ea4eeb6f72",
        response: "yes",
        email: "founder@example.com",
      })
    ).toMatchObject({ response: "yes" });
  });

  it("rejects malformed blueprint IDs", () => {
    expect(() =>
      generateMvpSchema.parse({ blueprint_id: "not-a-uuid" })
    ).toThrow();
  });
});
