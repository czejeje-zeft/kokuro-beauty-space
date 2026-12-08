import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Briefcase, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { TherapistStudioClient } from "@/components/therapist/TherapistStudioClient";
import {
  getCurrentUser,
  getDefaultPortalPath,
  redactBookingAddressForViewer,
} from "@/lib/auth";
import { formatIdr } from "@/lib/domain";
import { getTherapistWalletSummary } from "@/lib/ledger";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Therapist Studio Portal",
};

export default async function TherapistPortalPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/login?next=/therapist");
  }
  if (user.role !== "THERAPIST" || !user.therapistProfileId) {
    redirect(getDefaultPortalPath(user.role));
  }

  const therapistId = user.therapistProfileId;

  const [
    profile,
    bookings,
    categories,
    services,
    proposals,
    documents,
    availabilities,
    wallet,
    payouts,
    recentLedger,
    consultationCount,
  ] = await Promise.all([
    prisma.therapistProfile.findUniqueOrThrow({ where: { id: therapistId } }),
    prisma.booking.findMany({
      where: { therapistId },
      include: {
        service: { select: { name: true } },
        customer: { select: { fullName: true } },
      },
      orderBy: { scheduledStart: "desc" },
      take: 30,
    }),
    prisma.serviceCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, slug: true },
    }),
    prisma.service.findMany({
      where: { isActive: true },
      include: {
        category: { select: { name: true } },
        therapistServices: {
          where: { therapistId },
          take: 1,
        },
      },
      orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
    }),
    prisma.serviceProposal.findMany({
      where: { therapistId },
      include: { category: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.therapistDocument.findMany({
      where: { therapistId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.therapistAvailability.findMany({
      where: { therapistId },
      orderBy: { dayOfWeek: "asc" },
    }),
    prisma.$transaction((tx) => getTherapistWalletSummary(tx, therapistId)),
    prisma.payoutRequest.findMany({
      where: { therapistId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.ledgerEntry.findMany({
      where: {
        therapistId,
        entryType: { in: ["THERAPIST_EARNING", "PAYOUT_DEBIT"] },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.consultationThread.count({ where: { therapistId } }),
  ]);

  const activeServiceCount = services.filter(
    (s) => s.therapistServices[0]?.isActive
  ).length;

  const redactedBookings = bookings.map((b) => {
    const view = redactBookingAddressForViewer(b, user);
    return {
      id: b.id,
      bookingCode: b.bookingCode,
      status: b.status,
      scheduledStart: b.scheduledStart.toISOString(),
      serviceName: b.service.name,
      customerName: b.customer.fullName,
      areaLabel: view.areaLabel,
      exactAddress: view.exactAddress,
      addressNotes: view.addressNotes,
      isAddressMasked: view.isAddressMasked,
      grossAmountIdr: b.grossAmountIdr,
      platformFeeIdr: b.platformFeeIdr,
      therapistNetIdr: b.therapistNetIdr,
      commissionBps: b.commissionBps,
    };
  });

  const normalizedAvailabilities = [0, 1, 2, 3, 4, 5, 6].map((day) => {
    const found = availabilities.find((a) => a.dayOfWeek === day);
    return (
      found ?? {
        dayOfWeek: day,
        startTime: "09:00",
        endTime: "18:00",
        isActive: day !== 0,
      }
    );
  });

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div className="border-b border-border-soft pb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
            Therapist Studio Portal
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-ink">
            {profile.displayName}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">{profile.headline}</p>
        </div>

        {/* KPI Strip */}
        <div className="my-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="kokuro-card rounded-2xl p-5">
            <ShieldCheck className="h-5 w-5 text-teal" />
            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              KYC Status
            </p>
            <p className="mt-1 font-display text-2xl font-semibold text-ink">
              {profile.verificationStatus}
            </p>
          </div>
          <div className="kokuro-card rounded-2xl p-5">
            <Briefcase className="h-5 w-5 text-azure-deep" />
            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Active Services
            </p>
            <p className="mt-1 font-display text-2xl font-semibold text-ink">
              {activeServiceCount}
            </p>
          </div>
          <div className="kokuro-card rounded-2xl p-5">
            <Sparkles className="h-5 w-5 text-azure" />
            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Service Proposals
            </p>
            <p className="mt-1 font-display text-2xl font-semibold text-ink">
              {proposals.length}
            </p>
          </div>
          <div className="kokuro-card rounded-2xl p-5">
            <Wallet className="h-5 w-5 text-teal" />
            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Available Balance
            </p>
            <p className="mt-1 font-mono text-xl font-semibold text-ink">
              {formatIdr(wallet.availableBalanceIdr)}
            </p>
          </div>
        </div>

        <TherapistStudioClient
          profile={{
            id: profile.id,
            slug: profile.slug,
            displayName: profile.displayName,
            headline: profile.headline,
            bio: profile.bio,
            yearsExperience: profile.yearsExperience,
            city: profile.city,
            serviceAreas: profile.serviceAreas,
            coverageRadiusKm: profile.coverageRadiusKm,
            verificationStatus: profile.verificationStatus,
            rejectionReason: profile.rejectionReason,
            isAcceptingBookings: profile.isAcceptingBookings,
            bankName: profile.bankName ?? "",
            bankAccountNumber: profile.bankAccountNumber ?? "",
            bankAccountHolder: profile.bankAccountHolder ?? "",
          }}
          bookings={redactedBookings}
          categories={categories}
          catalogServices={services.map((s) => ({
            id: s.id,
            name: s.name,
            categoryName: s.category.name,
            durationMinutes: s.durationMinutes,
            minPriceIdr: s.minPriceIdr,
            maxPriceIdr: s.maxPriceIdr,
            suggestedPriceIdr: s.suggestedPriceIdr,
            adopted: s.therapistServices[0]
              ? {
                  id: s.therapistServices[0].id,
                  priceIdr: s.therapistServices[0].priceIdr,
                  durationMinutes: s.therapistServices[0].durationMinutes,
                  notes: s.therapistServices[0].notes ?? "",
                  isActive: s.therapistServices[0].isActive,
                }
              : null,
          }))}
          proposals={proposals.map((p) => ({
            id: p.id,
            name: p.name,
            categoryLabel:
              p.category?.name ??
              `New Category: ${p.proposedCategoryName ?? "Unassigned"}`,
            durationMinutes: p.durationMinutes,
            proposedPriceIdr: p.proposedPriceIdr,
            status: p.status,
            reviewNote: p.reviewNote,
            createdAt: p.createdAt.toISOString(),
          }))}
          documents={documents.map((d) => ({
            id: d.id,
            type: d.type,
            title: d.title,
            status: d.status,
            reviewNote: d.reviewNote,
            createdAt: d.createdAt.toISOString(),
          }))}
          availabilities={normalizedAvailabilities.map((a) => ({
            dayOfWeek: a.dayOfWeek,
            startTime: a.startTime,
            endTime: a.endTime,
            isActive: a.isActive,
          }))}
          wallet={wallet}
          payouts={payouts.map((p) => ({
            id: p.id,
            amountIdr: p.amountIdr,
            bankName: p.bankName,
            status: p.status,
            reviewNote: p.reviewNote,
            createdAt: p.createdAt.toISOString(),
          }))}
          recentLedger={recentLedger.map((l) => ({
            id: l.id,
            entryType: l.entryType,
            direction: l.direction,
            amountIdr: l.amountIdr,
            description: l.description,
            createdAt: l.createdAt.toISOString(),
          }))}
          consultationCount={consultationCount}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
