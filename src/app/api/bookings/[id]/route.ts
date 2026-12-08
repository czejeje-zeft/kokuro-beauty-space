import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  assertBookingAccess,
  handleApiError,
  redactBookingAddressForViewer,
  requireAuth,
} from "@/lib/auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        service: {
          select: {
            id: true,
            slug: true,
            name: true,
            durationMinutes: true,
            category: { select: { name: true, slug: true } },
          },
        },
        therapist: {
          select: {
            id: true,
            slug: true,
            displayName: true,
            headline: true,
            city: true,
          },
        },
        customer: { select: { id: true, fullName: true } },
        payment: true,
        statusEvents: { orderBy: { createdAt: "asc" } },
        review: true,
        safetyIncidents: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            severity: true,
            category: true,
            description: true,
            status: true,
            createdAt: true,
          },
        },
      },
    });

    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    assertBookingAccess(user, booking);

    const sanitized = redactBookingAddressForViewer(booking, user);
    // Only customer and admins should see arrivalPin directly; therapist enters it on arrival
    const hidePinFromTherapist =
      user.role === "THERAPIST" && user.id !== booking.customerId;

    return NextResponse.json(
      {
        booking: {
          ...sanitized,
          arrivalPin: hidePinFromTherapist ? null : sanitized.arrivalPin,
        },
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
