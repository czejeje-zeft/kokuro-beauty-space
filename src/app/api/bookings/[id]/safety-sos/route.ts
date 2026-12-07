import { NextResponse } from "next/server";
import { SafetySeverity } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { assertBookingAccess, handleApiError, requireAuth } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isTrustedOrigin } from "@/lib/security";
import { createSafetyIncidentSchema } from "@/lib/validators/booking";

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
    const ip = getClientIp(request);

    const rate = checkRateLimit(`safety:sos:${user.id}`, {
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Safety alerts already received. Operations is responding." },
        { status: 429 }
      );
    }

    const booking = await prisma.booking.findUnique({
      where: { id },
      select: {
        id: true,
        bookingCode: true,
        customerId: true,
        therapistId: true,
        latitude: true,
        longitude: true,
      },
    });
    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    assertBookingAccess(user, booking);

    const body = await request.json();
    const parsed = createSafetyIncidentSchema.parse(body);

    const incident = await prisma.$transaction(async (tx) => {
      const created = await tx.safetyIncident.create({
        data: {
          bookingId: booking.id,
          reporterId: user.id,
          severity: parsed.severity as SafetySeverity,
          category: parsed.category,
          description: parsed.description,
          latitude: parsed.latitude ?? booking.latitude,
          longitude: parsed.longitude ?? booking.longitude,
        },
      });

      await recordAuditLog(
        {
          actorId: user.id,
          actorRole: user.role,
          action: "SAFETY_SOS_REPORTED",
          entityType: "SafetyIncident",
          entityId: created.id,
          metadata: {
            bookingCode: booking.bookingCode,
            severity: created.severity,
            category: created.category,
          },
          ipAddress: ip,
        },
        tx
      );

      return created;
    });

    return NextResponse.json(
      { incident },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
