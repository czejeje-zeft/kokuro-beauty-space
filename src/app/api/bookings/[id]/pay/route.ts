import { NextResponse } from "next/server";
import { PaymentMethod } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  assertOwnershipOrAdmin,
  handleApiError,
  requireAuth,
} from "@/lib/auth";
import { BookingDomainError, settleBookingPayment } from "@/lib/bookings";
import { getClientIp } from "@/lib/rate-limit";
import { isTrustedOrigin } from "@/lib/security";
import { payBookingSchema } from "@/lib/validators/booking";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isTrustedOrigin(request)) {
      return NextResponse.json(
        { error: "Untrusted request origin" },
        { status: 403 }
      );
    }

    const user = await requireAuth();
    const { id } = await context.params;

    const booking = await prisma.booking.findUnique({
      where: { id },
      select: { id: true, customerId: true },
    });
    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    assertOwnershipOrAdmin(user, booking.customerId, [
      "SUPER_ADMIN",
      "FINANCE_ADMIN",
    ]);

    const body = await request.json().catch(() => ({}));
    const parsed = payBookingSchema.parse(body);

    const result = await settleBookingPayment({
      bookingId: booking.id,
      actorId: user.id,
      actorRole: user.role,
      paymentMethod: parsed.paymentMethod as PaymentMethod | undefined,
      ipAddress: getClientIp(request),
    });

    return NextResponse.json(
      {
        booking: result.booking,
        payment: result.payment,
        alreadyPaid: result.alreadyPaid,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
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
