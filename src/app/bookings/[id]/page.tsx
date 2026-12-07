import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  KeyRound,
  Lock,
  MapPin,
  MessageSquareHeart,
  ShieldAlert,
} from "lucide-react";
import { BookingActionsClient } from "@/components/booking/BookingActionsClient";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import {
  assertBookingAccess,
  AuthorizationError,
  getCurrentUser,
  redactBookingAddressForViewer,
} from "@/lib/auth";
import { formatIdr } from "@/lib/domain";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Home Appointment Details",
};

interface BookingDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function BookingDetailPage({
  params,
}: BookingDetailPageProps) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/auth/login?next=/bookings/${id}`);
  }

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      service: {
        select: {
          id: true,
          slug: true,
          name: true,
          durationMinutes: true,
          category: { select: { name: true } },
        },
      },
      therapist: {
        select: {
          id: true,
          slug: true,
          displayName: true,
          headline: true,
          city: true,
        },
      },
      customer: { select: { id: true, fullName: true } },
      payment: true,
      statusEvents: { orderBy: { createdAt: "asc" } },
      review: true,
      safetyIncidents: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!booking) {
    notFound();
  }

  try {
    assertBookingAccess(user, booking);
  } catch (err) {
    if (err instanceof AuthorizationError) {
      redirect("/dashboard");
    }
    throw err;
  }

  const view = redactBookingAddressForViewer(booking, user);
  const isCustomerOwner = user.id === booking.customerId;
  const canPay =
    (isCustomerOwner || user.role === "SUPER_ADMIN") &&
    booking.status === "PENDING_PAYMENT";
  const canReview =
    isCustomerOwner && booking.status === "COMPLETED" && !booking.review;
  const canTriggerSos = [
    "CONFIRMED",
    "THERAPIST_EN_ROUTE",
    "ARRIVED",
    "IN_PROGRESS",
  ].includes(booking.status);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <Link
          href={user.role === "THERAPIST" ? "/therapist" : "/dashboard"}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Portal
        </Link>

        <div className="mt-5 flex flex-col justify-between gap-4 border-b border-border-soft pb-6 sm:flex-row sm:items-end">
          <div>
            <span className="font-mono text-xs font-semibold text-azure-deep">
              {booking.bookingCode}
            </span>
            <h1 className="mt-1 font-display text-4xl font-semibold text-ink">
              {booking.service.name}
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Therapist:{" "}
              <Link
                href={`/therapists/${booking.therapist.slug}`}
                className="font-semibold text-azure-deep hover:underline"
              >
                {booking.therapist.displayName}
              </Link>{" "}
              · Customer: <strong>{booking.customer.fullName}</strong>
            </p>
          </div>
          <span className="inline-flex rounded-full bg-surface-soft px-4 py-1.5 font-mono text-xs font-semibold text-ink">
            {booking.status}
          </span>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            {/* Schedule & Home Location */}
            <section className="rounded-3xl border border-border-soft bg-surface p-6">
              <h2 className="font-display text-2xl font-semibold text-ink">
                Visit Schedule &amp; Location
              </h2>
              <div className="mt-4 space-y-3 text-sm text-ink-secondary">
                <p className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-azure-deep" />
                  <span>
                    {booking.scheduledStart.toUTCString().slice(0, 22)} (
                    {booking.service.durationMinutes} min)
                  </span>
                </p>
                <p className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
                  <span>
                    <strong className="text-ink">{view.areaLabel}</strong>
                    <br />
                    {view.exactAddress}
                    {view.addressNotes ? ` — ${view.addressNotes}` : ""}
                  </span>
                </p>
                {view.isAddressMasked && (
                  <p className="inline-flex items-center gap-1.5 rounded-xl bg-surface-soft px-3 py-2 text-xs text-ink-secondary">
                    <Lock className="h-3.5 w-3.5 text-teal" />
                    Privacy protection active: exact address hidden outside
                    confirmed visit window.
                  </p>
                )}
              </div>

              <div className="mt-5 flex flex-wrap gap-3 border-t border-border-soft pt-4">
                <Link
                  href={`/consultations?therapistId=${booking.therapist.id}&serviceId=${booking.service.id}`}
                  className="kokuro-btn-secondary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                >
                  <MessageSquareHeart className="h-3.5 w-3.5 text-teal" />
                  Open Consultation Chat
                </Link>
              </div>
            </section>

            {/* Actions (Pay / Review / Safety SOS) */}
            <BookingActionsClient
              bookingId={booking.id}
              status={booking.status}
              canPay={canPay}
              canReview={canReview}
              canTriggerSos={canTriggerSos}
            />

            {/* Status Timeline */}
            <section className="rounded-3xl border border-border-soft bg-surface p-6">
              <h2 className="font-display text-2xl font-semibold text-ink">
                Visit Lifecycle Timeline
              </h2>
              <ol className="mt-4 space-y-3">
                {booking.statusEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-border-soft bg-canvas px-4 py-3 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold text-ink">
                        {ev.toStatus}
                      </span>
                      {ev.note && (
                        <p className="mt-0.5 text-ink-muted">{ev.note}</p>
                      )}
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-ink-muted">
                      {ev.createdAt.toISOString().slice(0, 16).replace("T", " ")}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <aside className="space-y-6 lg:col-span-5">
            {/* Arrival Safety PIN (shown to customer/admins only) */}
            {(isCustomerOwner || user.role !== "THERAPIST") && (
              <div className="rounded-3xl border border-border-strong bg-surface-soft p-6">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-azure-deep">
                  <KeyRound className="h-4 w-4 text-teal" />
                  Arrival Verification PIN
                </p>
                <p className="mt-2 font-mono text-4xl font-bold tracking-[0.25em] text-ink">
                  {booking.arrivalPin}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                  Share this 4-digit PIN with your therapist only when they
                  arrive at your door to verify handoff.
                </p>
              </div>
            )}

            {/* Payment & Commission Breakdown */}
            <div className="rounded-3xl border border-border-soft bg-surface p-6">
              <h2 className="font-display text-2xl font-semibold text-ink">
                Payment Receipt
              </h2>
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-ink-muted">Treatment</dt>
                  <dd className="font-mono text-ink">
                    {formatIdr(booking.servicePriceIdr)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-muted">Home Travel Fee</dt>
                  <dd className="font-mono text-ink">
                    {formatIdr(booking.travelFeeIdr)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-border-soft pt-2.5 font-semibold">
                  <dt className="text-ink">Total Paid</dt>
                  <dd className="font-mono text-ink">
                    {formatIdr(booking.grossAmountIdr)}
                  </dd>
                </div>
                {user.role !== "CUSTOMER" && (
                  <>
                    <div className="flex justify-between text-xs text-ink-muted">
                      <dt>
                        Platform Commission (
                        {(booking.commissionBps / 100).toFixed(1)}%)
                      </dt>
                      <dd className="font-mono">
                        -{formatIdr(booking.platformFeeIdr)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-xs font-semibold text-teal">
                      <dt>Therapist Net Earning</dt>
                      <dd className="font-mono">
                        {formatIdr(booking.therapistNetIdr)}
                      </dd>
                    </div>
                  </>
                )}
              </dl>
              {booking.payment && (
                <p className="mt-4 rounded-xl bg-canvas px-3 py-2 font-mono text-xs text-ink-secondary">
                  Status: {booking.payment.status} · {booking.payment.method}
                </p>
              )}
            </div>

            {booking.safetyIncidents.length > 0 && (
              <div className="rounded-3xl border border-red-200 bg-surface p-6">
                <h2 className="flex items-center gap-1.5 font-display text-xl font-semibold text-red-800">
                  <ShieldAlert className="h-4 w-4" />
                  Safety Alerts ({booking.safetyIncidents.length})
                </h2>
                <div className="mt-3 space-y-2">
                  {booking.safetyIncidents.map((inc) => (
                    <div
                      key={inc.id}
                      className="rounded-xl bg-red-50 p-3 text-xs text-red-900"
                    >
                      <p className="font-semibold">
                        [{inc.severity}] {inc.category} · {inc.status}
                      </p>
                      <p className="mt-1">{inc.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
