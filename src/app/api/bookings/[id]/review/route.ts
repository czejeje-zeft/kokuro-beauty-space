import { NextResponse } from "next/server";
import { BookingStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import {
  assertOwnershipOrAdmin,
  handleApiError,
  requireAuth,
} from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";
import { isTrustedOrigin } from "@/lib/security";
import { createReviewSchema } from "@/lib/validators/booking";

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
      include: { review: true },
    });

    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    assertOwnershipOrAdmin(user, booking.customerId, ["SUPER_ADMIN"]);

    if (booking.status !== BookingStatus.COMPLETED) {
      return NextResponse.json(
        { error: "Reviews can only be submitted after the appointment is completed" },
        { status: 400 }
      );
    }

    if (booking.review) {
      return NextResponse.json(
        { error: "A review has already been submitted for this appointment" },
        { status: 409 }
      );
    }

    const body = await request.json();
    const parsed = createReviewSchema.parse(body);

    const review = await prisma.$transaction(async (tx) => {
      const created = await tx.review.create({
        data: {
          bookingId: booking.id,
          customerId: booking.customerId,
          therapistId: booking.therapistId,
          rating: parsed.rating,
          comment: parsed.comment,
          isPublished: true,
        },
      });

      const stats = await tx.review.aggregate({
        where: { therapistId: booking.therapistId, isPublished: true },
        _avg: { rating: true },
        _count: { _all: true },
      });

      await tx.therapistProfile.update({
        where: { id: booking.therapistId },
        data: {
          ratingAvg: Number((stats._avg.rating ?? parsed.rating).toFixed(2)),
          reviewCount: stats._count._all,
        },
      });

      await recordAuditLog(
        {
          actorId: user.id,
          actorRole: user.role,
          action: "REVIEW_SUBMITTED",
          entityType: "Review",
          entityId: created.id,
          metadata: { bookingId: booking.id, rating: parsed.rating },
          ipAddress: getClientIp(request),
        },
        tx
      );

      return created;
    });

    return NextResponse.json({ review }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
