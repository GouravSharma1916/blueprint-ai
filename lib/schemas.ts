import { z } from "zod";

export const blueprintAnswersSchema = z.object({
  idea: z.string().trim().min(10).max(4000),
  user: z.string().trim().min(5).max(4000),
  problem: z.string().trim().min(10).max(4000),
  timing: z.string().trim().min(10).max(4000),
  success: z.string().trim().min(10).max(4000),
});

export const blueprintSchema = z.object({
  score: z.object({
    value: z.number().finite().min(0).max(10),
    confidence: z.enum(["High", "Medium", "Low"]),
    reason: z.string(),
  }),
  sections: z.array(
    z.object({
      number: z.number().int().positive(),
      title: z.string(),
      content: z.string(),
    })
  ).min(1),
  riskProfile: z.object({
    headline: z.string(),
    topRisks: z.array(z.object({
      title: z.string(),
      category: z.enum(["Market", "Execution", "Assumption"]),
      severity: z.enum(["Critical", "High", "Medium"]),
      detail: z.string(),
      whatWouldProveThisWrong: z.string(),
    })),
    hiddenAssumptions: z.array(z.object({
      assumption: z.string(),
      ifWrong: z.string(),
    })),
  }).optional(),
  buildEstimate: z.object({
    soloTimeline: z.string(),
    teamTimeline: z.string(),
    confidence: z.enum(["High", "Medium", "Low"]),
    summary: z.string(),
    breakdown: z.array(z.object({
      feature: z.string(),
      soloTime: z.string(),
      complexity: z.enum(["Low", "Medium", "High"]),
      note: z.string(),
    })),
    hiddenComplexity: z.string(),
    fastestPath: z.string(),
    recommendedStack: z.array(z.string()),
  }).optional(),
  gtmStrategy: z.object({
    pricingModel: z.object({
      recommendation: z.string(),
      model: z.string(),
      reasoning: z.string(),
    }),
    first100Playbook: z.array(z.object({
      step: z.number().int().positive(),
      action: z.string(),
      who: z.string(),
      where: z.string(),
      what: z.string(),
      signal: z.string(),
    })),
    fastestChannel: z.object({
      channel: z.string(),
      why: z.string(),
    }),
    channels: z.array(z.object({
      name: z.string(),
      type: z.enum(["Inbound", "Outbound", "Community", "Paid", "Partnership"]),
      description: z.string(),
      timeToFirstResult: z.string(),
      effort: z.enum(["Low", "Medium", "High"]),
    })),
    northStarMetric: z.object({
      metric: z.string(),
      target: z.string(),
      why: z.string(),
    }),
    gtmRisks: z.array(z.string()),
  }).optional(),
  researchSources: z.array(z.object({
    title: z.string(),
    url: z.string().url(),
    category: z.enum(["Competitor", "Market size", "Reddit", "Past failure"]),
  })).optional(),
}).passthrough();

export const saveBlueprintSchema = z.object({
  answers: z.union([z.string().max(20000), blueprintAnswersSchema]).nullable(),
  blueprint: blueprintSchema,
  score: z.number().finite().min(0).max(10),
});

export const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(4000),
});

export const chatRequestSchema = z.object({
  messages: z.array(chatMessageSchema).min(1).max(30),
  blueprint: blueprintSchema,
});

export const generateMvpSchema = z.object({
  blueprint_id: z.string().uuid(),
});

export const buildInterestSchema = z.object({
  blueprint_id: z.string().uuid(),
  response: z.enum(["yes", "maybe", "no"]),
  feedback: z.string().trim().max(2000).nullable().optional(),
  email: z.string().trim().email().max(320).nullable().optional(),
  image_url: z.string().url().max(2048).nullable().optional(),
});
