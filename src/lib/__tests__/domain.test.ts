import { describe, expect, it } from "vitest";
import {
  calculateCommission,
  canApprovePayouts,
  canReviewServiceProposals,
  canVerifyTherapists,
  DEFAULT_COMMISSION_BPS,
  formatIdr,
  isAdminRole,
  shouldRevealExactAddress,
} from "../domain";

describe("Kokuro domain helpers", () => {
  it("calculates platform commission and therapist net without rounding drift", () => {
    const result = calculateCommission(250_000, DEFAULT_COMMISSION_BPS);
    expect(result.grossAmountIdr).toBe(250_000);
    expect(result.platformFeeIdr).toBe(37_500);
    expect(result.therapistNetIdr).toBe(212_500);
    expect(result.platformFeeIdr + result.therapistNetIdr).toBe(
      result.grossAmountIdr
    );
  });

  it("rejects invalid gross amounts or out-of-range basis points", () => {
    expect(() => calculateCommission(-1000)).toThrow();
    expect(() => calculateCommission(100_000, 10001)).toThrow();
    expect(() => calculateCommission(99.5, 1500)).toThrow();
  });

  it("enforces strict RBAC boundaries across user levels", () => {
    expect(isAdminRole("CUSTOMER")).toBe(false);
    expect(isAdminRole("THERAPIST")).toBe(false);
    expect(isAdminRole("OPS_ADMIN")).toBe(true);
    expect(isAdminRole("FINANCE_ADMIN")).toBe(true);
    expect(isAdminRole("SUPER_ADMIN")).toBe(true);

    expect(canReviewServiceProposals("SUPER_ADMIN")).toBe(true);
    expect(canReviewServiceProposals("OPS_ADMIN")).toBe(false);
    expect(canReviewServiceProposals("THERAPIST")).toBe(false);

    expect(canVerifyTherapists("OPS_ADMIN")).toBe(true);
    expect(canVerifyTherapists("SUPER_ADMIN")).toBe(true);
    expect(canVerifyTherapists("FINANCE_ADMIN")).toBe(false);

    expect(canApprovePayouts("FINANCE_ADMIN")).toBe(true);
    expect(canApprovePayouts("SUPER_ADMIN")).toBe(true);
    expect(canApprovePayouts("OPS_ADMIN")).toBe(false);
  });

  it("masks customer home address before confirmation and after completion", () => {
    expect(shouldRevealExactAddress("PENDING_PAYMENT")).toBe(false);
    expect(shouldRevealExactAddress("CONFIRMED")).toBe(true);
    expect(shouldRevealExactAddress("THERAPIST_EN_ROUTE")).toBe(true);
    expect(shouldRevealExactAddress("ARRIVED")).toBe(true);
    expect(shouldRevealExactAddress("IN_PROGRESS")).toBe(true);
    expect(shouldRevealExactAddress("COMPLETED")).toBe(false);
    expect(shouldRevealExactAddress("CANCELLED")).toBe(false);
  });

  it("formats IDR currency cleanly", () => {
    const formatted = formatIdr(185_000);
    expect(formatted).toContain("185.000");
  });
});
