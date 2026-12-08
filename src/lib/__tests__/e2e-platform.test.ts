import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  BookingStatus,
  LedgerEntryType,
  PayoutStatus,
  PrismaClient,
  ServiceProposalStatus,
} from "@prisma/client";
import { seedDatabase } from "../../../prisma/seed";
import { reviewPayoutRequest, reviewServiceProposal } from "../admin";
import { AuthUser, redactBookingAddressForViewer } from "../auth";
import { createHomeBooking, settleBookingPayment } from "../bookings";
import { getTherapistWalletSummary } from "../ledger";
import {
  getServiceDetailWithTherapists,
  searchMarketplaceServices,
} from "../marketplace";
import {
  advanceTherapistBookingStatus,
  createTherapistPayoutRequest,
  submitNewServiceProposal,
} from "../therapist";

const prisma = new PrismaClient();

describe("End-to-End 5-Role Kokuro Startup Lifecycle QA", () => {
  let createdProposalId: string | null = null;
  let createdServiceId: string | null = null;
  let createdBookingId: string | null = null;
  let createdPayoutId: string | null = null;

  beforeAll(async () => {
    await seedDatabase(prisma);
  });

  afterAll(async () => {
    if (createdPayoutId) {
      await prisma.ledgerEntry.deleteMany({
        where: { payoutRequestId: createdPayoutId },
      });
      await prisma.payoutRequest.deleteMany({ where: { id: createdPayoutId } });
    }
    if (createdBookingId) {
      await prisma.ledgerEntry.deleteMany({
        where: { bookingId: createdBookingId },
      });
      await prisma.payment.deleteMany({ where: { bookingId: createdBookingId } });
      await prisma.bookingStatusEvent.deleteMany({
        where: { bookingId: createdBookingId },
      });
      await prisma.booking.deleteMany({ where: { id: createdBookingId } });
    }
    if (createdProposalId) {
      await prisma.serviceProposal.deleteMany({
        where: { id: createdProposalId },
      });
    }
    if (createdServiceId) {
      await prisma.therapistService.deleteMany({
        where: { serviceId: createdServiceId },
      });
      await prisma.service.deleteMany({ where: { id: createdServiceId } });
    }
    await prisma.$disconnect();
  });

  it("executes full flow: Therapist proposes service -> Super Admin publishes -> Customer books -> Payment & Commission -> PIN visit -> Finance Payout", async () => {
    const [customer, deviUser, superAdminUser, financeAdminUser, spaCategory] =
      await Promise.all([
        prisma.user.findUniqueOrThrow({ where: { email: "customer@kokuro.id" } }),
        prisma.user.findUniqueOrThrow({
          where: { email: "devi.therapist@kokuro.id" },
          include: { therapistProfile: true },
        }),
        prisma.user.findUniqueOrThrow({
          where: { email: "superadmin@kokuro.id" },
        }),
        prisma.user.findUniqueOrThrow({
          where: { email: "finance@kokuro.id" },
        }),
        prisma.serviceCategory.findUniqueOrThrow({
          where: { slug: "spa-massage" },
        }),
      ]);

    const toAuth = (
      u: typeof superAdminUser,
      therapistProfileId: string | null = null
    ): AuthUser => ({
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      phone: u.phone,
      avatarUrl: u.avatarUrl,
      role: u.role,
      therapistProfileId,
      therapistVerificationStatus: therapistProfileId ? "VERIFIED" : null,
    });

    const deviAuth = toAuth(deviUser, deviUser.therapistProfile!.id);
    const superAdminAuth = toAuth(superAdminUser);
    const financeAdminAuth = toAuth(financeAdminUser);

    // 1. Therapist proposes a brand-new home beauty service
    const proposal = await submitNewServiceProposal(deviAuth, {
      categoryId: spaCategory.id,
      proposedCategoryName: null,
      name: "Aromatherapy Hot-Stone Home Ritual",
      description:
        "Heated basalt stone relaxation ritual combined with organic lavender massage delivered cleanly to your home.",
      durationMinutes: 90,
      proposedPriceIdr: 360_000,
      rationale: "Popular evening relaxation service requested by home-spa clients.",
    });
    createdProposalId = proposal.id;
    expect(proposal.status).toBe(ServiceProposalStatus.PENDING);

    // 2. Super Admin approves -> publishes live Service + TherapistService automatically
    const approved = await reviewServiceProposal(superAdminAuth, proposal.id, {
      decision: "APPROVED",
      reviewNote: "Approved for Home Spa & Massage catalog.",
    });
    expect(approved.proposal.status).toBe(ServiceProposalStatus.APPROVED);
    expect(approved.publishedService).not.toBeNull();
    createdServiceId = approved.publishedService!.id;

    // 3. Public Marketplace immediately exposes the newly published service & therapist
    const searchResults = await searchMarketplaceServices({
      q: "Hot-Stone",
      category: "spa-massage",
    });
    expect(
      searchResults.some((s) => s.slug === approved.publishedService!.slug)
    ).toBe(true);

    const detail = await getServiceDetailWithTherapists(
      approved.publishedService!.slug
    );
    expect(detail).not.toBeNull();
    expect(detail!.offerings).toHaveLength(1);
    const offeringId = detail!.offerings[0].therapistServiceId;

    // 4. Customer books the new service -> exact address MUST be masked before payment
    const { booking } = await createHomeBooking(
      { id: customer.id, role: customer.role },
      {
        therapistServiceId: offeringId,
        scheduledStart: new Date("2027-06-15T11:00:00.000Z").toISOString(),
        areaLabel: "Cilandak, Jakarta Selatan",
        exactAddress: "Jl. Cilandak Tengah No. 18, Cluster Serene #7",
        addressNotes: "Gate passcode 4412",
        latitude: -6.2889,
        longitude: 106.7975,
        customerNotes: "Prefer lavender oil",
        paymentMethod: "QRIS",
      }
    );
    createdBookingId = booking.id;

    const prePayTherapistView = redactBookingAddressForViewer(booking, deviAuth);
    expect(prePayTherapistView.isAddressMasked).toBe(true);
    expect(prePayTherapistView.addressNotes).toBeNull();

    // 5. Payment settles -> confirms booking, reveals address, posts balanced double-entry ledger
    const settled = await settleBookingPayment({
      bookingId: booking.id,
      actorId: customer.id,
      actorRole: customer.role,
    });
    expect(settled.booking.status).toBe(BookingStatus.CONFIRMED);

    const postPayTherapistView = redactBookingAddressForViewer(
      settled.booking,
      deviAuth
    );
    expect(postPayTherapistView.isAddressMasked).toBe(false);
    expect(postPayTherapistView.exactAddress).toContain("Cluster Serene #7");

    // 6. Therapist executes full home-visit lifecycle with 4-digit arrival PIN verification
    await advanceTherapistBookingStatus(deviAuth, booking.id, {
      nextStatus: "THERAPIST_EN_ROUTE",
    });
    await advanceTherapistBookingStatus(deviAuth, booking.id, {
      nextStatus: "ARRIVED",
      arrivalPin: booking.arrivalPin,
    });
    await advanceTherapistBookingStatus(deviAuth, booking.id, {
      nextStatus: "IN_PROGRESS",
    });
    const completed = await advanceTherapistBookingStatus(deviAuth, booking.id, {
      nextStatus: "COMPLETED",
    });
    expect(completed.status).toBe(BookingStatus.COMPLETED);

    // After completion, exact address is re-masked from the therapist for customer privacy
    const postCompleteTherapistView = redactBookingAddressForViewer(
      completed,
      deviAuth
    );
    expect(postCompleteTherapistView.isAddressMasked).toBe(true);

    // 7. Therapist requests payout -> Finance Admin disburses -> PAYOUT_DEBIT recorded
    const walletBefore = await prisma.$transaction((tx) =>
      getTherapistWalletSummary(tx, deviAuth.therapistProfileId!)
    );
    expect(walletBefore.availableBalanceIdr).toBeGreaterThanOrEqual(100_000);

    const payout = await createTherapistPayoutRequest(deviAuth, {
      amountIdr: 100_000,
      bankName: "BNI",
      bankAccountNumber: "0882341190",
      bankAccountHolder: "Devi Anggraini",
    });
    createdPayoutId = payout.id;

    const paid = await reviewPayoutRequest(financeAdminAuth, payout.id, {
      decision: "PAID",
      reviewNote: "E2E QA settlement transfer",
      transferReference: "BNI-E2E-777",
    });
    expect(paid.status).toBe(PayoutStatus.PAID);

    const walletAfter = await prisma.$transaction((tx) =>
      getTherapistWalletSummary(tx, deviAuth.therapistProfileId!)
    );
    expect(walletAfter.availableBalanceIdr).toBe(
      walletBefore.availableBalanceIdr - 100_000
    );

    const payoutLedger = await prisma.ledgerEntry.findFirst({
      where: {
        payoutRequestId: payout.id,
        entryType: LedgerEntryType.PAYOUT_DEBIT,
      },
    });
    expect(payoutLedger?.amountIdr).toBe(100_000);
  });
});
