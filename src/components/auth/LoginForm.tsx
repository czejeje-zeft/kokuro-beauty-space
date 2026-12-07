"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Lock, Mail, ShieldCheck } from "lucide-react";

const DEMO_ACCOUNTS = [
  { role: "Super Admin", email: "superadmin@kokuro.id" },
  { role: "Ops Admin", email: "ops@kokuro.id" },
  { role: "Finance Admin", email: "finance@kokuro.id" },
  { role: "Therapist (Verified)", email: "ayumi.therapist@kokuro.id" },
  { role: "Customer", email: "customer@kokuro.id" },
] as const;

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Unable to sign in. Please try again.");
        return;
      }

      const safeNext =
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : data.redirectTo ?? "/dashboard";

      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="kokuro-card rounded-3xl p-8 sm:p-10">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
        <ShieldCheck className="h-4 w-4 text-teal" />
        Kokuro Account Access
      </div>
      <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-ink">
        Welcome back
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        Sign in to manage bookings, consultations, therapist studio schedules,
        or platform operations.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-7 space-y-5">
        <div>
          <label
            htmlFor="login-email"
            className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary"
          >
            Email Address
          </label>
          <div className="relative mt-2">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-border-strong bg-canvas py-3 pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted/70 focus:border-azure focus:bg-surface"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary"
          >
            Password
          </label>
          <div className="relative mt-2">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-border-strong bg-canvas py-3 pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted/70 focus:border-azure focus:bg-surface"
            />
          </div>
        </div>

        <button
          id="login-submit-btn"
          type="submit"
          disabled={submitting}
          className="kokuro-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-semibold disabled:opacity-60"
        >
          {submitting ? "Signing in..." : "Sign In"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <div className="mt-7 border-t border-border-soft pt-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Quick-Fill Seeded Demo Roles
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {DEMO_ACCOUNTS.map((demo) => (
            <button
              key={demo.email}
              type="button"
              onClick={() => {
                setEmail(demo.email);
                setPassword("KokuroDemo!2026");
                setError(null);
              }}
              className="rounded-full border border-border-soft bg-surface-soft px-3 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-azure hover:text-ink"
            >
              {demo.role}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-6 text-center text-sm text-ink-muted">
        New to Kokuro Beauty Space?{" "}
        <Link
          href="/auth/register"
          className="font-semibold text-azure-deep hover:underline"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
