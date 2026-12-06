"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";
import {
  validateOwnerEmail,
  validateOwnerPassword,
  validateVerificationCode,
} from "@/lib/auth/account-setup-validation";

export function ResetOwnerPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const normalizedEmail = validateOwnerEmail(email);
    const normalizedOtp = validateVerificationCode(otp);
    const normalizedPassword = validateOwnerPassword(password);

    if (!normalizedEmail) {
      setError("Enter the owner email address.");
      return;
    }
    if (!normalizedOtp) {
      setError("Enter the numeric password setup code sent to your email.");
      return;
    }
    if (!normalizedPassword) {
      setError("Use a password between 12 and 128 characters.");
      return;
    }
    if (password !== confirmation) {
      setError("The password confirmation does not match.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await authClient.emailOtp.resetPassword({
          email: normalizedEmail,
          otp: normalizedOtp,
          password: normalizedPassword,
        });
        if (result.error) {
          setError("The code is invalid or expired, or the password could not be set. Request a new code and try again.");
          return;
        }
        router.replace("/auth/sign-in?passwordUpdated=1");
        router.refresh();
      } catch {
        setError("The password could not be set. Request a new code and try again.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-5">
      <label className="block space-y-2 text-sm">
        <span className="text-slate-300">Owner email</span>
        <input autoComplete="email" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none focus:border-cyan-500" type="email" required maxLength={320} value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label className="block space-y-2 text-sm">
        <span className="text-slate-300">Password setup code</span>
        <input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]*" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 tracking-[.25em] text-slate-100 outline-none focus:border-cyan-500" type="text" required minLength={4} maxLength={12} value={otp} onChange={(event) => setOtp(event.target.value)} />
      </label>
      <label className="block space-y-2 text-sm">
        <span className="text-slate-300">Create password</span>
        <input autoComplete="new-password" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none focus:border-cyan-500" type="password" required minLength={12} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>
      <label className="block space-y-2 text-sm">
        <span className="text-slate-300">Confirm password</span>
        <input autoComplete="new-password" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none focus:border-cyan-500" type="password" required minLength={12} maxLength={128} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
      </label>
      <p className="text-xs leading-5 text-slate-500">Use 12–128 characters. The code and password are submitted directly to Neon Auth and are not stored by SmartHouse.</p>
      {error ? <p className="text-sm text-rose-300" role="alert">{error}</p> : null}
      <button className="w-full rounded-lg bg-cyan-500 px-4 py-3 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={pending}>
        {pending ? "Creating password…" : "Create password"}
      </button>
      <Link href="/auth/forgot-password" className="block text-sm text-cyan-400">Request a new code</Link>
    </form>
  );
}
