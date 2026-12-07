import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  KeyRound,
  Lock,
  MapPin,
  MessageSquareHeart,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

const beautyCategories = [
  {
    name: "Nail Art & Manicure",
    description:
      "Gel extensions, custom Japanese nail art, Russian manicure, and bespoke press-on fittings at home.",
    therapistCount: "Multiple specialists",
    image: "/images/nail-hero.png",
  },
  {
    name: "Lash & Brow Studio",
    description:
      "Classic to wispy volume lash extensions, keratin lash lift, and precision brow lamination.",
    therapistCount: "Multiple specialists",
    image: "/images/lash-service.png",
  },
  {
    name: "Makeup & Bridal",
    description:
      "Soft-glam event makeup, graduation looks, editorial styling, and full bridal touch-ups on location.",
    therapistCount: "Expanding roster",
    image: "/images/press-on.png",
  },
  {
    name: "Hair, Facial & Home Spa",
    description:
      "Blowouts, hair styling, glow facials, relaxing aromatherapy massage, and waxing delivered to your door.",
    therapistCount: "Curated & growing",
    image: "/images/testimonial-bg.png",
  },
];

const workflowSteps = [
  {
    step: "01",
    title: "Choose Service & Your Therapist",
    description:
      "Multiple therapists can offer the same treatment. Compare portfolios, ratings, service coverage, and pricing before picking who visits you.",
    icon: Users,
  },
  {
    step: "02",
    title: "Consult Before You Commit",
    description:
      "Message your selected therapist directly inside Kokuro to align on nail references, skin sensitivities, or event timelines.",
    icon: MessageSquareHeart,
  },
  {
    step: "03",
    title: "Pin Your Location & Book",
    description:
      "Select an available time slot, drop your home pin on the map, and pay securely through Kokuro with transparent pricing.",
    icon: MapPin,
  },
  {
    step: "04",
    title: "Verified Home Arrival",
    description:
      "Track en-route status, verify your therapist at the door using a 4-digit arrival PIN, and enjoy salon-grade care in your own space.",
    icon: CalendarCheck,
  },
];

const safetyPillars = [
  {
    title: "KYC & Skill Verification",
    description:
      "Every therapist passes identity verification, certificate checks, and portfolio review before accepting home bookings.",
    icon: UserCheck,
  },
  {
    title: "Address Privacy by Design",
    description:
      "Your exact home address and contact details remain masked until your booking is confirmed and paid.",
    icon: Lock,
  },
  {
    title: "4-Digit Arrival PIN",
    description:
      "Each visit generates a unique arrival confirmation PIN so customers and therapists verify handoff safely.",
    icon: KeyRound,
  },
  {
    title: "Active-Visit Safety SOS",
    description:
      "One-tap emergency incident alerts notify Kokuro Operations & Super Admins immediately during an active home appointment.",
    icon: ShieldAlert,
  },
];

