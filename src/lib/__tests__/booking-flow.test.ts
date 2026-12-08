import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BookingStatus, LedgerEntryType, PrismaClient } from "@prisma/client";
import { seedDatabase } from "../../../prisma/seed";
import {
  BookingDomainError,
  createHomeBooking,
  settleBookingPayment,
  signWebhookPayload,
  verifyWebhookSignature,
} from "../bookings";

const prisma = new PrismaClient();

describe("Home-service booking, slot conflict locking, payments & webhook security", () => {
  const createdBookingIds: string[] = [];

  beforeAll(async () => {
    await seedDatabase(prisma);
  });

  afterAll(async () => {
    // Clean up test bookings & dependent rows to keep local DB pristine
    for (const id of createdBookingIds) {
      await prisma.ledgerEntry.deleteMany({ where: { bookingId: id } });
      await prisma.payment.deleteMany({ where: { bookingId: id } });
      await prisma.bookingStatusEvent.deleteMany({ where: { bookingId: id } });
      await prisma.booking.deleteMany({ where: { id } });
    }
    await prisma.$disconnect();
  });

  it("creates a booking with commission snapshot, prevents double-booking overlap, and settles payment idempotently", async () => {
    const customer = await prisma.user.findUniqueOrThrow({
      where: { email: "customer@kokuro.id" },
    });
    const offering = await prisma.therapistService.findFirstOrThrow({
      where: {
        isActive: true,
        service: { slug: "soft-glam-event-makeup" },
        therapist: { slug: "clara-wijaya" },
      },
    });

    // Pick a far-future slot unlikely to collide with seeded dates
    const slotStart = new Date("2027-03-15T10:00:00.000Z");

    const { booking, payment } = await createHomeBooking(
      { id: customer.id, role: customer.role },
      {
        therapistServiceId: offering.id,
        scheduledStart: slotStart.toISOString(),
        areaLabel: "Kuningan, Jakarta Selatan",
        exactAddress: "Jl. Prof. Dr. Satrio No. 99 Tower B #1802",
        addressNotes: "Leave ID with lobby reception",
        latitude: -6.2241,
        longitude: 106.8266,
        customerNotes: "Soft glow finish",
        paymentMethod: "QRIS",
      }
    );
    createdBookingIds.push(booking.id);

    // Makeup & Bridal has an 18% (1800 bps) category commission rule!
    expect(booking.status).toBe(BookingStatus.PENDING_PAYMENT);
    expect(booking.commissionBps).toBe(1800);
    expect(booking.platformFeeIdr + booking.therapistNetIdr).toBe(
      booking.grossAmountIdr
    );
    expect(booking.arrivalPin).toMatch(/^[0-9]{4}$/);
    expect(payment.status).toBe("PENDING");

    // Overlapping slot 30 minutes later for the SAME therapist MUST be rejected (409)
    const overlappingStart = new Date("2027-03-15T10:30:00.000Z");
    await expect(
      createHomeBooking(
        { id: customer.id, role: customer.role },
        {
          therapistServiceId: offering.id,
          scheduledStart: overlappingStart.toISOString(),
          areaLabel: "Kemang, Jakarta Selatan",
          exactAddress: "Jl. Kemang Timur No. 12",
          addressNotes: "",
          latitude: -6.2607,
          longitude: 106.8132,
          customerNotes: "",
          paymentMethod: "QRIS",
        }
      )
    ).rejects.toThrow(BookingDomainError);

    // Settle payment -> confirms booking and posts 3 immutable double-entry ledger lines
    const settled = await settleBookingPayment({
      bookingId: booking.id,
      actorId: customer.id,
      actorRole: customer.role,
    });
    expect(settled.alreadyPaid).toBe(false);
    expect(settled.booking.status).toBe(BookingStatus.CONFIRMED);

    // Settling a second time is strictly idempotent
    const settledAgain = await settleBookingPayment({
      bookingId: booking.id,
      actorId: customer.id,
      actorRole: customer.role,
    });
    expect(settledAgain.alreadyPaid).toBe(true);

    const ledgerLines = await prisma.ledgerEntry.findMany({
      where: { bookingId: booking.id },
    });
    expect(ledgerLines).toHaveLength(3);
    expect(
      ledgerLines.find((l) => l.entryType === LedgerEntryType.PLATFORM_COMMISSION)
        ?.amountIdr
    ).toBe(booking.platformFeeIdr);
  });

  it("verifies HMAC-SHA256 payment webhook signatures with constant-time comparison", () => {
    const payload = JSON.stringify({
      bookingCode: "KKR-20261212-0003",
      providerReference: "MIDTRANS-998877",
      status: "PAID",
    });

    const validSig = signWebhookPayload(payload, "test-secret");
    expect(verifyWebhookSignature(payload, validSig, "test-secret")).toBe(true);
    expect(
      verifyWebhookSignature(payload, "deadbeef", "test-secret")
    ).toBe(false);
    expect(
      verifyWebhookSignature(payload + "tampered", validSig, "test-secret")
    ).toBe(false);
  });
});
