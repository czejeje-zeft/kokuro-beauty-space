import { NextResponse } from "next/server";
import {
  KycDocumentStatus,
  KycDocumentType,
  TherapistVerificationStatus,
  UserRole,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError, requireRoles } from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";
import { isTrustedOrigin } from "@/lib/security";
import { submitKycDocumentSchema } from "@/lib/validators/therapist";

export async function POST(request: Request) {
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
    const parsed = submitKycDocumentSchema.parse(body);

    const result = await prisma.$transaction(async (tx) => {
      const doc = await tx.therapistDocument.create({
        data: {
          therapistId: user.therapistProfileId!,
          type: parsed.type as KycDocumentType,
          title: parsed.title,
          fileUrl: parsed.fileUrl,
          status: KycDocumentStatus.PENDING,
        },
      });

      const currentProfile = await tx.therapistProfile.findUniqueOrThrow({
        where: { id: user.therapistProfileId! },
      });

      let verificationStatus = currentProfile.verificationStatus;
      if (
        parsed.submitForReview &&
        (currentProfile.verificationStatus ===
          TherapistVerificationStatus.DRAFT ||
          currentProfile.verificationStatus ===
            TherapistVerificationStatus.REJECTED)
      ) {
        const updatedProfile = await tx.therapistProfile.update({
          where: { id: currentProfile.id },
          data: {
            verificationStatus: TherapistVerificationStatus.PENDING_REVIEW,
            rejectionReason: null,
          },
        });
        verificationStatus = updatedProfile.verificationStatus;
      }

      await recordAuditLog(
        {
          actorId: user.id,
          actorRole: user.role,
          action: "THERAPIST_KYC_SUBMITTED",
          entityType: "TherapistDocument",
          entityId: doc.id,
          metadata: {
            type: doc.type,
            verificationStatus,
          },
          ipAddress: getClientIp(request),
        },
        tx
      );

      return { document: doc, verificationStatus };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
