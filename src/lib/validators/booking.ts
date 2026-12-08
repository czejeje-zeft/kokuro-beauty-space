import { z } from "zod";

export const createBookingSchema = z
  .object({
    therapistServiceId: z.string().min(1, "Please select a therapist service"),
    scheduledStart: z
      .string()
      .datetime({ message: "Please choose a valid appointment date and time" }),
    areaLabel: z
      .string()
      .trim()
      .min(3, "Please enter your district or neighborhood")
      .max(120),
    exactAddress: z
      .string()
      .trim()
      .min(8, "Please provide your full home or visit address")
      .max(400),
    addressNotes: z.string().trim().max(300).optional().default(""),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    customerNotes: z.string().trim().max(500).optional().default(""),
    paymentMethod: z
      .enum(["QRIS", "VIRTUAL_ACCOUNT", "EWALLET", "CARD", "SANDBOX_INSTANT"])
      .default("QRIS"),
  })
  .strict();

export const payBookingSchema = z
  .object({
    paymentMethod: z
      .enum(["QRIS", "VIRTUAL_ACCOUNT", "EWALLET", "CARD", "SANDBOX_INSTANT"])
      .optional(),
  })
  .strict();

export const paymentWebhookSchema = z
  .object({
    bookingCode: z.string().min(4),
    providerReference: z.string().min(4),
    status: z.enum(["PAID", "FAILED"]),
  })
  .strict();

export const createSafetyIncidentSchema = z
  .object({
    severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("HIGH"),
    category: z.string().trim().min(3).max(80),
    description: z
      .string()
      .trim()
      .min(10, "Please describe the safety issue so Operations can assist immediately")
      .max(1000),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  })
  .strict();

export const createReviewSchema = z
  .object({
    rating: z.number().int().min(1).max(5),
    comment: z
      .string()
      .trim()
      .min(8, "Please share at least a short review of your home visit")
      .max(1000),
  })
  .strict();

export const createConsultationThreadSchema = z
  .object({
    therapistId: z.string().min(1),
    serviceId: z.string().min(1).optional(),
    bookingId: z.string().min(1).optional(),
    subject: z.string().trim().min(3).max(140),
    initialMessage: z
      .string()
      .trim()
      .min(2, "Please write a message to your therapist")
      .max(2000),
  })
  .strict();

export const sendConsultationMessageSchema = z
  .object({
    body: z.string().trim().min(1, "Message cannot be empty").max(2000),
  })
  .strict();

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type CreateSafetyIncidentInput = z.infer<
  typeof createSafetyIncidentSchema
>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
