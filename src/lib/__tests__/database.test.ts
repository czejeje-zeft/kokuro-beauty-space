import { afterAll, beforeAll, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { LedgerEntryType, PrismaClient, UserRole } from "@prisma/client";
import { DEMO_PASSWORD, seedDatabase } from "../../../prisma/seed";
import {
  getTherapistWalletSummary,
  recordBookingSettlementLedger,
  resolveCommissionRate,
} from "../ledger";

const prisma = new PrismaClient();

describe("Kokuro database schema, seed data & financial ledger", () => {
  beforeAll(async () => {
    await seedDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("seeds all 5 structured RBAC roles idempotently with valid password hashes", async () => {
    // Re-running seed should remain idempotent without duplicating unique records
    await seedDatabase(prisma);

    const roleCounts = await prisma.user.groupBy({
      by: ["role"],
      _count: { _all: true },
    });

    const rolesPresent = new Set(roleCounts.map((r) => r.role));
    expect(rolesPresent.has(UserRole.CUSTOMER)).toBe(true);
    expect(rolesPresent.has(UserRole.THERAPIST)).toBe(true);
    expect(rolesPresent.has(UserRole.OPS_ADMIN)).toBe(true);
    expect(rolesPresent.has(UserRole.FINANCE_ADMIN)).toBe(true);
    expect(rolesPresent.has(UserRole.SUPER_ADMIN)).toBe(true);

    const superAdmin = await prisma.user.findUniqueOrThrow({
      where: { email: "superadmin@kokuro.id" },
    });
    expect(await bcrypt.compare(DEMO_PASSWORD, superAdmin.passwordHash)).toBe(
      true
    );
  });

  it("supports multiple therapists offering the same beauty service with distinct prices", async () => {
    const nailService = await prisma.service.findUniqueOrThrow({
      where: { slug: "japanese-gel-nail-art" },
      include: {
        therapistServices: {
          where: { isActive: true },
          include: { therapist: true },
        },
      },
    });

    expect(nailService.therapistServices.length).toBeGreaterThanOrEqual(2);
    const prices = new Set(
      nailService.therapistServices.map((ts) => ts.priceIdr)
    );
    expect(prices.size).toBeGreaterThanOrEqual(2);
  });

  it("includes pending therapist service proposals and pending KYC review items", async () => {
    const pendingProposals = await prisma.serviceProposal.findMany({
      where: { status: "PENDING" },
    });
    expect(pendingProposals.length).toBeGreaterThanOrEqual(2);

    const pendingTherapists = await prisma.therapistProfile.findMany({
      where: { verificationStatus: "PENDING_REVIEW" },
    });
    expect(pendingTherapists.length).toBeGreaterThanOrEqual(1);
  });

  it("resolves category-specific commission rules ahead of global platform default", async () => {
    const makeupCategory = await prisma.serviceCategory.findUniqueOrThrow({
      where: { slug: "makeup-bridal" },
    });
    const nailCategory = await prisma.serviceCategory.findUniqueOrThrow({
      where: { slug: "nail-art" },
    });

    const makeupRate = await prisma.$transaction((tx) =>
      resolveCommissionRate(tx, makeupCategory.id)
    );
    const nailRate = await prisma.$transaction((tx) =>
      resolveCommissionRate(tx, nailCategory.id)
    );

    expect(makeupRate.commissionBps).toBe(1800);
    expect(nailRate.commissionBps).toBe(1500);
  });

  it("maintains double-entry ledger balance and idempotent settlement recording", async () => {
    const completedBooking = await prisma.booking.findUniqueOrThrow({
      where: { bookingCode: "KKR-20261201-0001" },
      include: { payment: true },
    });
    expect(completedBooking.payment).not.toBeNull();

    // Calling settlement recorder again for an already-settled payment must be a no-op
    const retryResult = await prisma.$transaction((tx) =>
      recordBookingSettlementLedger(tx, {
        bookingId: completedBooking.id,
        bookingCode: completedBooking.bookingCode,
        paymentId: completedBooking.payment!.id,
        therapistId: completedBooking.therapistId,
        grossAmountIdr: completedBooking.grossAmountIdr,
        commissionBps: completedBooking.commissionBps,
      })
    );
    expect(retryResult.alreadyRecorded).toBe(true);

    const ledgerEntries = await prisma.ledgerEntry.findMany({
      where: { paymentId: completedBooking.payment!.id },
    });
    expect(ledgerEntries).toHaveLength(3);

    const gross = ledgerEntries.find(
      (e) => e.entryType === LedgerEntryType.BOOKING_GROSS
    )!.amountIdr;
    const fee = ledgerEntries.find(
      (e) => e.entryType === LedgerEntryType.PLATFORM_COMMISSION
    )!.amountIdr;
    const net = ledgerEntries.find(
      (e) => e.entryType === LedgerEntryType.THERAPIST_EARNING
    )!.amountIdr;

    expect(fee + net).toBe(gross);

    // Therapist wallet reflects earned credits minus open payout request (150,000 IDR)
    const wallet = await prisma.$transaction((tx) =>
      getTherapistWalletSummary(tx, completedBooking.therapistId)
    );
    expect(wallet.totalEarnedIdr).toBe(net);
    expect(wallet.pendingPayoutIdr).toBe(150_000);
    expect(wallet.availableBalanceIdr).toBe(net - 150_000);
  });
});
