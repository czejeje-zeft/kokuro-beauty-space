"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, ShieldAlert, Star } from "lucide-react";

interface BookingActionsClientProps {
  bookingId: string;
  status: string;
  canPay: boolean;
  canReview: boolean;
  canTriggerSos: boolean;
}

export function BookingActionsClient({
  bookingId,
  status,
  canPay,
  canReview,
  canTriggerSos,
}: BookingActionsClientProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // SOS state
  const [sosOpen, setSosOpen] = useState(false);
  const [sosCategory, setSosCategory] = useState("UNSAFE_SITUATION");
  const [sosSeverity, setSosSeverity] = useState<"HIGH" | "CRITICAL">("HIGH");
  const [sosDescription, setSosDescription] = useState("");

  // Review state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  async function handlePayNow() {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethod: "QRIS" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Payment settlement failed");
        return;
      }
      setFeedback("Payment settled! Your home booking is now confirmed.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleSosSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/safety-sos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          severity: sosSeverity,
          category: sosCategory,
          description: sosDescription,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to submit safety alert");
        return;
      }
      setFeedback(
        "Safety SOS received. Kokuro Operations & Super Admins have been alerted."
      );
      setSosDescription("");
      setSosOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to submit review");
        return;
      }
      setFeedback("Thank you! Your verified review has been published.");
      setComment("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {feedback && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {canPay && status === "PENDING_PAYMENT" && (
        <div className="rounded-2xl border border-border-strong bg-surface p-5">
          <p className="text-sm font-semibold text-ink">
            Complete payment to confirm your home visit
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Your exact home address remains hidden from the therapist until
            payment settles.
          </p>
          <button
            id="booking-pay-now-btn"
            type="button"
            disabled={busy}
            onClick={handlePayNow}
            className="kokuro-btn-primary mt-4 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            <CreditCard className="h-4 w-4" />
            {busy ? "Settling payment..." : "Pay Now (Sandbox Instant)"}
          </button>
        </div>
      )}

      {canReview && (
        <form
          onSubmit={handleReviewSubmit}
          className="rounded-2xl border border-border-soft bg-surface p-6"
        >
          <h3 className="font-display text-2xl font-semibold text-ink">
            Rate Your Home Beauty Experience
          </h3>
          <div className="mt-3 flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold ${
                  rating >= star
                    ? "bg-amber-100 text-amber-800"
                    : "border border-border-soft bg-canvas text-ink-muted"
                }`}
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    rating >= star ? "fill-amber-400 text-amber-400" : ""
                  }`}
                />
                {star}
              </button>
            ))}
          </div>
          <textarea
            required
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share hygiene, punctuality, and artistry feedback..."
            className="mt-3 w-full rounded-xl border border-border-strong bg-canvas px-4 py-2.5 text-sm text-ink"
          />
          <button
            type="submit"
            disabled={busy}
            className="kokuro-btn-primary mt-3 rounded-full px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
          >
            {busy ? "Publishing..." : "Publish Verified Review"}
          </button>
        </form>
      )}

      {canTriggerSos && (
        <div className="rounded-2xl border border-red-200 bg-red-50/60 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-sm font-semibold text-red-800">
                <ShieldAlert className="h-4 w-4" />
                Home-Visit Safety SOS Desk
              </p>
              <p className="mt-0.5 text-xs text-red-700/80">
                Need immediate operations support or safety assistance during
                this appointment?
              </p>
            </div>
            <button
              id="booking-sos-toggle"
              type="button"
              onClick={() => setSosOpen((prev) => !prev)}
              className="rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-700"
            >
              {sosOpen ? "Close SOS Form" : "Report Safety Issue / SOS"}
            </button>
          </div>

          {sosOpen && (
            <form onSubmit={handleSosSubmit} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={sosSeverity}
                  onChange={(e) =>
                    setSosSeverity(e.target.value as "HIGH" | "CRITICAL")
                  }
                  className="rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-ink"
                >
                  <option value="HIGH">High Priority</option>
                  <option value="CRITICAL">Critical Emergency</option>
                </select>
                <select
                  value={sosCategory}
                  onChange={(e) => setSosCategory(e.target.value)}
                  className="rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-ink"
                >
                  <option value="UNSAFE_SITUATION">Unsafe Situation</option>
                  <option value="IDENTITY_MISMATCH">
                    Therapist / PIN Mismatch
                  </option>
                  <option value="MEDICAL_OR_ALLERGY">
                    Allergic / Hygiene Incident
                  </option>
                  <option value="BUILDING_ACCESS_ASSISTANCE">
                    Building / Access Support
                  </option>
                </select>
              </div>
              <textarea
                required
                rows={3}
                value={sosDescription}
                onChange={(e) => setSosDescription(e.target.value)}
                placeholder="Describe what happened so Kokuro Operations can respond immediately..."
                className="w-full rounded-xl border border-red-200 bg-white px-3.5 py-2.5 text-sm text-ink"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-full bg-red-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {busy ? "Sending SOS..." : "Send Immediate Safety Alert"}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
