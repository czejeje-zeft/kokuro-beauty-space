import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { handleApiError, requireRoles } from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";
import { isTrustedOrigin } from "@/lib/security";
import {
  advanceTherapistBookingStatus,
  TherapistDomainError,
} from "@/lib/therapist";
import { advanceBookingLifecycleSchema } from "@/lib/validators/therapist";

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

    const user = await requireRoles([UserRole.THERAPIST]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = advanceBookingLifecycleSchema.parse(body);

    const booking = await advanceTherapistBookingStatus(
      user,
      id,
      parsed,
      getClientIp(request)
    );

    return NextResponse.json({ booking }, { status: 200 });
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
