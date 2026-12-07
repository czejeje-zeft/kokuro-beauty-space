import crypto from "crypto";
import {
  BookingStatus,
  PaymentMethod,
  PaymentStatus,
  TherapistVerificationStatus,
  UserRole,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { AuthUser } from "@/lib/auth";
import { calculateCommission } from "@/lib/domain";
import {
  recordBookingSettlementLedger,
  resolveCommissionRate,
} from "@/lib/ledger";
import { generateArrivalPin } from "@/lib/security";
import type { CreateBookingInput } from "@/lib/validators/booking";

export const STANDARD_TRAVEL_FEE_IDR = 20_000;

export class BookingDomainError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode: number = 400) {
    super(message);
    this.name = "BookingDomainError";
    this.statusCode = statusCode;
  }
}

function generateBookingCode(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `KKR-${y}${m}${d}-${rand}`;
}

export function signWebhookPayload(
  rawBody: string,
  secret: string = process.env.PAYMENT_WEBHOOK_SECRET ??
    "change-me-in-production-kokuro-webhook"
): string {
  return crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
}

export function verifyWebhookSignature(
  rawBody: string,
  providedSignature: string,
  secret: string = process.env.PAYMENT_WEBHOOK_SECRET ??
    "change-me-in-production-kokuro-webhook"
): boolean {
  if (!providedSignature) return false;
  const expected = signWebhookPayload(rawBody, secret);
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(providedSignature, "utf8");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Creates a home-service booking transactionally with:
 * - Verified therapist & active offering check
 * - Overlapping booking & blocked-slot double-booking prevention
 * - Dynamic category/global commission calculation snapshot
 * - Cryptographic 4-digit arrival PIN
 * - Pending Payment record & AuditLog
 */
export async function createHomeBooking(
  customer: Pick<AuthUser, "id" | "role">,
  input: CreateBookingInput,
  ipAddress?: string | null
) {
  const scheduledStart = new Date(input.scheduledStart);
  if (Number.isNaN(scheduledStart.getTime())) {
    throw new BookingDomainError("Invalid appointment start time", 400);
  }
  if (scheduledStart.getTime() < Date.now() - 60_000) {
    throw new BookingDomainError(
      "Appointment time must be scheduled in the future",
      400
    );
  }

  return prisma.$transaction(async (tx) => {
    const offering = await tx.therapistService.findUnique({
      where: { id: input.therapistServiceId },
      include: {
        service: { include: { category: true } },
        therapist: true,
      },
    });

    if (
      !offering ||
      !offering.isActive ||
      !offering.service.isActive ||
      !offering.service.category.isActive
    ) {
      throw new BookingDomainError(
        "Selected service offering is no longer available",
        404
      );
    }

    if (
      offering.therapist.verificationStatus !==
        TherapistVerificationStatus.VERIFIED ||
      !offering.therapist.isAcceptingBookings
    ) {
      throw new BookingDomainError(
        "Selected therapist is currently not accepting bookings",
        400
      );
    }

    if (offering.therapist.userId === customer.id) {
      throw new BookingDomainError(
        "You cannot book your own therapist profile",
        400
      );
    }

    const scheduledEnd = new Date(
      scheduledStart.getTime() + offering.durationMinutes * 60 * 1000
    );

    // Double-booking prevention: check overlapping non-cancelled bookings
    const conflictingBooking = await tx.booking.findFirst({
      where: {
        therapistId: offering.therapistId,
        status: { not: BookingStatus.CANCELLED },
        scheduledStart: { lt: scheduledEnd },
        scheduledEnd: { gt: scheduledStart },
      },
      select: { id: true, bookingCode: true },
    });

    if (conflictingBooking) {
      throw new BookingDomainError(
        "This therapist already has an appointment during that time slot. Please choose another time.",
        409
      );
    }

    // Check therapist blocked slots
    const blockedSlot = await tx.therapistBlockedSlot.findFirst({
      where: {
        therapistId: offering.therapistId,
        startsAt: { lt: scheduledEnd },
        endsAt: { gt: scheduledStart },
      },
      select: { id: true },
    });

    if (blockedSlot) {
      throw new BookingDomainError(
        "This therapist has blocked off that time window. Please choose another slot.",
        409
      );
    }

    const { commissionBps } = await resolveCommissionRate(
      tx,
      offering.service.categoryId
    );
    const servicePriceIdr = offering.priceIdr;
    const travelFeeIdr = STANDARD_TRAVEL_FEE_IDR;
    const grossAmountIdr = servicePriceIdr + travelFeeIdr;
    const breakdown = calculateCommission(grossAmountIdr, commissionBps);

    const bookingCode = generateBookingCode(scheduledStart);
    const arrivalPin = generateArrivalPin();

    const booking = await tx.booking.create({
      data: {
        bookingCode,
        customerId: customer.id,
        therapistId: offering.therapistId,
        therapistServiceId: offering.id,
        serviceId: offering.serviceId,
        scheduledStart,
        scheduledEnd,
        status: BookingStatus.PENDING_PAYMENT,
        areaLabel: input.areaLabel,
        exactAddress: input.exactAddress,
        addressNotes: input.addressNotes || null,
        latitude: input.latitude,
        longitude: input.longitude,
        arrivalPin,
        servicePriceIdr,
        travelFeeIdr,
        grossAmountIdr: breakdown.grossAmountIdr,
        commissionBps: breakdown.commissionBps,
        platformFeeIdr: breakdown.platformFeeIdr,
        therapistNetIdr: breakdown.therapistNetIdr,
        customerNotes: input.customerNotes || null,
      },
      include: {
        service: { select: { name: true, slug: true } },
        therapist: { select: { displayName: true, slug: true } },
      },
    });

    await tx.bookingStatusEvent.create({
      data: {
        bookingId: booking.id,
        fromStatus: null,
        toStatus: BookingStatus.PENDING_PAYMENT,
        actorId: customer.id,
        note: "Home-service booking created; awaiting payment settlement",
      },
    });

    const payment = await tx.payment.create({
      data: {
        bookingId: booking.id,
        idempotencyKey: `pay-${booking.bookingCode}`,
        provider: "kokuro_sandbox",
        method: input.paymentMethod as PaymentMethod,
        amountIdr: breakdown.grossAmountIdr,
        status: PaymentStatus.PENDING,
      },
    });

    await recordAuditLog(
      {
        actorId: customer.id,
        actorRole: customer.role as UserRole,
        action: "BOOKING_CREATED",
        entityType: "Booking",
        entityId: booking.id,
        metadata: {
          bookingCode: booking.bookingCode,
          therapistId: booking.therapistId,
          grossAmountIdr: booking.grossAmountIdr,
          commissionBps: booking.commissionBps,
        },
        ipAddress,
      },
      tx
    );

    return { booking, payment };
  });
}

/**
 * Idempotently settles a booking's payment, transitions PENDING_PAYMENT -> CONFIRMED,
 * and posts immutable double-entry ledger lines (Gross, Platform Commission, Therapist Net).
 */
export async function settleBookingPayment(params: {
  bookingId: string;
  actorId?: string | null;
  actorRole?: UserRole | null;
  paymentMethod?: PaymentMethod;
  providerReference?: string;
  webhookPayload?: string;
  ipAddress?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: params.bookingId },
      include: { payment: true },
    });

    if (!booking || !booking.payment) {
      throw new BookingDomainError("Booking or payment record not found", 404);
    }

    if (booking.status === BookingStatus.CANCELLED) {
      throw new BookingDomainError("Cannot pay for a cancelled booking", 400);
    }

    if (booking.payment.status === PaymentStatus.PAID) {
      return { booking, payment: booking.payment, alreadyPaid: true };
    }

    const now = new Date();
    const providerReference =
      params.providerReference ??
      `KKR-PAY-${booking.bookingCode}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

    const payment = await tx.payment.update({
      where: { id: booking.payment.id },
      data: {
        status: PaymentStatus.PAID,
        method: params.paymentMethod ?? booking.payment.method,
        providerReference,
        paidAt: now,
        webhookPayload: params.webhookPayload ?? booking.payment.webhookPayload,
      },
    });

    const updatedBooking =
      booking.status === BookingStatus.PENDING_PAYMENT
        ? await tx.booking.update({
            where: { id: booking.id },
            data: { status: BookingStatus.CONFIRMED },
          })
        : booking;

    if (booking.status === BookingStatus.PENDING_PAYMENT) {
      await tx.bookingStatusEvent.create({
        data: {
          bookingId: booking.id,
          fromStatus: BookingStatus.PENDING_PAYMENT,
          toStatus: BookingStatus.CONFIRMED,
          actorId: params.actorId ?? null,
          note: `Payment settled via ${payment.method} (${providerReference})`,
        },
      });
    }

    await recordBookingSettlementLedger(tx, {
      bookingId: booking.id,
      bookingCode: booking.bookingCode,
      paymentId: payment.id,
      therapistId: booking.therapistId,
      grossAmountIdr: booking.grossAmountIdr,
      commissionBps: booking.commissionBps,
    });

    await recordAuditLog(
      {
        actorId: params.actorId ?? null,
        actorRole: params.actorRole ?? null,
        action: "PAYMENT_SETTLED",
        entityType: "Payment",
        entityId: payment.id,
        metadata: {
          bookingCode: booking.bookingCode,
          grossAmountIdr: booking.grossAmountIdr,
          platformFeeIdr: booking.platformFeeIdr,
          therapistNetIdr: booking.therapistNetIdr,
          providerReference,
        },
        ipAddress: params.ipAddress,
      },
      tx
    );

    return { booking: updatedBooking, payment, alreadyPaid: false };
  });
}
