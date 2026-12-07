export const USER_ROLES = [
  "CUSTOMER",
  "THERAPIST",
  "OPS_ADMIN",
  "FINANCE_ADMIN",
  "SUPER_ADMIN",
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ADMIN_ROLES: readonly UserRole[] = [
  "OPS_ADMIN",
  "FINANCE_ADMIN",
  "SUPER_ADMIN",
] as const;

export const BOOKING_STATUSES = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "THERAPIST_EN_ROUTE",
  "ARRIVED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "DISPUTED",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const SERVICE_PROPOSAL_STATUSES = [
  "PENDING",
  "APPROVED",
  "DECLINED",
] as const;

export type ServiceProposalStatus = (typeof SERVICE_PROPOSAL_STATUSES)[number];

export const THERAPIST_VERIFICATION_STATUSES = [
  "DRAFT",
  "PENDING_REVIEW",
  "VERIFIED",
  "REJECTED",
  "SUSPENDED",
] as const;

export type TherapistVerificationStatus =
  (typeof THERAPIST_VERIFICATION_STATUSES)[number];

/**
 * Default Kokuro Beauty Space platform commission rate in basis points (1500 = 15.00%).
 * Stored as integer basis points to avoid floating-point rounding drift in financial ledgers.
 */
export const DEFAULT_COMMISSION_BPS = 1500;

export interface CommissionBreakdown {
  grossAmountIdr: number;
  commissionBps: number;
  platformFeeIdr: number;
  therapistNetIdr: number;
}

/**
 * Calculates platform commission and therapist net payout in integer IDR.
 * Uses Math.round on integer basis points (0..10000) so gross === platformFee + therapistNet always holds.
 */
export function calculateCommission(
  grossAmountIdr: number,
  commissionBps: number = DEFAULT_COMMISSION_BPS
): CommissionBreakdown {
  if (!Number.isInteger(grossAmountIdr) || grossAmountIdr < 0) {
    throw new Error("grossAmountIdr must be a non-negative integer");
  }
  if (
    !Number.isInteger(commissionBps) ||
    commissionBps < 0 ||
    commissionBps > 10000
  ) {
    throw new Error("commissionBps must be an integer between 0 and 10000");
  }

  const platformFeeIdr = Math.round((grossAmountIdr * commissionBps) / 10000);
  const therapistNetIdr = grossAmountIdr - platformFeeIdr;

  return {
    grossAmountIdr,
    commissionBps,
    platformFeeIdr,
    therapistNetIdr,
  };
}

export function formatIdr(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function isAdminRole(role: UserRole): boolean {
  return ADMIN_ROLES.includes(role);
}

export function canReviewServiceProposals(role: UserRole): boolean {
  return role === "SUPER_ADMIN";
}

export function canVerifyTherapists(role: UserRole): boolean {
  return role === "OPS_ADMIN" || role === "SUPER_ADMIN";
}

export function canApprovePayouts(role: UserRole): boolean {
  return role === "FINANCE_ADMIN" || role === "SUPER_ADMIN";
}

/**
 * Home-service privacy guard: exact address is only revealed to the assigned therapist
 * once the booking is confirmed/paid and active.
 */
export function shouldRevealExactAddress(status: BookingStatus): boolean {
  return (
    status === "CONFIRMED" ||
    status === "THERAPIST_EN_ROUTE" ||
    status === "ARRIVED" ||
    status === "IN_PROGRESS"
  );
}
