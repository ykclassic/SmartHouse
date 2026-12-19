import Link from "next/link";
import { Suspense } from "react";
import { VerifyOwnerEmailForm } from "@/components/auth/verify-owner-email-form";

export const dynamic = "force-dynamic";

export default function VerifyOwnerEmailPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12 text-slate-100">
      <Link href="/" className="text-sm text-cyan-400">← SmartHouse</Link>
      <h1 className="mt-8 text-3xl font-semibold">Verify your email</h1>
      <p className="mt-2 text-sm leading-6 text-slate-400">
        Verify the email address you used to register. Once verified, you can access your private SmartHouse.
      </p>
      <Suspense fallback={<p className="mt-8 text-sm text-slate-400">Loading verification form…</p>}>
        <VerifyOwnerEmailForm />
      </Suspense>
    </main>
  );
}
