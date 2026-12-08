import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BookingStatus, PrismaClient, ServiceProposalStatus } from "@prisma/client";
import { seedDatabase } from "../../../prisma/seed";
import { createHomeBooking, settleBookingPayment } from "../bookings";
import {
  advanceTherapistBookingStatus,
  createTherapistPayoutRequest,
  submitNewServiceProposal,
  TherapistDomainError,
  upsertTherapistCatalogService,
} from "../therapist";

const prisma = new PrismaClient();

describe("Therapist Studio: catalog adoption, new service proposals, PIN visit lifecycle & payouts", () => {
  const createdBookingIds: string[] = [];
  const createdProposalIds: string[] = [];
  const createdPayoutIds: string[] = [];

  beforeAll(async () => {
    await seedDatabase(prisma);
  });

  afterAll(async () => {
    for (const id of createdProposalIds) {
      await prisma.serviceProposal.deleteMany({ where: { id } });
    }
    for (const id of createdPayoutIds) {
      await prisma.payoutRequest.deleteMany({ where: { id } });
    }
    for (const id of createdBookingIds) {
      await prisma.ledgerEntry.deleteMany({ where: { bookingId: id } });
      await prisma.payment.deleteMany({ where: { bookingId: id } });
      await prisma.bookingStatusEvent.deleteMany({ where: { bookingId: id } });
      await prisma.booking.deleteMany({ where: { id } });
    }
    await prisma.$disconnect();
  });

  it("enforces service price guardrails when therapists adopt catalog services", async () => {
    const ayumi = await prisma.user.findUniqueOrThrow({
      where: { email: "ayumi.therapist@kokuro.id" },
      include: { therapistProfile: true },
    });
    const service = await prisma.service.findUniqueOrThrow({
      where: { slug: "japanese-gel-nail-art" },
    });

    const actor = {
      id: ayumi.id,
      role: ayumi.role,
      therapistProfileId: ayumi.therapistProfile!.id,
    };

    // Outside [minPriceIdr, maxPriceIdr] must fail
    await expect(
      upsertTherapistCatalogService(actor, {
        serviceId: service.id,
        priceIdr: 50_000,
        durationMinutes: 90,
        notes: "Too cheap",
        isActive: true,
      })
    ).rejects.toThrow(TherapistDomainError);

    // Within guide range succeeds
    const saved = await upsertTherapistCatalogService(actor, {
      serviceId: service.id,
      priceIdr: 280_000,
      durationMinutes: 90,
      notes: "Includes Japanese sheer builder gel & up to 4 custom pearl/chrome accent nails.",
      isActive: true,
    });
    expect(saved.priceIdr).toBe(280_000);
  });

  it("allows therapists to propose a brand-new service for Super Admin review", async () => {
    const devi = await prisma.user.findUniqueOrThrow({
      where: { email: "devi.therapist@kokuro.id" },
      include: { therapistProfile: true },
    });

    const proposal = await submitNewServiceProposal(
      {
        id: devi.id,
        role: devi.role,
        therapistProfileId: devi.therapistProfile!.id,
      },
      {
        categoryId: null,
        proposedCategoryName: "Scalp & Head Spa",
        name: "Japanese Herbal Head Spa at Home",
        description:
          "Portable aromatic scalp detox, warm steam mist, and lymphatic shoulder massage performed cleanly at home.",
        durationMinutes: 75,
        proposedPriceIdr: 360_000,
        rationale: "Trending wellness treatment frequently requested by existing clients.",
      }
    );
    createdProposalIds.push(proposal.id);

    expect(proposal.status).toBe(ServiceProposalStatus.PENDING);
    expect(proposal.proposedCategoryName).toBe("Scalp & Head Spa");
  });

  it("enforces visit lifecycle state machine, therapist ownership, and 4-digit arrival PIN verification", async () => {
    const [customer, ayumi, clara] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { email: "customer@kokuro.id" } }),
      prisma.user.findUniqueOrThrow({
        where: { email: "ayumi.therapist@kokuro.id" },
        include: { therapistProfile: true },
      }),
      prisma.user.findUniqueOrThrow({
        where: { email: "clara.therapist@kokuro.id" },
        include: { therapistProfile: true },
      }),
    ]);

    const ayumiOffer = await prisma.therapistService.findFirstOrThrow({
      where: { therapistId: ayumi.therapistProfile!.id, isActive: true },
    });

    const { booking } = await createHomeBooking(
      { id: customer.id, role: customer.role },
      {
        therapistServiceId: ayumiOffer.id,
        scheduledStart: new Date("2027-04-20T09:00:00.000Z").toISOString(),
        areaLabel: "Senopati, Jakarta Selatan",
        exactAddress: "Jl. Senopati No. 55 Unit 8",
        addressNotes: "",
        latitude: -6.235,
        longitude: 106.81,
        customerNotes: "",
        paymentMethod: "QRIS",
      }
    );
    createdBookingIds.push(booking.id);

    await settleBookingPayment({
      bookingId: booking.id,
      actorId: customer.id,
      actorRole: customer.role,
    });

    const ayumiActor = {
      id: ayumi.id,
      role: ayumi.role,
      therapistProfileId: ayumi.therapistProfile!.id,
    };
    const claraActor = {
      id: clara.id,
      role: clara.role,
      therapistProfileId: clara.therapistProfile!.id,
    };

    // IDOR: Another therapist cannot advance Ayumi's booking
    await expect(
      advanceTherapistBookingStatus(claraActor, booking.id, {
        nextStatus: "THERAPIST_EN_ROUTE",
      })
    ).rejects.toThrow(TherapistDomainError);

    // Valid transition: CONFIRMED -> THERAPIST_EN_ROUTE
    const enRoute = await advanceTherapistBookingStatus(ayumiActor, booking.id, {
      nextStatus: "THERAPIST_EN_ROUTE",
    });
    expect(enRoute.status).toBe(BookingStatus.THERAPIST_EN_ROUTE);

    // Wrong 4-digit arrival PIN MUST be rejected
    const wrongPin = booking.arrivalPin === "0000" ? "9999" : "0000";
    await expect(
      advanceTherapistBookingStatus(ayumiActor, booking.id, {
        nextStatus: "ARRIVED",
        arrivalPin: wrongPin,
      })
    ).rejects.toThrow(TherapistDomainError);

    // Correct 4-digit arrival PIN succeeds and stamps arrivalVerifiedAt
    const arrived = await advanceTherapistBookingStatus(ayumiActor, booking.id, {
      nextStatus: "ARRIVED",
      arrivalPin: booking.arrivalPin,
    });
    expect(arrived.status).toBe(BookingStatus.ARRIVED);
    expect(arrived.arrivalVerifiedAt).not.toBeNull();

    // IN_PROGRESS -> COMPLETED
    const inProgress = await advanceTherapistBookingStatus(
      ayumiActor,
      booking.id,
      { nextStatus: "IN_PROGRESS" }
    );
    expect(inProgress.status).toBe(BookingStatus.IN_PROGRESS);

    const completed = await advanceTherapistBookingStatus(
      ayumiActor,
      booking.id,
      { nextStatus: "COMPLETED" }
    );
    expect(completed.status).toBe(BookingStatus.COMPLETED);
    expect(completed.completedAt).not.toBeNull();

    // Payout guard: cannot request more than available ledger balance
    await expect(
      createTherapistPayoutRequest(ayumiActor, {
        amountIdr: 99_999_999,
        bankName: "BCA",
        bankAccountNumber: "5210984412",
        bankAccountHolder: "Ayumi Tan",
      })
    ).rejects.toThrow(TherapistDomainError);

    // Valid withdrawal within available balance succeeds
    const payout = await createTherapistPayoutRequest(ayumiActor, {
      amountIdr: 60_000,
      bankName: "BCA",
      bankAccountNumber: "5210984412",
      bankAccountHolder: "Ayumi Tan",
    });
    createdPayoutIds.push(payout.id);
    expect(payout.status).toBe("REQUESTED");
  });
});
