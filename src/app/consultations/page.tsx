import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TherapistVerificationStatus, UserRole } from "@prisma/client";
import { ConsultationClient } from "@/components/consultations/ConsultationClient";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "In-App Consultations",
};

interface ConsultationsPageProps {
  searchParams: Promise<{ therapistId?: string; serviceId?: string }>;
}

export default async function ConsultationsPage({
  searchParams,
}: ConsultationsPageProps) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/login?next=/consultations");
  }

  const where =
    user.role === UserRole.OPS_ADMIN || user.role === UserRole.SUPER_ADMIN
      ? {}
      : user.role === UserRole.THERAPIST && user.therapistProfileId
        ? { therapistId: user.therapistProfileId }
        : { customerId: user.id };

  const [threads, prefillTherapist, prefillService] = await Promise.all([
    prisma.consultationThread.findMany({
      where,
      include: {
        customer: { select: { id: true, fullName: true } },
        therapist: { select: { id: true, slug: true, displayName: true } },
        service: { select: { id: true, slug: true, name: true } },
        messages: {
          orderBy: { createdAt: "asc" },
          include: {
            sender: { select: { id: true, fullName: true, role: true } },
          },
        },
      },
      orderBy: { lastMessageAt: "desc" },
      take: 30,
    }),
    sp.therapistId
      ? prisma.therapistProfile.findFirst({
          where: {
            id: sp.therapistId,
            verificationStatus: TherapistVerificationStatus.VERIFIED,
          },
          select: { id: true, displayName: true },
        })
      : Promise.resolve(null),
    sp.serviceId
      ? prisma.service.findUnique({
          where: { id: sp.serviceId },
          select: { id: true, name: true },
        })
      : Promise.resolve(null),
  ]);

  const serializedThreads = threads.map((t) => ({
    ...t,
    lastMessageAt: t.lastMessageAt.toISOString(),
    messages: t.messages.map((m) => ({
      ...m,
      createdAt: m.createdAt.toISOString(),
    })),
  }));

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 border-b border-border-soft pb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
            Direct Artist Messaging
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-ink">
            Beauty Consultations
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Discuss designs, skin sensitivities, or home setup details safely
            inside Kokuro before and during your booking.
          </p>
        </div>

        <ConsultationClient
          currentUserId={user.id}
          currentUserRole={user.role}
          initialThreads={serializedThreads}
          prefillTherapist={prefillTherapist}
          prefillService={prefillService}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
