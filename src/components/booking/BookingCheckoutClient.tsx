"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  Calendar,
  Clock,
  CreditCard,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { HomeMapPicker } from "@/components/booking/HomeMapPicker";
import { formatIdr } from "@/lib/domain";

interface BookingCheckoutProps {
  offering: {
    id: string;
    priceIdr: number;
    durationMinutes: number;
    notes: string | null;
    service: {
      id: string;
      slug: string;
      name: string;
      categoryName: string;
    };
    therapist: {
      id: string;
      slug: string;
      displayName: string;
      headline: string;
      city: string;
      serviceAreas: string;
      baseLatitude: number;
      baseLongitude: number;
    };
  };
  travelFeeIdr: number;
  commissionBps: number;
}

const PAYMENT_METHODS = [
  { id: "QRIS", label: "QRIS Instant" },
  { id: "VIRTUAL_ACCOUNT", label: "Bank Virtual Account" },
  { id: "EWALLET", label: "E-Wallet (GoPay / OVO)" },
  { id: "CARD", label: "Credit / Debit Card" },
  { id: "SANDBOX_INSTANT", label: "Kokuro Sandbox Instant Pay" },
] as const;

const TIME_SLOTS = ["09:00", "11:00", "13:30", "15:30", "17:30"];

function getTomorrowIsoDate(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return tomorrow.toISOString().slice(0, 10);
}

