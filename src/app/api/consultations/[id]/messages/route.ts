import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  assertConsultationAccess,
  handleApiError,
  requireAuth,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { isTrustedOrigin } from "@/lib/security";
import { sendConsultationMessageSchema } from "@/lib/validators/booking";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;

    const thread = await prisma.consultationThread.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, fullName: true } },
        therapist: {
          select: { id: true, slug: true, displayName: true, headline: true },
        },
        service: { select: { id: true, slug: true, name: true } },
        messages: {
          orderBy: { createdAt: "asc" },
          include: {
            sender: { select: { id: true, fullName: true, role: true } },
          },
        },
      },
    });

    if (!thread) {
      return NextResponse.json(
        { error: "Consultation thread not found" },
        { status: 404 }
      );
    }

    assertConsultationAccess(user, thread);

    return NextResponse.json(
      { thread },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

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

    const user = await requireAuth();
    const { id } = await context.params;

    const rate = checkRateLimit(`consult:msg:${user.id}`, {
      limit: 60,
      windowMs: 10 * 60 * 1000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Message rate limit reached. Please pause briefly." },
        { status: 429 }
      );
    }

    const thread = await prisma.consultationThread.findUnique({
      where: { id },
      select: { id: true, customerId: true, therapistId: true, status: true },
    });
    if (!thread) {
      return NextResponse.json(
        { error: "Consultation thread not found" },
        { status: 404 }
      );
    }

    assertConsultationAccess(user, thread);

    const body = await request.json();
    const parsed = sendConsultationMessageSchema.parse(body);

    const message = await prisma.$transaction(async (tx) => {
      const created = await tx.consultationMessage.create({
        data: {
          threadId: thread.id,
          senderId: user.id,
          body: parsed.body,
        },
        include: {
          sender: { select: { id: true, fullName: true, role: true } },
        },
      });

      await tx.consultationThread.update({
        where: { id: thread.id },
        data: { lastMessageAt: new Date() },
      });

      return created;
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
