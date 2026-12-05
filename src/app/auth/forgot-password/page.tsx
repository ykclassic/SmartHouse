import Link from "next/link";
import { Suspense } from "react";
import { RequestOwnerPasswordForm } from "@/components/auth/request-owner-password-form";

export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12 text-slate-100">
      <Link href="/auth/sign-in" className="text-sm text-cyan-400">← Owner sign-in</Link>
      <h1 className="mt-8 text-3xl font-semibold">Set up or reset password</h1>
      <p className="mt-2 text-sm leading-6 text-slate-400">
        Request a one-time code for the provisioned owner account, then create your password.
      </p>
      <Suspense fallback={<p className="mt-8 text-sm text-slate-400">Loading form…</p>}>
        <RequestOwnerPasswordForm />
      </Suspense>
    </main>
  );
}
