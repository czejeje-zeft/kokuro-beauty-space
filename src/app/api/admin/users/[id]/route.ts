import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { AdminDomainError, updateUserGovernance } from "@/lib/admin";
import { handleApiError, requireRoles } from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";
import { isTrustedOrigin } from "@/lib/security";
import { updateUserGovernanceSchema } from "@/lib/validators/admin";

export async function PATCH(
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

    const admin = await requireRoles([UserRole.SUPER_ADMIN]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateUserGovernanceSchema.parse(body);

    const user = await updateUserGovernance(
      admin,
      id,
      parsed,
      getClientIp(request)
    );

    return NextResponse.json({ user }, { status: 200 });
  } catch (error) {
    if (error instanceof AdminDomainError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }
    return handleApiError(error);
  }
}