export function BookingCheckoutClient({
  offering,
  travelFeeIdr,
  commissionBps,
}: BookingCheckoutProps) {
  const router = useRouter();
  const [date, setDate] = useState(getTomorrowIsoDate());
  const [timeSlot, setTimeSlot] = useState("11:00");
  const [areaLabel, setAreaLabel] = useState("Kemang, Jakarta Selatan");
  const [exactAddress, setExactAddress] = useState("");
  const [addressNotes, setAddressNotes] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [latitude, setLatitude] = useState(offering.therapist.baseLatitude);
  const [longitude, setLongitude] = useState(offering.therapist.baseLongitude);
  const [paymentMethod, setPaymentMethod] =
    useState<(typeof PAYMENT_METHODS)[number]["id"]>("QRIS");
  const [payImmediately, setPayImmediately] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const grossTotal = offering.priceIdr + travelFeeIdr;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const scheduledStart = new Date(`${date}T${timeSlot}:00.000Z`).toISOString();

      const createRes = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          therapistServiceId: offering.id,
          scheduledStart,
          areaLabel,
          exactAddress,
          addressNotes,
          latitude,
          longitude,
          customerNotes,
          paymentMethod,
        }),
      });

      const createData = await createRes.json();
      if (!createRes.ok) {
        const firstDetail = createData.details
          ? Object.values(createData.details as Record<string, string[]>)
              .flat()
              .find(Boolean)
          : null;
        setError(firstDetail ?? createData.error ?? "Unable to create booking");
        return;
      }

      const bookingId = createData.booking.id as string;

      if (payImmediately) {
        const payRes = await fetch(`/api/bookings/${bookingId}/pay`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paymentMethod }),
        });
        if (!payRes.ok) {
          const payData = await payRes.json().catch(() => ({}));
          setError(
            payData.error ??
              "Booking created, but payment settlement did not complete."
          );
          router.push(`/bookings/${bookingId}`);
          return;
        }
      }

      router.push(`/bookings/${bookingId}`);
      router.refresh();
    } catch {
      setError("Network error while submitting your booking.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-12">
      {/* Left: Schedule, Home Map Picker & Address */}
      <div className="space-y-6 lg:col-span-7">
        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {/* Step 1: Date & Slot */}
        <section className="rounded-3xl border border-border-soft bg-surface p-6 sm:p-7">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-ink">
            <Calendar className="h-5 w-5 text-azure-deep" />
            1. Choose Appointment Date &amp; Time
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            Double-booking protection verifies {offering.therapist.displayName}
            &apos;s calendar transactionally.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="booking-date"
                className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary"
              >
                Preferred Date
              </label>
              <input
                id="booking-date"
                type="date"
                required
                min={getTomorrowIsoDate()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-canvas px-4 py-2.5 text-sm text-ink"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                Time Slot (WIB / UTC)
              </span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {TIME_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setTimeSlot(slot)}
                    className={`rounded-xl px-3.5 py-2 font-mono text-xs font-semibold transition-colors ${
                      timeSlot === slot
                        ? "bg-ink text-white"
                        : "border border-border-soft bg-canvas text-ink-secondary hover:border-azure"
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Step 2: Interactive Home Map Pin & Privacy-Protected Address */}
        <section className="rounded-3xl border border-border-soft bg-surface p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold text-ink">
              2. Pin Your Home Visit Location
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-soft px-3 py-1 text-xs font-semibold text-ink">
              <Lock className="h-3.5 w-3.5 text-teal" />
              Exact address masked until paid
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Therapist coverage: {offering.therapist.city} (
            {offering.therapist.serviceAreas})
          </p>

          <div className="mt-5">
            <HomeMapPicker
              latitude={latitude}
              longitude={longitude}
              onChange={({ latitude: lat, longitude: lng, areaPreset }) => {
                setLatitude(lat);
                setLongitude(lng);
                if (areaPreset) setAreaLabel(areaPreset);
              }}
            />
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="booking-area"
                className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary"
              >
                District / Area Label (visible pre-confirmation)
              </label>
              <input
                id="booking-area"
                type="text"
                required
                value={areaLabel}
                onChange={(e) => setAreaLabel(e.target.value)}
                placeholder="e.g. Kemang, Jakarta Selatan"
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-canvas px-4 py-2.5 text-sm text-ink"
              />
            </div>

            <div>
              <label
                htmlFor="booking-exact-address"
                className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary"
              >
                Full Home Address (masked until payment confirmed)
              </label>
              <textarea
                id="booking-exact-address"
                required
                rows={2}
                value={exactAddress}
                onChange={(e) => setExactAddress(e.target.value)}
                placeholder="Street name, house/apartment number, tower & unit"
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-canvas px-4 py-2.5 text-sm text-ink"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="booking-address-notes"
                  className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary"
                >
                  Gate / Lobby Access Notes
                </label>
                <input
                  id="booking-address-notes"
                  type="text"
                  value={addressNotes}
                  onChange={(e) => setAddressNotes(e.target.value)}
                  placeholder="Optional parking or concierge note"
                  className="mt-1.5 w-full rounded-xl border border-border-strong bg-canvas px-4 py-2.5 text-sm text-ink"
                />
              </div>

              <div>
                <label
                  htmlFor="booking-customer-notes"
                  className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary"
                >
                  Beauty Preference Notes
                </label>
                <input
                  id="booking-customer-notes"
                  type="text"
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Skin sensitivity, shade preference, etc."
                  className="mt-1.5 w-full rounded-xl border border-border-strong bg-canvas px-4 py-2.5 text-sm text-ink"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Step 3: Payment Method */}
        <section className="rounded-3xl border border-border-soft bg-surface p-6 sm:p-7">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-ink">
            <CreditCard className="h-5 w-5 text-azure-deep" />
            3. Payment Method
          </h2>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {PAYMENT_METHODS.map((pm) => (
              <button
                key={pm.id}
                type="button"
                onClick={() => setPaymentMethod(pm.id)}
                className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
                  paymentMethod === pm.id
                    ? "border-azure bg-surface-soft text-ink"
                    : "border-border-soft bg-canvas text-ink-secondary hover:border-border-strong"
                }`}
              >
                {pm.label}
              </button>
            ))}
          </div>

          <label className="mt-4 flex items-center gap-2.5 text-xs text-ink-secondary">
            <input
              type="checkbox"
              checked={payImmediately}
              onChange={(e) => setPayImmediately(e.target.checked)}
              className="h-4 w-4 rounded border-border-strong"
            />
            Complete sandbox payment immediately (confirms booking &amp; posts
            commission ledger)
          </label>
        </section>
      </div>

      {/* Right: Sticky Summary */}
      <aside className="lg:col-span-5">
        <div className="sticky top-28 rounded-3xl border border-border-strong bg-surface p-6 sm:p-7">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
            Booking Summary
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold text-ink">
            {offering.service.name}
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-secondary">
            <BadgeCheck className="h-4 w-4 text-teal" />
            with <strong>{offering.therapist.displayName}</strong>
          </p>

          <div className="mt-4 flex items-center gap-4 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {offering.durationMinutes} min
            </span>
            <span>{offering.service.categoryName}</span>
          </div>

          <dl className="mt-6 space-y-3 border-y border-border-soft py-5 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-muted">Treatment Fee</dt>
              <dd className="font-mono font-medium text-ink">
                {formatIdr(offering.priceIdr)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Home-Visit Travel Fee</dt>
              <dd className="font-mono font-medium text-ink">
                {formatIdr(travelFeeIdr)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-border-soft pt-3 text-base font-semibold">
              <dt className="text-ink">Total Payable</dt>
              <dd className="font-mono text-ink">{formatIdr(grossTotal)}</dd>
            </div>
          </dl>

          <div className="mt-4 rounded-2xl bg-surface-soft p-4 text-xs leading-relaxed text-ink-secondary">
            <p className="flex items-center gap-1.5 font-semibold text-ink">
              <ShieldCheck className="h-4 w-4 text-teal" />
              Kokuro Protected Booking
            </p>
            <p className="mt-1">
              Includes a unique 4-digit arrival verification PIN, masked exact
              address until confirmed, active-visit SOS desk, and transparent{" "}
              {(commissionBps / 100).toFixed(0)}% platform service fee handled
              within the total.
            </p>
          </div>

          <button
            id="booking-confirm-submit"
            type="submit"
            disabled={submitting}
            className="kokuro-btn-primary mt-6 w-full rounded-full py-3.5 text-sm font-semibold disabled:opacity-60"
          >
            {submitting
              ? "Processing booking..."
              : payImmediately
                ? `Pay ${formatIdr(grossTotal)} & Confirm Home Visit`
                : `Reserve Slot (${formatIdr(grossTotal)} Due)`}
          </button>
        </div>
      </aside>
    </form>
  );
}
