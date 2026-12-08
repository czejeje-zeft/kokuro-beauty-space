import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRoles } from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";
import { isTrustedOrigin } from "@/lib/security";
import {
  submitNewServiceProposal,
  TherapistDomainError,
} from "@/lib/therapist";
import { createServiceProposalSchema } from "@/lib/validators/therapist";

export async function GET() {
  try {
    const user = await requireRoles([UserRole.THERAPIST]);
    if (!user.therapistProfileId) {
      return NextResponse.json(
        { error: "Therapist profile not found" },
        { status: 404 }
      );
    }

    const proposals = await prisma.serviceProposal.findMany({
      where: { therapistId: user.therapistProfileId },
      include: {
        category: { select: { id: true, name: true } },
        approvedService: { select: { id: true, slug: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      { proposals },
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

    const user = await requireRoles([UserRole.THERAPIST]);
    const body = await request.json();
    const parsed = createServiceProposalSchema.parse(body);

    const proposal = await submitNewServiceProposal(
      user,
      parsed,
      getClientIp(request)
    );

    return NextResponse.json({ proposal }, { status: 201 });
  } catch (error) {
    if (error instanceof TherapistDomainError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }
    return handleApiError(error);
  }
}
