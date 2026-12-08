import { z } from "zod";

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long")
  .regex(/[a-z]/, "Password must contain a lowercase letter")
  .regex(/[A-Z]/, "Password must contain an uppercase letter")
  .regex(/[0-9]/, "Password must contain a number");

const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9\s-]{8,18}$/, "Please enter a valid phone number")
  .transform((val) => val.replace(/[\s-]/g, ""))
  .optional()
  .or(z.literal("").transform(() => undefined));

/**
 * Public registration strictly allows only CUSTOMER or THERAPIST accounts.
 * Admin roles (OPS_ADMIN, FINANCE_ADMIN, SUPER_ADMIN) can never be self-registered.
 */
export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(100, "Full name is too long"),
    email: z
      .string()
      .trim()
      .email("Please enter a valid email address")
      .transform((v) => v.toLowerCase()),
    phone: phoneSchema,
    password: passwordSchema,
    accountType: z.enum(["CUSTOMER", "THERAPIST"]).default("CUSTOMER"),
    // Optional therapist onboarding details
    headline: z.string().trim().min(5).max(140).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    serviceAreas: z.string().trim().min(2).max(300).optional(),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email("Please enter a valid email address")
      .transform((v) => v.toLowerCase()),
    password: z.string().min(1, "Password is required").max(128),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
