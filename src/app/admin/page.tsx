import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ClipboardCheck, ShieldAlert, UserCheck, Wallet } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { getCurrentUser, getDefaultPortalPath } from "@/lib/auth";
import {
  canApprovePayouts,
  canReviewServiceProposals,
  canVerifyTherapists,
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

  const [pendingProposals, pendingKyc, pendingPayouts, openSafety] =
    await Promise.all([
      prisma.serviceProposal.count({ where: { status: "PENDING" } }),
      prisma.therapistProfile.count({
        where: { verificationStatus: "PENDING_REVIEW" },
      }),
      prisma.payoutRequest.count({ where: { status: "REQUESTED" } }),
      prisma.safetyIncident.count({ where: { status: { not: "RESOLVED" } } }),
    ]);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <div className="border-b border-border-soft pb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
            {user.role.replace("_", " ")} · Governance Control Center
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-ink">
            Kokuro Platform Operations
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Signed in as {user.fullName} ({user.email}). Role-scoped permissions
            are enforced server-side across every workflow.
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="kokuro-card rounded-2xl p-6">
            <ClipboardCheck className="h-5 w-5 text-azure-deep" />
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Pending Service Proposals
            </p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink">
              {pendingProposals}
            </p>
            <p className="mt-2 text-xs text-ink-muted">
              {canReviewServiceProposals(user.role)
                ? "Your role can approve/decline"
                : "Super Admin approval required"}
            </p>
          </div>

          <div className="kokuro-card rounded-2xl p-6">
            <UserCheck className="h-5 w-5 text-teal" />
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Therapists Pending KYC
            </p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink">
              {pendingKyc}
            </p>
            <p className="mt-2 text-xs text-ink-muted">
              {canVerifyTherapists(user.role)
                ? "Your role can review KYC"
                : "Ops / Super Admin scope"}
            </p>
          </div>

          <div className="kokuro-card rounded-2xl p-6">
            <Wallet className="h-5 w-5 text-azure" />
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Payout Requests
            </p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink">
              {pendingPayouts}
            </p>
            <p className="mt-2 text-xs text-ink-muted">
              {canApprovePayouts(user.role)
                ? "Your role can approve payouts"
                : "Finance / Super Admin scope"}
            </p>
          </div>

          <div className="kokuro-card rounded-2xl p-6">
            <ShieldAlert className="h-5 w-5 text-red-600" />
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Open Safety Alerts
            </p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink">
              {openSafety}
            </p>
            <p className="mt-2 text-xs text-ink-muted">
              Active-visit SOS monitoring
            </p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
