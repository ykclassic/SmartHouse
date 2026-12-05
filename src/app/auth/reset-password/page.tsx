import Link from "next/link";
import { Suspense } from "react";
import { ResetOwnerPasswordForm } from "@/components/auth/reset-owner-password-form";

export const dynamic = "force-dynamic";

export default function ResetPasswordPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12 text-slate-100">
      <Link href="/auth/forgot-password" className="text-sm text-cyan-400">← Request password code</Link>
      <h1 className="mt-8 text-3xl font-semibold">Create owner password</h1>
      <p className="mt-2 text-sm leading-6 text-slate-400">
        Enter the one-time code sent to the provisioned owner email and choose a password.
      </p>
      <Suspense fallback={<p className="mt-8 text-sm text-slate-400">Loading password form…</p>}>
        <ResetOwnerPasswordForm />
      </Suspense>
    </main>
  );
}
