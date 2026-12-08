import { z } from "zod";

const safeUrlOrPathSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      val.startsWith("/") ||
      val.startsWith("https://") ||
      val.startsWith("http://"),
    "Must be a valid http(s) URL or relative asset path"
  );

export const updateTherapistProfileSchema = z
  .object({
    displayName: z.string().trim().min(2).max(100),
    headline: z.string().trim().min(5).max(140),
    bio: z.string().trim().min(15).max(1200),
    yearsExperience: z.number().int().min(0).max(50),
    city: z.string().trim().min(2).max(80),
    serviceAreas: z.string().trim().min(3).max(400),
    coverageRadiusKm: z.number().int().min(1).max(100),
    isAcceptingBookings: z.boolean(),
    bankName: z.string().trim().max(60).optional().default(""),
    bankAccountNumber: z.string().trim().max(40).optional().default(""),
    bankAccountHolder: z.string().trim().max(100).optional().default(""),
  })
  .strict();

export const submitKycDocumentSchema = z
  .object({
    type: z.enum([
      "NATIONAL_ID",
      "CERTIFICATION",
      "PORTFOLIO_SAMPLE",
      "SELFIE_WITH_ID",
    ]),
    title: z.string().trim().min(3).max(120),
    fileUrl: safeUrlOrPathSchema,
    submitForReview: z.boolean().optional().default(true),
  })
  .strict();

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const updateAvailabilitySchema = z
  .object({
    slots: z
      .array(
        z.object({
          dayOfWeek: z.number().int().min(0).max(6),
          startTime: z.string().regex(timeRegex, "Use HH:MM format"),
          endTime: z.string().regex(timeRegex, "Use HH:MM format"),
          isActive: z.boolean(),
        })
      )
      .min(1)
      .max(7),
  })
  .strict();

export const upsertTherapistServiceSchema = z
  .object({
    serviceId: z.string().min(1),
    priceIdr: z.number().int().min(10_000).max(50_000_000),
    durationMinutes: z.number().int().min(15).max(480),
    notes: z.string().trim().max(400).optional().default(""),
    isActive: z.boolean().default(true),
  })
  .strict();

export const createServiceProposalSchema = z
  .object({
    categoryId: z.string().min(1).nullable().optional(),
    proposedCategoryName: z.string().trim().min(2).max(80).nullable().optional(),
    name: z
      .string()
      .trim()
      .min(4, "Service name must be at least 4 characters")
      .max(120),
    description: z
      .string()
      .trim()
      .min(20, "Please describe the treatment steps and home setup")
      .max(1500),
    durationMinutes: z.number().int().min(15).max(480),
    proposedPriceIdr: z.number().int().min(25_000).max(50_000_000),
    rationale: z
      .string()
      .trim()
      .min(10, "Explain why Kokuro customers would want this service")
      .max(800),
    sampleImageUrl: safeUrlOrPathSchema.optional(),
  })
  .strict()
  .refine(
    (data) => Boolean(data.categoryId) || Boolean(data.proposedCategoryName),
    {
      message:
        "Select an existing beauty category or propose a new category name",
      path: ["categoryId"],
    }
  );

export const advanceBookingLifecycleSchema = z
  .object({
    nextStatus: z.enum([
      "THERAPIST_EN_ROUTE",
      "ARRIVED",
      "IN_PROGRESS",
      "COMPLETED",
      "CANCELLED",
    ]),
    arrivalPin: z
      .string()
      .trim()
      .regex(/^[0-9]{4}$/, "Arrival PIN must be 4 digits")
      .optional(),
    note: z.string().trim().max(300).optional(),
  })
  .strict();

export const createPayoutRequestSchema = z
  .object({
    amountIdr: z
      .number()
      .int()
      .min(50_000, "Minimum payout withdrawal is Rp 50.000"),
    bankName: z.string().trim().min(2).max(60),
    bankAccountNumber: z.string().trim().min(5).max(40),
    bankAccountHolder: z.string().trim().min(2).max(100),
  })
  .strict();

export type UpdateTherapistProfileInput = z.infer<
  typeof updateTherapistProfileSchema
>;
export type SubmitKycDocumentInput = z.infer<typeof submitKycDocumentSchema>;
export type UpsertTherapistServiceInput = z.infer<
  typeof upsertTherapistServiceSchema
>;
export type CreateServiceProposalInput = z.infer<
  typeof createServiceProposalSchema
>;
export type AdvanceBookingLifecycleInput = z.infer<
  typeof advanceBookingLifecycleSchema
>;
export type CreatePayoutRequestInput = z.infer<
  typeof createPayoutRequestSchema
>;
