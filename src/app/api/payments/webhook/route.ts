import { NextResponse } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/auth";
import {
  BookingDomainError,
  settleBookingPayment,
  verifyWebhookSignature,
} from "@/lib/bookings";
import { getClientIp } from "@/lib/rate-limit";
import { paymentWebhookSchema } from "@/lib/validators/booking";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-kokuro-signature") ?? "";

    if (!verifyWebhookSignature(rawBody, signature)) {
      return NextResponse.json(
        { error: "Invalid webhook signature" },
        { status: 401 }
      );
    }

    const parsed = paymentWebhookSchema.parse(JSON.parse(rawBody));
    const booking = await prisma.booking.findUnique({
      where: { bookingCode: parsed.bookingCode },
      include: { payment: true },
    });

    if (!booking || !booking.payment) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    if (parsed.status === "FAILED") {
      if (booking.payment.status !== PaymentStatus.PAID) {
        await prisma.payment.update({
          where: { id: booking.payment.id },
          data: {
            status: PaymentStatus.FAILED,
            providerReference: parsed.providerReference,
            webhookPayload: rawBody,
          },
        });
      }
      return NextResponse.json({ ok: true, status: "FAILED" }, { status: 200 });
    }

    const result = await settleBookingPayment({
      bookingId: booking.id,
      providerReference: parsed.providerReference,
      webhookPayload: rawBody,
      ipAddress: getClientIp(request),
    });

    return NextResponse.json(
      {
        ok: true,
        bookingCode: booking.bookingCode,
        alreadyPaid: result.alreadyPaid,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof BookingDomainError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }
    return handleApiError(error);
  }
}
