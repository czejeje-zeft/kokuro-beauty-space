import Image from "next/image";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

const navItems = [
  { href: "/#specialties", label: "Beauty Categories" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/#safety", label: "Home-Visit Safety" },
  { href: "/#roles", label: "For Therapists" },
];

export function SiteHeader() {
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

        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-1.5 rounded-full bg-teal-soft px-3 py-1.5 text-xs font-medium text-ink lg:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5 text-teal" />
            100% Home-Service Platform
          </span>
          <Link
            id="nav-cta-explore"
            href="/#specialties"
            className="kokuro-btn-primary rounded-full px-5 py-2.5 text-sm font-medium"
          >
            Explore Services
          </Link>
        </div>
      </div>
    </header>
  );
}
