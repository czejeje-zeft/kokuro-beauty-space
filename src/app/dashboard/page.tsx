import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck, MessageSquareHeart, ShieldCheck } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { getCurrentUser, getDefaultPortalPath } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatIdr } from "@/lib/domain";

export const metadata: Metadata = {
  title: "Customer Dashboard",
};

export default async function CustomerDashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/login?next=/dashboard");
  }
  if (user.role !== "CUSTOMER") {
    redirect(getDefaultPortalPath(user.role));
  }

  const bookings = await prisma.booking.findMany({
    where: { customerId: user.id },
    include: {
      service: { select: { name: true } },
      therapist: { select: { displayName: true } },
    },
    orderBy: { scheduledStart: "desc" },
    take: 5,
  });

  const threadsCount = await prisma.consultationThread.count({
    where: { customerId: user.id },
  });

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-border-soft pb-8 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
              Customer Portal
            </p>
            <h1 className="mt-2 font-display text-4xl font-semibold text-ink">
              Hello, {user.fullName}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Manage your upcoming home-service beauty visits, arrival PINs, and
              therapist consultations.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/consultations"
              className="kokuro-btn-secondary inline-flex items-center rounded-full px-5 py-3 text-sm font-semibold"
            >
              My Consultations
            </Link>
            <Link
              href="/explore"
              className="kokuro-btn-primary inline-flex items-center rounded-full px-6 py-3 text-sm font-semibold"
            >
              Browse Beauty Services
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-3">
          <div className="kokuro-card rounded-2xl p-6">
            <CalendarCheck className="h-5 w-5 text-azure-deep" />
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Your Bookings
            </p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink">
              {bookings.length}
            </p>
          </div>
          <Link
            href="/consultations"
            className="kokuro-card block rounded-2xl p-6"
          >
            <MessageSquareHeart className="h-5 w-5 text-teal" />
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Active Consultations
            </p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink">
              {threadsCount}
            </p>
          </Link>
          <div className="kokuro-card rounded-2xl p-6">
            <ShieldCheck className="h-5 w-5 text-teal" />
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Address Privacy
            </p>
            <p className="mt-1 text-sm font-semibold text-ink">
              Masked until booking confirmed
            </p>
          </div>
        </div>

        <section className="mt-10">
          <h2 className="font-display text-2xl font-semibold text-ink">
            Recent Home Appointments
          </h2>
          {bookings.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-border-soft bg-surface p-8 text-sm text-ink-muted">
              No appointments yet. Choose a beauty specialty and verified
              therapist to schedule your first home visit.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {bookings.map((booking) => (
                <Link
                  key={booking.id}
                  href={`/bookings/${booking.id}`}
                  className="kokuro-card flex flex-col justify-between gap-3 rounded-2xl p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <span className="font-mono text-xs font-semibold text-azure-deep">
                      {booking.bookingCode}
                    </span>
                    <h3 className="mt-0.5 text-base font-semibold text-ink">
                      {booking.service.name} with {booking.therapist.displayName}
                    </h3>
                    <p className="text-xs text-ink-muted">
                      {booking.areaLabel} · Arrival PIN:{" "}
                      <span className="font-mono font-semibold text-ink">
                        {booking.arrivalPin}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="rounded-full bg-surface-soft px-3 py-1 text-xs font-semibold text-ink-secondary">
                      {booking.status}
                    </span>
                    <span className="font-mono text-sm font-semibold text-ink">
                      {formatIdr(booking.grossAmountIdr)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
