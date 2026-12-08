import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError, requireRoles } from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";
import { isTrustedOrigin } from "@/lib/security";
import { updateTherapistProfileSchema } from "@/lib/validators/therapist";

export async function PATCH(request: Request) {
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
    const parsed = updateTherapistProfileSchema.parse(body);

    const updated = await prisma.$transaction(async (tx) => {
      const profile = await tx.therapistProfile.update({
        where: { id: user.therapistProfileId! },
        data: {
          displayName: parsed.displayName,
          headline: parsed.headline,
          bio: parsed.bio,
          yearsExperience: parsed.yearsExperience,
          city: parsed.city,
          serviceAreas: parsed.serviceAreas,
          coverageRadiusKm: parsed.coverageRadiusKm,
          isAcceptingBookings: parsed.isAcceptingBookings,
          bankName: parsed.bankName || null,
          bankAccountNumber: parsed.bankAccountNumber || null,
          bankAccountHolder: parsed.bankAccountHolder || null,
        },
      });

      await recordAuditLog(
        {
          actorId: user.id,
          actorRole: user.role,
          action: "THERAPIST_PROFILE_UPDATED",
          entityType: "TherapistProfile",
          entityId: profile.id,
          metadata: {
            city: profile.city,
            coverageRadiusKm: profile.coverageRadiusKm,
            isAcceptingBookings: profile.isAcceptingBookings,
          },
          ipAddress: getClientIp(request),
        },
        tx
      );

      return profile;
    });

    return NextResponse.json({ profile: updated }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
