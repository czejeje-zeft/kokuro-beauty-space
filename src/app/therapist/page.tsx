import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Briefcase, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { getCurrentUser, getDefaultPortalPath } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTherapistWalletSummary } from "@/lib/ledger";
import { formatIdr } from "@/lib/domain";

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

  const profile = await prisma.therapistProfile.findUniqueOrThrow({
    where: { id: user.therapistProfileId },
    include: {
      _count: {
        select: {
          therapistServices: true,
          serviceProposals: true,
          bookings: true,
        },
      },
    },
  });

  const wallet = await prisma.$transaction((tx) =>
    getTherapistWalletSummary(tx, profile.id)
  );

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <div className="border-b border-border-soft pb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
            Therapist Studio Portal
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-ink">
            {profile.displayName}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">{profile.headline}</p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="kokuro-card rounded-2xl p-6">
            <ShieldCheck className="h-5 w-5 text-teal" />
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              KYC Status
            </p>
            <p className="mt-1 font-display text-2xl font-semibold text-ink">
              {profile.verificationStatus}
            </p>
          </div>
          <div className="kokuro-card rounded-2xl p-6">
            <Briefcase className="h-5 w-5 text-azure-deep" />
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Active Services
            </p>
            <p className="mt-1 font-display text-2xl font-semibold text-ink">
              {profile._count.therapistServices}
            </p>
          </div>
          <div className="kokuro-card rounded-2xl p-6">
            <Sparkles className="h-5 w-5 text-azure" />
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Service Proposals
            </p>
            <p className="mt-1 font-display text-2xl font-semibold text-ink">
              {profile._count.serviceProposals}
            </p>
          </div>
          <div className="kokuro-card rounded-2xl p-6">
            <Wallet className="h-5 w-5 text-teal" />
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Available Balance
            </p>
            <p className="mt-1 font-mono text-xl font-semibold text-ink">
              {formatIdr(wallet.availableBalanceIdr)}
            </p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
