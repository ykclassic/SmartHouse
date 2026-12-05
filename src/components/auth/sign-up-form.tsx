"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";
import {
  validateOwnerEmail,
  validateOwnerPassword,
} from "@/lib/auth/account-setup-validation";

export function SignUpForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const normalizedName = name.trim();
    const normalizedEmail = validateOwnerEmail(email);
    const normalizedPassword = validateOwnerPassword(password);

    if (!normalizedName || normalizedName.length > 100) {
      setError("Enter a name between 1 and 100 characters.");
      return;
    }
    if (!normalizedEmail) {
      setError("Enter a valid email address.");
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
        const result = await authClient.signUp.email({
          name: normalizedName,
          email: normalizedEmail,
          password: normalizedPassword,
        });
        if (result.error) {
          setError("Account creation could not be completed. Check the details or try signing in if the account already exists.");
          return;
        }

        // Request the configured Email OTP explicitly so the next screen has
        // a predictable numeric-code flow even when provider signup mail varies.
        const otpResult = await authClient.emailOtp.sendVerificationOtp({
          email: normalizedEmail,
          type: "email-verification",
        });
        setPassword("");
        setConfirmation("");
        router.replace(`/auth/verify-email?email=${encodeURIComponent(normalizedEmail)}${otpResult.error ? "&sendCode=1" : ""}`);
        router.refresh();
      } catch {
        setError("Account creation is temporarily unavailable. Try again later.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-5">
      <label className="block space-y-2 text-sm">
        <span className="text-slate-300">Your name</span>
        <input autoComplete="name" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none focus:border-cyan-500" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="block space-y-2 text-sm">
        <span className="text-slate-300">Email</span>
        <input autoComplete="email" type="email" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none focus:border-cyan-500" required maxLength={320} value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label className="block space-y-2 text-sm">
        <span className="text-slate-300">Password</span>
        <input autoComplete="new-password" type="password" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none focus:border-cyan-500" required minLength={12} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>
      <label className="block space-y-2 text-sm">
        <span className="text-slate-300">Confirm password</span>
        <input autoComplete="new-password" type="password" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none focus:border-cyan-500" required minLength={12} maxLength={128} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
      </label>
      <p className="text-xs leading-5 text-slate-500">Testing onboarding only. Email verification is required before your first house is created. Use 12–128 characters for your password.</p>
      {error ? <p className="text-sm text-rose-300" role="alert">{error}</p> : null}
      <button className="w-full rounded-lg bg-cyan-500 px-4 py-3 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </button>
      <p className="text-center text-sm text-slate-400">Already registered? <Link href="/auth/sign-in" className="text-cyan-400">Sign in</Link></p>
    </form>
  );
}
