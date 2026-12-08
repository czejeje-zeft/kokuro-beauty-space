import { z } from "zod";

export const reviewServiceProposalSchema = z
  .object({
    decision: z.enum(["APPROVED", "DECLINED"]),
    reviewNote: z.string().trim().max(500).optional().default(""),
    minPriceIdr: z.number().int().min(10_000).max(50_000_000).optional(),
    maxPriceIdr: z.number().int().min(10_000).max(50_000_000).optional(),
    suggestedPriceIdr: z.number().int().min(10_000).max(50_000_000).optional(),
  })
  .strict();

export const reviewTherapistKycSchema = z
  .object({
    decision: z.enum(["VERIFIED", "REJECTED", "SUSPENDED"]),
    reviewNote: z.string().trim().max(500).optional().default(""),
  })
  .strict();

export const createCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().min(10).max(500),
    defaultCommissionBps: z.number().int().min(0).max(5000).optional(),
  })
  .strict();

export const createCommissionRuleSchema = z
  .object({
    name: z.string().trim().min(3).max(120),
    categoryId: z.string().min(1).nullable().optional(),
    commissionBps: z
      .number()
      .int()
      .min(0, "Commission cannot be negative")
      .max(5000, "Commission rate cannot exceed 50% (5000 bps)"),
  })
  .strict();

export const reviewPayoutSchema = z
  .object({
    decision: z.enum(["APPROVED", "PAID", "REJECTED"]),
    reviewNote: z.string().trim().max(400).optional().default(""),
    transferReference: z.string().trim().max(120).optional().default(""),
  })
  .strict();

export const updateSafetyIncidentSchema = z
  .object({
    status: z.enum(["ACKNOWLEDGED", "INVESTIGATING", "RESOLVED"]),
    resolutionNote: z.string().trim().max(800).optional().default(""),
  })
  .strict();

export const updateUserGovernanceSchema = z
  .object({
    role: z
      .enum([
        "CUSTOMER",
        "THERAPIST",
        "OPS_ADMIN",
        "FINANCE_ADMIN",
        "SUPER_ADMIN",
      ])
      .optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export type ReviewServiceProposalInput = z.infer<
  typeof reviewServiceProposalSchema
>;
export type ReviewTherapistKycInput = z.infer<typeof reviewTherapistKycSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type CreateCommissionRuleInput = z.infer<
  typeof createCommissionRuleSchema
>;
export type ReviewPayoutInput = z.infer<typeof reviewPayoutSchema>;
export type UpdateSafetyIncidentInput = z.infer<
  typeof updateSafetyIncidentSchema
>;
export type UpdateUserGovernanceInput = z.infer<
  typeof updateUserGovernanceSchema
>;
