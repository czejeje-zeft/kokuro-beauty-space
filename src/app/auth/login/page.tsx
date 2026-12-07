import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { getCurrentUser, getDefaultPortalPath } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in to your Kokuro Beauty Space customer, therapist, or operations account.",
};

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect(getDefaultPortalPath(user.role));
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-16 sm:px-6">
        <div className="w-full">
          <Suspense
            fallback={
              <div className="kokuro-card rounded-3xl p-10 text-sm text-ink-muted">
                Loading sign-in form...
              </div>
            }
          >
            <LoginForm />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
