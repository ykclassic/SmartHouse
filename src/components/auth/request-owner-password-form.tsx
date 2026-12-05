"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";
import { validateOwnerEmail } from "@/lib/auth/account-setup-validation";

export function RequestOwnerPasswordForm() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [pending, startTransition] = useTransition();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const normalizedEmail = validateOwnerEmail(email);
    if (!normalizedEmail) {
      setError("Enter a valid email address.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await authClient.emailOtp.sendVerificationOtp({
          email: normalizedEmail,
          type: "forget-password",
        });
        if (result.error) {
          setError("The password setup code could not be sent. Verify the owner email first or try again later.");
          return;
        }
        setEmail(normalizedEmail);
        setSent(true);
      } catch {
        setError("The password setup service is temporarily unavailable. Try again later.");
      }
    });
  }

  if (sent) {
    return (
      <div className="mt-8 space-y-4">
        <p className="text-sm leading-6 text-slate-300" role="status">
          If this email belongs to the provisioned owner account, a password setup code has been sent. Enter it on the next screen.
        </p>
        <Link href={`/auth/reset-password?email=${encodeURIComponent(email)}`} className="block w-full rounded-lg bg-cyan-500 px-4 py-3 text-center font-semibold text-slate-950">
          Enter code and create password
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-5">
      <label className="block space-y-2 text-sm">
        <span className="text-slate-300">Owner email</span>
        <input autoComplete="email" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none focus:border-cyan-500" type="email" required maxLength={320} value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      {error ? <p className="text-sm text-rose-300" role="alert">{error}</p> : null}
      <button className="w-full rounded-lg bg-cyan-500 px-4 py-3 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={pending}>
        {pending ? "Sending code…" : "Send password setup code"}
      </button>
      <p className="text-xs leading-5 text-slate-500">For the initial owner, verify the email address first. This flow does not create accounts or grant house permissions.</p>
      <Link href="/auth/verify-email" className="block text-sm text-cyan-400">Verify owner email</Link>
    </form>
  );
}
