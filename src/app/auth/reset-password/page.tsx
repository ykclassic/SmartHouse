import Link from "next/link";
import { Suspense } from "react";
import { ResetOwnerPasswordForm } from "@/components/auth/reset-owner-password-form";

export const dynamic = "force-dynamic";

export default function ResetPasswordPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12 text-slate-100">
      <Link href="/auth/sign-in" className="text-sm text-cyan-400">← Owner sign-in</Link>
      <h1 className="mt-8 text-3xl font-semibold">Choose owner password</h1>
      <p className="mt-2 text-sm leading-6 text-slate-400">
        Set a password using the secure, time-limited link sent to the verified owner email.
      </p>
      <Suspense fallback={<p className="mt-8 text-sm text-slate-400">Validating password link…</p>}>
        <ResetOwnerPasswordForm />
      </Suspense>
    </main>
  );
}
