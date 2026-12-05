"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { validateOwnerPassword } from "@/lib/auth/account-setup-validation";

export function ResetOwnerPasswordForm() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") ?? "");
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!token) {
      setError("The password setup link is missing or invalid. Request a new link.");
      return;
    }
    const normalizedPassword = validateOwnerPassword(password);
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
        const result = await authClient.resetPassword({
          newPassword: normalizedPassword,
          token,
        });
        if (result.error) {
          setError("The password setup link is invalid or expired. Request a new link.");
          return;
        }
        router.replace("/auth/sign-in?passwordUpdated=1");
        router.refresh();
      } catch {
        setError("The password could not be updated. Request a new link and try again.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-5">
      <label className="block space-y-2 text-sm">
        <span className="text-slate-300">New password</span>
        <input autoComplete="new-password" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none focus:border-cyan-500" type="password" required minLength={12} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>
      <label className="block space-y-2 text-sm">
        <span className="text-slate-300">Confirm new password</span>
        <input autoComplete="new-password" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none focus:border-cyan-500" type="password" required minLength={12} maxLength={128} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
      </label>
      <p className="text-xs leading-5 text-slate-500">Use 12–128 characters. Passwords are sent directly to Neon Auth over the same-origin auth client and are never written to application logs.</p>
      {error ? <p className="text-sm text-rose-300" role="alert">{error}</p> : null}
      <button className="w-full rounded-lg bg-cyan-500 px-4 py-3 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={pending || !token}>
        {pending ? "Saving password…" : "Set password"}
      </button>
    </form>
  );
}
