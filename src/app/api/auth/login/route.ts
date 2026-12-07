import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import {
  createSession,
  getDefaultPortalPath,
  handleApiError,
  setSessionCookie,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isTrustedOrigin, verifyPassword } from "@/lib/security";
import { loginSchema } from "@/lib/validators/auth";

export async function POST(request: Request) {
  try {
    if (!isTrustedOrigin(request)) {
      return NextResponse.json(
        { error: "Untrusted request origin" },
        { status: 403 }
      );
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`auth:login:${ip}`, {
      limit: 15,
      windowMs: 15 * 60 * 1000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a few minutes." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email: parsed.email },
      include: {
        therapistProfile: {
          select: { id: true, verificationStatus: true },
        },
      },
    });

    const passwordValid = user
      ? await verifyPassword(parsed.password, user.passwordHash)
      : false;

    if (!user || !passwordValid) {
      await recordAuditLog({
        actorId: user?.id ?? null,
        actorRole: user?.role ?? null,
        action: "USER_LOGIN_FAILED",
        entityType: "User",
        entityId: user?.id ?? null,
        metadata: { email: parsed.email },
        ipAddress: ip,
      });

      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "This account has been suspended. Please contact support." },
        { status: 403 }
      );
    }

    const { rawToken, session } = await createSession(user.id, {
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
    });
    await setSessionCookie(rawToken, session.expiresAt);

    await recordAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "USER_LOGGED_IN",
      entityType: "Session",
      entityId: session.id,
      ipAddress: ip,
    });

    return NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          therapistProfileId: user.therapistProfile?.id ?? null,
          therapistVerificationStatus:
            user.therapistProfile?.verificationStatus ?? null,
        },
        redirectTo: getDefaultPortalPath(user.role),
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
