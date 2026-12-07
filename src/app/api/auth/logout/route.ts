import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import {
  clearSessionCookie,
  getCurrentUser,
  handleApiError,
  revokeSessionByToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";
import { isTrustedOrigin } from "@/lib/security";

export async function POST(request: Request) {
  try {
    if (!isTrustedOrigin(request)) {
      return NextResponse.json(
        { error: "Untrusted request origin" },
        { status: 403 }
      );
    }

    const currentUser = await getCurrentUser();
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

    if (rawToken) {
      await revokeSessionByToken(rawToken);
    }
    await clearSessionCookie();

    if (currentUser) {
      await recordAuditLog({
        actorId: currentUser.id,
        actorRole: currentUser.role,
        action: "USER_LOGGED_OUT",
        entityType: "User",
        entityId: currentUser.id,
        ipAddress: getClientIp(request),
      });
    }

    return NextResponse.json(
      { ok: true },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
