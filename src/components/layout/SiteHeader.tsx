import Image from "next/image";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { getCurrentUser, getDefaultPortalPath } from "@/lib/auth";

const navItems = [
  { href: "/explore", label: "Explore Services" },
  { href: "/therapists", label: "Verified Therapists" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/#safety", label: "Home-Visit Safety" },
];

function getPortalLabel(role: string): string {
  switch (role) {
    case "SUPER_ADMIN":
      return "Super Admin";
    case "OPS_ADMIN":
      return "Ops Console";
    case "FINANCE_ADMIN":
      return "Finance Console";
    case "THERAPIST":
      return "Therapist Studio";
    default:
      return "My Dashboard";
  }
}

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-40 border-b border-border-soft bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          id="nav-brand-logo"
          href="/"
          className="flex items-center gap-3 group"
        >
          <Image
            src="/images/logo.png"
            alt="Kokuro Beauty Space"
            width={44}
            height={44}
            className="h-11 w-11 rounded-full border border-border-soft object-cover"
          />
          <div className="leading-tight">
            <span className="block font-display text-2xl font-semibold tracking-tight text-ink">
              Kokuro
            </span>
            <span className="block text-[11px] font-medium uppercase tracking-[0.2em] text-ink-muted">
              Beauty Space
            </span>
          </div>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-8 md:flex"
        >
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-ink-secondary transition-colors hover:text-ink"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {user ? (
            <>
              <span className="hidden items-center gap-1.5 rounded-full bg-teal-soft px-3 py-1.5 text-xs font-medium text-ink lg:inline-flex">
                <ShieldCheck className="h-3.5 w-3.5 text-teal" />
                {user.fullName}
              </span>
              <Link
                id="nav-portal-link"
                href={getDefaultPortalPath(user.role)}
                className="kokuro-btn-primary rounded-full px-4 py-2 text-xs font-semibold sm:px-5 sm:py-2.5 sm:text-sm"
              >
                {getPortalLabel(user.role)}
              </Link>
              <LogoutButton />
            </>
          ) : (
            <>
              <Link
                id="nav-signin-link"
                href="/auth/login"
                className="rounded-full px-4 py-2 text-sm font-semibold text-ink-secondary transition-colors hover:bg-surface-soft hover:text-ink"
              >
                Sign In
              </Link>
              <Link
                id="nav-signup-link"
                href="/auth/register"
                className="kokuro-btn-primary rounded-full px-5 py-2.5 text-sm font-semibold"
              >
                Get Started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
