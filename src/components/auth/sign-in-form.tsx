"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";

export function SignInForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const result = await authClient.signIn.email({
          email: email.trim(),
          password,
          callbackURL: "/owner",
        });
        if (result.error) {
          setError("Sign-in failed. Verify your email address and check your password.");
          return;
        }
        if (result.data?.redirect !== true) router.replace("/owner");
        router.refresh();
      } catch {
        setError("Sign-in is temporarily unavailable. Try again.");
      }
    });
  }

  return (
    <div className="mt-8 space-y-5">
      <form onSubmit={handleSubmit} className="space-y-5">
        <label className="block space-y-2 text-sm">
          <span className="text-slate-300">Email</span>
          <input autoComplete="username" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none focus:border-cyan-500" type="email" required maxLength={320} value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="block space-y-2 text-sm">
          <span className="text-slate-300">Password</span>
          <input autoComplete="current-password" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none focus:border-cyan-500" type="password" required maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        {error ? <p className="text-sm text-rose-300" role="alert">{error}</p> : null}
        <button className="w-full rounded-lg bg-cyan-500 px-4 py-3 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <div className="flex flex-wrap justify-between gap-3 text-sm">
        <Link href="/auth/forgot-password" className="text-cyan-400">Set up or reset password</Link>
        <Link href="/auth/verify-email" className="text-cyan-400">Verify email</Link>
      </div>
      <p className="text-xs leading-5 text-slate-500">
        New testing users can create an account, verify their email, and receive their own isolated house.
      </p>
      <Link href="/auth/sign-up" className="block text-sm font-semibold text-cyan-400">Create a testing account</Link>
    </div>
  );
}
