"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Sparkles, UserRound } from "lucide-react";

type AccountType = "CUSTOMER" | "THERAPIST";

export function RegisterForm() {
  const router = useRouter();
  const [accountType, setAccountType] = useState<AccountType>("CUSTOMER");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [headline, setHeadline] = useState("");
  const [city, setCity] = useState("Jakarta Selatan");
  const [serviceAreas, setServiceAreas] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const payload: Record<string, string> = {
        fullName,
        email,
        password,
        accountType,
      };
      if (phone.trim()) payload.phone = phone.trim();
      if (accountType === "THERAPIST") {
        if (headline.trim()) payload.headline = headline.trim();
        if (city.trim()) payload.city = city.trim();
        if (serviceAreas.trim()) payload.serviceAreas = serviceAreas.trim();
      }

      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        const firstFieldError = data.details
          ? Object.values(data.details as Record<string, string[]>)
              .flat()
              .find(Boolean)
          : null;
        setError(firstFieldError ?? data.error ?? "Unable to create account.");
        return;
      }

      router.push(data.redirectTo ?? "/dashboard");
      router.refresh();
    } catch {
      setError("Network error while creating account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="kokuro-card rounded-3xl p-8 sm:p-10">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
        Join Kokuro Beauty Space
      </p>
      <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-ink">
        Create your account
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        Book verified home-service beauty therapists, or partner with Kokuro to
        grow your independent beauty practice.
      </p>

      {/* Role Selector */}
      <div
        role="radiogroup"
        aria-label="Account type"
        className="mt-6 grid grid-cols-2 gap-3"
      >
        <button
          id="register-role-customer"
          type="button"
          onClick={() => setAccountType("CUSTOMER")}
          className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-colors ${
            accountType === "CUSTOMER"
              ? "border-azure bg-surface-soft text-ink"
              : "border-border-soft bg-canvas text-ink-muted hover:border-border-strong"
          }`}
        >
          <UserRound className="h-5 w-5 text-azure-deep" />
          <span className="mt-2 text-sm font-semibold text-ink">Customer</span>
          <span className="mt-0.5 text-xs text-ink-muted">
            Consult &amp; book home beauty visits
          </span>
        </button>

        <button
          id="register-role-therapist"
          type="button"
          onClick={() => setAccountType("THERAPIST")}
          className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-colors ${
            accountType === "THERAPIST"
              ? "border-azure bg-surface-soft text-ink"
              : "border-border-soft bg-canvas text-ink-muted hover:border-border-strong"
          }`}
        >
          <Sparkles className="h-5 w-5 text-teal" />
          <span className="mt-2 text-sm font-semibold text-ink">
            Therapist Partner
          </span>
          <span className="mt-0.5 text-xs text-ink-muted">
            Offer beauty services &amp; earn
          </span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="register-name"
            className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary"
          >
            Full Name
          </label>
          <input
            id="register-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Alya Putri"
            className="mt-1.5 w-full rounded-xl border border-border-strong bg-canvas px-4 py-3 text-sm text-ink focus:border-azure focus:bg-surface"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="register-email"
              className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary"
            >
              Email Address
            </label>
            <input
              id="register-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-xl border border-border-strong bg-canvas px-4 py-3 text-sm text-ink focus:border-azure focus:bg-surface"
            />
          </div>

          <div>
            <label
              htmlFor="register-phone"
              className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary"
            >
              WhatsApp / Phone
            </label>
            <input
              id="register-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+628123456789"
              className="mt-1.5 w-full rounded-xl border border-border-strong bg-canvas px-4 py-3 text-sm text-ink focus:border-azure focus:bg-surface"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="register-password"
            className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary"
          >
            Password
          </label>
          <input
            id="register-password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min. 8 chars with uppercase, lowercase & number"
            className="mt-1.5 w-full rounded-xl border border-border-strong bg-canvas px-4 py-3 text-sm text-ink focus:border-azure focus:bg-surface"
          />
        </div>

        {accountType === "THERAPIST" && (
          <div className="space-y-4 rounded-2xl border border-border-soft bg-surface-soft/60 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-azure-deep">
              Therapist Profile Preview (KYC verification follows in your portal)
            </p>
            <div>
              <label
                htmlFor="register-headline"
                className="block text-xs font-medium text-ink-secondary"
              >
                Specialty Headline
              </label>
              <input
                id="register-headline"
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="e.g. Certified Gel Nail Artist & Bridal MUA"
                className="mt-1 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="register-city"
                  className="block text-xs font-medium text-ink-secondary"
                >
                  Primary City
                </label>
                <input
                  id="register-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </div>
              <div>
                <label
                  htmlFor="register-areas"
                  className="block text-xs font-medium text-ink-secondary"
                >
                  Home-Visit Coverage Areas
                </label>
                <input
                  id="register-areas"
                  type="text"
                  value={serviceAreas}
                  onChange={(e) => setServiceAreas(e.target.value)}
                  placeholder="Kemang, Senopati, Menteng"
                  className="mt-1 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink"
                />
              </div>
            </div>
          </div>
        )}

        <button
          id="register-submit-btn"
          type="submit"
          disabled={submitting}
          className="kokuro-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-semibold disabled:opacity-60"
        >
          {submitting
            ? "Creating account..."
            : accountType === "THERAPIST"
              ? "Start Therapist Onboarding"
              : "Create Customer Account"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-muted">
        Already have an account?{" "}
        <Link
          href="/auth/login"
          className="font-semibold text-azure-deep hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
