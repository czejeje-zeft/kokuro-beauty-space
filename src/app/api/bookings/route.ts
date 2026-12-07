import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  handleApiError,
  redactBookingAddressForViewer,
  requireAuth,
  requireRoles,
} from "@/lib/auth";
import { BookingDomainError, createHomeBooking } from "@/lib/bookings";
import { isAdminRole } from "@/lib/domain";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isTrustedOrigin } from "@/lib/security";
import { createBookingSchema } from "@/lib/validators/booking";

export async function GET() {
  try {
    const user = await requireAuth();

    const where = isAdminRole(user.role)
      ? {}
      : user.role === UserRole.THERAPIST && user.therapistProfileId
        ? { therapistId: user.therapistProfileId }
        : { customerId: user.id };

    const bookings = await prisma.booking.findMany({
      where,
      include: {
        service: { select: { id: true, slug: true, name: true } },
        therapist: { select: { id: true, slug: true, displayName: true } },
        customer: { select: { id: true, fullName: true } },
        payment: {
          select: { id: true, status: true, method: true, paidAt: true },
        },
      },
      orderBy: { scheduledStart: "desc" },
      take: 50,
    });

    const sanitized = bookings.map((b) =>
      redactBookingAddressForViewer(b, user)
    );

    return NextResponse.json(
      { bookings: sanitized },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    if (!isTrustedOrigin(request)) {
      return NextResponse.json(
        { error: "Untrusted request origin" },
        { status: 403 }
      );
    }

    const user = await requireRoles([UserRole.CUSTOMER]);
    const ip = getClientIp(request);

    const rate = checkRateLimit(`booking:create:${user.id}`, {
      limit: 20,
      windowMs: 15 * 60 * 1000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many booking requests. Please try again shortly." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = createBookingSchema.parse(body);

    const result = await createHomeBooking(user, parsed, ip);

    return NextResponse.json(
      {
        booking: result.booking,
        payment: {
          id: result.payment.id,
          status: result.payment.status,
          method: result.payment.method,
          amountIdr: result.payment.amountIdr,
        },
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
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
