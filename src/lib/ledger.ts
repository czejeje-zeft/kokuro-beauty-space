import { LedgerDirection, LedgerEntryType, Prisma } from "@prisma/client";
import { calculateCommission, DEFAULT_COMMISSION_BPS } from "@/lib/domain";

export interface ResolvedCommission {
  commissionBps: number;
  ruleName: string;
}

/**
 * Resolves the active commission rate in basis points for a given service category.
 * Precedence:
 * 1. Active category-specific CommissionRule
 * 2. ServiceCategory.defaultCommissionBps
 * 3. Active global CommissionRule (categoryId = null)
 * 4. PlatformSetting("default_commission_bps")
 * 5. DEFAULT_COMMISSION_BPS constant (1500 = 15%)
 */
export async function resolveCommissionRate(
  tx: Prisma.TransactionClient,
  categoryId: string,
  asOf: Date = new Date()
): Promise<ResolvedCommission> {
  const categoryRule = await tx.commissionRule.findFirst({
    where: {
      categoryId,
      isActive: true,
      effectiveFrom: { lte: asOf },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: asOf } }],
    },
    orderBy: { effectiveFrom: "desc" },
  });

  if (categoryRule) {
    return {
      commissionBps: categoryRule.commissionBps,
      ruleName: categoryRule.name,
    };
  }

  const category = await tx.serviceCategory.findUnique({
    where: { id: categoryId },
    select: { name: true, defaultCommissionBps: true },
  });

  if (category?.defaultCommissionBps != null) {
    return {
      commissionBps: category.defaultCommissionBps,
      ruleName: `${category.name} Category Default`,
    };
  }

  const globalRule = await tx.commissionRule.findFirst({
    where: {
      categoryId: null,
      isActive: true,
      effectiveFrom: { lte: asOf },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: asOf } }],
    },
    orderBy: { effectiveFrom: "desc" },
  });

  if (globalRule) {
    return {
      commissionBps: globalRule.commissionBps,
      ruleName: globalRule.name,
    };
  }

  const setting = await tx.platformSetting.findUnique({
    where: { key: "default_commission_bps" },
  });

  if (setting) {
    const parsed = Number.parseInt(setting.value, 10);
    if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 10000) {
      return {
        commissionBps: parsed,
        ruleName: "Platform Setting Default",
      };
    }
  }

  return {
    commissionBps: DEFAULT_COMMISSION_BPS,
    ruleName: "Fallback Default (15%)",
  };
}

/**
 * Records immutable double-entry ledger lines when a booking payment settles.
 * Guarantees gross === platformFee + therapistNet and idempotency per payment.
 */
export async function recordBookingSettlementLedger(
  tx: Prisma.TransactionClient,
  params: {
    bookingId: string;
    bookingCode: string;
    paymentId: string;
    therapistId: string;
    grossAmountIdr: number;
    commissionBps: number;
  }
) {
  const existing = await tx.ledgerEntry.findFirst({
    where: {
      paymentId: params.paymentId,
      entryType: LedgerEntryType.BOOKING_GROSS,
    },
  });

  if (existing) {
    return { alreadyRecorded: true };
  }

  const breakdown = calculateCommission(
    params.grossAmountIdr,
    params.commissionBps
  );

  await tx.ledgerEntry.createMany({
    data: [
      {
        bookingId: params.bookingId,
        paymentId: params.paymentId,
        therapistId: params.therapistId,
        entryType: LedgerEntryType.BOOKING_GROSS,
        direction: LedgerDirection.CREDIT,
        amountIdr: breakdown.grossAmountIdr,
        description: `Gross customer payment for booking ${params.bookingCode}`,
      },
      {
        bookingId: params.bookingId,
        paymentId: params.paymentId,
        therapistId: params.therapistId,
        entryType: LedgerEntryType.PLATFORM_COMMISSION,
        direction: LedgerDirection.CREDIT,
        amountIdr: breakdown.platformFeeIdr,
        description: `Kokuro platform commission (${(breakdown.commissionBps / 100).toFixed(2)}%) for ${params.bookingCode}`,
      },
      {
        bookingId: params.bookingId,
        paymentId: params.paymentId,
        therapistId: params.therapistId,
        entryType: LedgerEntryType.THERAPIST_EARNING,
        direction: LedgerDirection.CREDIT,
        amountIdr: breakdown.therapistNetIdr,
        description: `Net therapist earnings for booking ${params.bookingCode}`,
      },
    ],
  });

  return { alreadyRecorded: false, breakdown };
}

/**
 * Computes a therapist's available withdrawable balance from the immutable ledger
 * minus any open (REQUESTED/APPROVED/PROCESSING) payout requests.
 */
export async function getTherapistWalletSummary(
  tx: Prisma.TransactionClient,
  therapistId: string
) {
  const [earningsAgg, payoutDebitsAgg, pendingPayoutsAgg] = await Promise.all([
    tx.ledgerEntry.aggregate({
      where: {
        therapistId,
        entryType: LedgerEntryType.THERAPIST_EARNING,
        direction: LedgerDirection.CREDIT,
      },
      _sum: { amountIdr: true },
    }),
    tx.ledgerEntry.aggregate({
      where: {
        therapistId,
        entryType: LedgerEntryType.PAYOUT_DEBIT,
        direction: LedgerDirection.DEBIT,
      },
      _sum: { amountIdr: true },
    }),
    tx.payoutRequest.aggregate({
      where: {
        therapistId,
        status: { in: ["REQUESTED", "APPROVED", "PROCESSING"] },
      },
      _sum: { amountIdr: true },
    }),
  ]);

  const totalEarnedIdr = earningsAgg._sum.amountIdr ?? 0;
  const totalPaidOutIdr = payoutDebitsAgg._sum.amountIdr ?? 0;
  const pendingPayoutIdr = pendingPayoutsAgg._sum.amountIdr ?? 0;
  const availableBalanceIdr = Math.max(
    0,
    totalEarnedIdr - totalPaidOutIdr - pendingPayoutIdr
  );

  return {
    totalEarnedIdr,
    totalPaidOutIdr,
    pendingPayoutIdr,
    availableBalanceIdr,
  };
}
