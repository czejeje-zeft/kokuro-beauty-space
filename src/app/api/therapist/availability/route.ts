import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRoles } from "@/lib/auth";
import { isTrustedOrigin } from "@/lib/security";
import { updateAvailabilitySchema } from "@/lib/validators/therapist";

export async function PUT(request: Request) {
  try {
    if (!isTrustedOrigin(request)) {
      return NextResponse.json(
        { error: "Untrusted request origin" },
        { status: 403 }
      );
    }

    const user = await requireRoles([UserRole.THERAPIST]);
    if (!user.therapistProfileId) {
      return NextResponse.json(
        { error: "Therapist profile not found" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const parsed = updateAvailabilitySchema.parse(body);

    const updated = await prisma.$transaction(async (tx) => {
      for (const slot of parsed.slots) {
        if (slot.isActive && slot.startTime >= slot.endTime) {
          throw new Error(
            `Start time must be before end time for day ${slot.dayOfWeek}`
          );
        }
        await tx.therapistAvailability.upsert({
          where: {
            therapistId_dayOfWeek: {
              therapistId: user.therapistProfileId!,
              dayOfWeek: slot.dayOfWeek,
            },
          },
          update: {
            startTime: slot.startTime,
            endTime: slot.endTime,
            isActive: slot.isActive,
          },
          create: {
            therapistId: user.therapistProfileId!,
            dayOfWeek: slot.dayOfWeek,
            startTime: slot.startTime,
            endTime: slot.endTime,
            isActive: slot.isActive,
          },
        });
      }

      return tx.therapistAvailability.findMany({
        where: { therapistId: user.therapistProfileId! },
        orderBy: { dayOfWeek: "asc" },
      });
    });

    return NextResponse.json({ availabilities: updated }, { status: 200 });
  } catch (error) {
    if (error instanceof Error && error.message.includes("Start time must")) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return handleApiError(error);
  }
}
