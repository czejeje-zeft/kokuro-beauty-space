import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  ClipboardCheck,
  ShieldAlert,
  TrendingUp,
  UserCheck,
  Wallet,
} from "lucide-react";
import { LedgerEntryType } from "@prisma/client";
import { AdminControlCenterClient } from "@/components/admin/AdminControlCenterClient";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { getCurrentUser, getDefaultPortalPath } from "@/lib/auth";
import {
  canApprovePayouts,
  canReviewServiceProposals,
  canVerifyTherapists,
  formatIdr,
  isAdminRole,
} from "@/lib/domain";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Admin Control Center",
};

export default async function AdminPortalPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/login?next=/admin");
  }
  if (!isAdminRole(user.role)) {
    redirect(getDefaultPortalPath(user.role));
  }

  const [
    gmvAgg,
    commissionAgg,
    proposals,
    therapists,
    categories,
    commissionRules,
    payouts,
    safetyIncidents,
    users,
    auditLogs,
  ] = await Promise.all([
    prisma.ledgerEntry.aggregate({
      where: { entryType: LedgerEntryType.BOOKING_GROSS },
      _sum: { amountIdr: true },
    }),
    prisma.ledgerEntry.aggregate({
      where: { entryType: LedgerEntryType.PLATFORM_COMMISSION },
      _sum: { amountIdr: true },
    }),
    prisma.serviceProposal.findMany({
      include: {
        category: { select: { name: true } },
        therapist: { select: { displayName: true } },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 40,
    }),
    prisma.therapistProfile.findMany({
      include: {
        documents: { select: { status: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.serviceCategory.findMany({
      include: { _count: { select: { services: true } } },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.commissionRule.findMany({
      include: { category: { select: { name: true } } },
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
      take: 20,
    }),
    prisma.payoutRequest.findMany({
      include: { therapist: { select: { displayName: true } } },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.safetyIncident.findMany({
      include: {
        booking: { select: { bookingCode: true } },
        reporter: { select: { fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.user.findMany({
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.auditLog.findMany({
      include: { actor: { select: { fullName: true } } },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
  ]);

  const gmvIdr = gmvAgg._sum.amountIdr ?? 0;
  const commissionRevenueIdr = commissionAgg._sum.amountIdr ?? 0;
  const pendingProposalCount = proposals.filter(
    (p) => p.status === "PENDING"
  ).length;
  const pendingKycCount = therapists.filter(
    (t) => t.verificationStatus === "PENDING_REVIEW"
  ).length;
  const openSafetyCount = safetyIncidents.filter(
    (s) => s.status !== "RESOLVED"
  ).length;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div className="border-b border-border-soft pb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
            {user.role.replace("_", " ")} · Governance Control Center
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-ink">
            Kokuro Startup Operations
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Signed in as {user.fullName} ({user.email}). Every governance
            action is role-checked server-side and recorded in the immutable
            audit log.
          </p>
        </div>

        {/* Executive KPI Strip */}
        <div className="my-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="kokuro-card rounded-2xl p-5">
            <TrendingUp className="h-5 w-5 text-azure-deep" />
            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Settled GMV
            </p>
            <p className="mt-1 font-mono text-lg font-semibold text-ink">
              {formatIdr(gmvIdr)}
            </p>
          </div>
          <div className="kokuro-card rounded-2xl p-5">
            <Wallet className="h-5 w-5 text-teal" />
            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Platform Commission
            </p>
            <p className="mt-1 font-mono text-lg font-semibold text-teal">
              {formatIdr(commissionRevenueIdr)}
            </p>
          </div>
          <div className="kokuro-card rounded-2xl p-5">
            <ClipboardCheck className="h-5 w-5 text-azure" />
            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Pending Proposals
            </p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink">
              {pendingProposalCount}
            </p>
          </div>
          <div className="kokuro-card rounded-2xl p-5">
            <UserCheck className="h-5 w-5 text-teal" />
            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Pending KYC
            </p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink">
              {pendingKycCount}
            </p>
          </div>
          <div className="kokuro-card rounded-2xl p-5">
            <ShieldAlert className="h-5 w-5 text-red-600" />
            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Open Safety Alerts
            </p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink">
              {openSafetyCount}
            </p>
          </div>
        </div>

        <AdminControlCenterClient
          currentAdmin={{
            id: user.id,
            role: user.role,
            canReviewProposals: canReviewServiceProposals(user.role),
            canVerifyKyc: canVerifyTherapists(user.role),
            canManagePayouts: canApprovePayouts(user.role),
            canManageGovernance: user.role === "SUPER_ADMIN",
          }}
          proposals={proposals.map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            rationale: p.rationale,
            durationMinutes: p.durationMinutes,
            proposedPriceIdr: p.proposedPriceIdr,
            categoryLabel:
              p.category?.name ??
              `New Category: ${p.proposedCategoryName ?? "Unassigned"}`,
            therapistName: p.therapist.displayName,
            status: p.status,
            reviewNote: p.reviewNote,
            createdAt: p.createdAt.toISOString(),
          }))}
          therapists={therapists.map((t) => ({
            id: t.id,
            displayName: t.displayName,
            headline: t.headline,
            city: t.city,
            serviceAreas: t.serviceAreas,
            verificationStatus: t.verificationStatus,
            documentCount: t.documents.length,
            pendingDocCount: t.documents.filter((d) => d.status === "PENDING")
              .length,
            completedBookingsCount: t.completedBookingsCount,
          }))}
          categories={categories.map((c) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            serviceCount: c._count.services,
            defaultCommissionBps: c.defaultCommissionBps,
          }))}
          commissionRules={commissionRules.map((r) => ({
            id: r.id,
            name: r.name,
            categoryName: r.category?.name ?? "Global Default",
            commissionBps: r.commissionBps,
            isActive: r.isActive,
          }))}
          payouts={payouts.map((p) => ({
            id: p.id,
            therapistName: p.therapist.displayName,
            amountIdr: p.amountIdr,
            bankName: p.bankName,
            bankAccountNumber: p.bankAccountNumber,
            bankAccountHolder: p.bankAccountHolder,
            status: p.status,
            transferReference: p.transferReference,
            createdAt: p.createdAt.toISOString(),
          }))}
          safetyIncidents={safetyIncidents.map((s) => ({
            id: s.id,
            bookingCode: s.booking.bookingCode,
            reporterName: s.reporter.fullName,
            severity: s.severity,
            category: s.category,
            description: s.description,
            status: s.status,
            resolutionNote: s.resolutionNote,
            createdAt: s.createdAt.toISOString(),
          }))}
          users={users.map((u) => ({
            id: u.id,
            fullName: u.fullName,
            email: u.email,
            role: u.role,
            isActive: u.isActive,
            createdAt: u.createdAt.toISOString(),
          }))}
          auditLogs={auditLogs.map((l) => ({
            id: l.id,
            actorName: l.actor?.fullName ?? "System",
            actorRole: l.actorRole,
            action: l.action,
            entityType: l.entityType,
            entityId: l.entityId,
            metadata: l.metadata,
            createdAt: l.createdAt.toISOString(),
          }))}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