const platformRoles = [
  {
    role: "Customer",
    summary:
      "Discover services across every beauty specialty, select preferred therapists, consult, book with home map pins, pay, and review.",
  },
  {
    role: "Therapist",
    summary:
      "Build a verified mobile beauty practice, manage availability & coverage zones, adopt services, propose new specialties, and withdraw net earnings.",
  },
  {
    role: "Super Admin & Ops/Finance",
    summary:
      "Approve or decline new service proposals from therapists, verify KYC applications, govern platform commission rates, manage payouts, and audit every action.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-border-soft bg-surface">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-azure-deep">
                On-Demand Home Beauty Marketplace
              </p>
              <h1 className="mt-4 font-display text-5xl font-medium leading-[1.06] tracking-tight text-ink sm:text-6xl">
                Every beauty ritual, brought gracefully to your door.
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
                Kokuro Beauty Space is not a physical studio — we are an
                all-in-one beauty platform connecting you directly with verified
                independent therapists who come to your home or location. Pick
                your therapist, consult in-app, book, and pay with confidence.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-4">
                <Link
                  id="hero-cta-browse"
                  href="/#specialties"
                  className="kokuro-btn-primary inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold"
                >
                  Browse Beauty Specialties
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  id="hero-cta-therapist"
                  href="/#roles"
                  className="kokuro-btn-secondary inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold"
                >
                  Join as a Therapist
                </Link>
              </div>

              <dl className="mt-12 grid grid-cols-3 gap-6 border-t border-border-soft pt-8">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                    Studio Model
                  </dt>
                  <dd className="mt-1 font-display text-2xl font-semibold text-ink">
                    100% Mobile
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                    Therapist Choice
                  </dt>
                  <dd className="mt-1 font-display text-2xl font-semibold text-ink">
                    Multi-Artist
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                    Safety Standard
                  </dt>
                  <dd className="mt-1 font-display text-2xl font-semibold text-ink">
                    KYC + PIN
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-6">
              <div className="grid grid-cols-12 gap-4">
                <div className="relative col-span-7 h-80 overflow-hidden rounded-3xl border border-border-soft bg-surface-soft shadow-sm sm:h-96">
                  <Image
                    src="/images/nail-hero.png"
                    alt="Home-service manicure and bespoke nail art by a Kokuro therapist"
                    fill
                    priority
                    className="object-cover"
                  />
                </div>
                <div className="col-span-5 flex flex-col gap-4">
                  <div className="relative h-44 overflow-hidden rounded-3xl border border-border-soft bg-surface-soft shadow-sm sm:h-48">
                    <Image
                      src="/images/lash-service.png"
                      alt="Lash and brow styling performed at the customer's home"
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between rounded-3xl border border-border-soft bg-surface-soft p-5">
                    <Sparkles className="h-5 w-5 text-teal" />
                    <div>
                      <p className="font-display text-xl font-semibold text-ink">
                        Your Therapist, Your Space
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                        Compare vetted beauty professionals offering the same
                        service before booking.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Beauty Categories */}
        <section id="specialties" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
                Beyond Nails &amp; Lashes
              </p>
              <h2 className="mt-2 font-display text-4xl font-medium tracking-tight text-ink">
                One platform for every beauty specialty
              </h2>
            </div>
            <p className="max-w-md text-sm text-ink-muted">
              Therapists can adopt existing catalog services or propose new
              beauty treatments for Super Admin curation as Kokuro expands.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {beautyCategories.map((category) => (
              <article
                key={category.name}
                className="kokuro-card flex flex-col overflow-hidden rounded-2xl"
              >
                <div className="relative h-48 w-full overflow-hidden bg-surface-soft">
                  <Image
                    src={category.image}
                    alt={category.name}
                    fill
                    className="object-cover transition-transform duration-500 hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <span className="text-xs font-medium text-teal">
                    {category.therapistCount}
                  </span>
                  <h3 className="mt-1 font-display text-2xl font-semibold text-ink">
                    {category.name}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted">
                    {category.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="border-y border-border-soft bg-surface py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
                Frictionless Customer Journey
              </p>
              <h2 className="mt-2 font-display text-4xl font-medium tracking-tight text-ink">
                Consult, choose your therapist, and book in minutes
              </h2>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {workflowSteps.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-border-soft bg-canvas p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-azure-deep">
                        STEP {item.step}
                      </span>
                      <Icon className="h-5 w-5 text-teal" />
                    </div>
                    <h3 className="mt-5 font-display text-2xl font-semibold text-ink">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Home-Visit Safety */}
        <section id="safety" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid items-start gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
                Trust &amp; Home-Visit Safety
              </p>
              <h2 className="mt-2 font-display text-4xl font-medium tracking-tight text-ink">
                Designed for peace of mind at every appointment
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-ink-secondary">
                Inviting a therapist into your home — and traveling to a
                customer&apos;s location — requires mutual safety. Kokuro embeds
                verification, privacy controls, and live support directly into
                the booking workflow.
              </p>
              <div className="mt-6 inline-flex items-center gap-2 rounded-xl border border-border-soft bg-surface px-4 py-3 text-xs font-medium text-ink-secondary">
                <Wallet className="h-4 w-4 text-azure" />
                Protected payments &amp; automated commission ledger on every
                completed booking
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
              {safetyPillars.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="kokuro-card rounded-2xl p-6"
                  >
                    <Icon className="h-5 w-5 text-azure-deep" />
                    <h3 className="mt-4 font-display text-2xl font-semibold text-ink">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                      {pillar.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Platform Ecosystem Roles */}
        <section
          id="roles"
          className="border-t border-border-soft bg-surface-soft py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
                Structured Multi-Role Platform
              </p>
              <h2 className="mt-2 font-display text-4xl font-medium tracking-tight text-ink">
                Built for customers, therapists, and startup operations
              </h2>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {platformRoles.map((item) => (
                <div
                  key={item.role}
                  className="rounded-2xl border border-border-soft bg-surface p-7"
                >
                  <h3 className="font-display text-2xl font-semibold text-ink">
                    {item.role}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                    {item.summary}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
