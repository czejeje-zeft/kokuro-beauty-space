import { NextResponse } from "next/server";
import { TherapistVerificationStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import {
  createSession,
  getDefaultPortalPath,
  handleApiError,
  setSessionCookie,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { hashPassword, isTrustedOrigin, slugify } from "@/lib/security";
import { registerSchema } from "@/lib/validators/auth";

export async function POST(request: Request) {
  try {
    if (!isTrustedOrigin(request)) {
      return NextResponse.json(
        { error: "Untrusted request origin" },
        { status: 403 }
      );
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`auth:register:${ip}`, {
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again later." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = registerSchema.parse(body);

    const existingEmail = await prisma.user.findUnique({
      where: { email: parsed.email },
      select: { id: true },
    });
    if (existingEmail) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    if (parsed.phone) {
      const existingPhone = await prisma.user.findUnique({
        where: { phone: parsed.phone },
        select: { id: true },
      });
      if (existingPhone) {
        return NextResponse.json(
          { error: "An account with this phone number already exists" },
          { status: 409 }
        );
      }
    }

    const passwordHash = await hashPassword(parsed.password);
    const role: UserRole =
      parsed.accountType === "THERAPIST"
        ? UserRole.THERAPIST
        : UserRole.CUSTOMER;

    const createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName: parsed.fullName,
          email: parsed.email,
          phone: parsed.phone ?? null,
          passwordHash,
          role,
        },
      });

      if (role === UserRole.THERAPIST) {
        const baseSlug = slugify(parsed.fullName) || "therapist";
        const uniqueSuffix = user.id.slice(-5).toLowerCase();
        const profile = await tx.therapistProfile.create({
          data: {
            userId: user.id,
            slug: `${baseSlug}-${uniqueSuffix}`,
            displayName: parsed.fullName,
            headline:
              parsed.headline ?? "Independent Home-Service Beauty Therapist",
            bio: "Completing Kokuro Beauty Space onboarding and KYC verification.",
            city: parsed.city ?? "Jakarta",
            serviceAreas: parsed.serviceAreas ?? parsed.city ?? "Jakarta",
            verificationStatus: TherapistVerificationStatus.DRAFT,
            isAcceptingBookings: false,
          },
        });

        await tx.therapistAvailability.createMany({
          data: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
            therapistId: profile.id,
            dayOfWeek,
            startTime: "09:00",
            endTime: "18:00",
            isActive: dayOfWeek !== 0,
          })),
        });
      }

      await recordAuditLog(
        {
          actorId: user.id,
          actorRole: user.role,
          action: "USER_REGISTERED",
          entityType: "User",
          entityId: user.id,
          metadata: { role: user.role },
          ipAddress: ip,
        },
        tx
      );

      return user;
    });

    const { rawToken, session } = await createSession(createdUser.id, {
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
    });
    await setSessionCookie(rawToken, session.expiresAt);

    return NextResponse.json(
      {
        user: {
          id: createdUser.id,
          email: createdUser.email,
          fullName: createdUser.fullName,
          role: createdUser.role,
        },
        redirectTo: getDefaultPortalPath(createdUser.role),
      },
      {
        status: 201,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
