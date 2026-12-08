import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { AdminDomainError, createCommissionRule } from "@/lib/admin";
import { handleApiError, requireRoles } from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";
import { isTrustedOrigin } from "@/lib/security";
import { createCommissionRuleSchema } from "@/lib/validators/admin";

export async function POST(request: Request) {
  try {
    if (!isTrustedOrigin(request)) {
      return NextResponse.json(
        { error: "Untrusted request origin" },
        { status: 403 }
      );
    }

    const admin = await requireRoles([UserRole.SUPER_ADMIN]);
    const body = await request.json();
    const parsed = createCommissionRuleSchema.parse(body);

    const rule = await createCommissionRule(
      admin,
      parsed,
      getClientIp(request)
    );

    return NextResponse.json({ rule }, { status: 201 });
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
