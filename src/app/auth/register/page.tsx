import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { getCurrentUser, getDefaultPortalPath } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Create Account",
  description:
    "Register as a Kokuro Beauty Space customer or independent home-service beauty therapist.",
};

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect(getDefaultPortalPath(user.role));
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-xl flex-1 items-center px-4 py-14 sm:px-6">
        <div className="w-full">
          <RegisterForm />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
