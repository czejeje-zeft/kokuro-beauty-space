import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { handleApiError, requireRoles } from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";
import { isTrustedOrigin } from "@/lib/security";
import {
  createTherapistPayoutRequest,
  TherapistDomainError,
} from "@/lib/therapist";
import { createPayoutRequestSchema } from "@/lib/validators/therapist";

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
    const parsed = createPayoutRequestSchema.parse(body);

    const payout = await createTherapistPayoutRequest(
      user,
      parsed,
      getClientIp(request)
    );

    return NextResponse.json({ payout }, { status: 201 });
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
