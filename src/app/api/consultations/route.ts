import { NextResponse } from "next/server";
import { TherapistVerificationStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth, requireRoles } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { isTrustedOrigin } from "@/lib/security";
import { createConsultationThreadSchema } from "@/lib/validators/booking";

export async function GET() {
  try {
    const user = await requireAuth();

    const where =
      user.role === UserRole.OPS_ADMIN || user.role === UserRole.SUPER_ADMIN
        ? {}
        : user.role === UserRole.THERAPIST && user.therapistProfileId
          ? { therapistId: user.therapistProfileId }
          : { customerId: user.id };

    const threads = await prisma.consultationThread.findMany({
      where,
      include: {
        customer: { select: { id: true, fullName: true } },
        therapist: {
          select: { id: true, slug: true, displayName: true, headline: true },
        },
        service: { select: { id: true, slug: true, name: true } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            body: true,
            senderId: true,
            createdAt: true,
          },
        },
      },
      orderBy: { lastMessageAt: "desc" },
      take: 50,
    });

    return NextResponse.json(
      { threads },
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

    const user = await requireRoles([UserRole.CUSTOMER]);
    const rate = checkRateLimit(`consult:create:${user.id}`, {
      limit: 20,
      windowMs: 15 * 60 * 1000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many consultation requests. Please try again shortly." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = createConsultationThreadSchema.parse(body);

    const therapist = await prisma.therapistProfile.findFirst({
      where: {
        id: parsed.therapistId,
        verificationStatus: TherapistVerificationStatus.VERIFIED,
      },
      select: { id: true, displayName: true },
    });

    if (!therapist) {
      return NextResponse.json(
        { error: "Verified therapist not found" },
        { status: 404 }
      );
    }

    const thread = await prisma.$transaction(async (tx) => {
      const createdThread = await tx.consultationThread.create({
        data: {
          customerId: user.id,
          therapistId: therapist.id,
          serviceId: parsed.serviceId ?? null,
          bookingId: parsed.bookingId ?? null,
          subject: parsed.subject,
          lastMessageAt: new Date(),
        },
      });

      await tx.consultationMessage.create({
        data: {
          threadId: createdThread.id,
          senderId: user.id,
          body: parsed.initialMessage,
        },
      });

      return tx.consultationThread.findUniqueOrThrow({
        where: { id: createdThread.id },
        include: {
          therapist: { select: { id: true, slug: true, displayName: true } },
          service: { select: { id: true, slug: true, name: true } },
          messages: {
            orderBy: { createdAt: "asc" },
            include: { sender: { select: { id: true, fullName: true, role: true } } },
          },
        },
      });
    });

    return NextResponse.json({ thread }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
