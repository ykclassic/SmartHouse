"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";
import {
  validateOwnerEmail,
  validateVerificationCode,
} from "@/lib/auth/account-setup-validation";

type Step = "email" | "code" | "verified";

export function VerifyOwnerEmailForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") ?? "";
  const [step, setStep] = useState<Step>(initialEmail ? "code" : "email");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function sendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    const normalizedEmail = validateOwnerEmail(email);
    if (!normalizedEmail) {
      setError("Enter a valid email address.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await authClient.emailOtp.sendVerificationOtp({
          email: normalizedEmail,
          type: "email-verification",
        });
        if (result.error) {
          setError("We could not send a verification code. Check the address or try again later.");
          return;
        }
        setEmail(normalizedEmail);
        setStep("code");
        setMessage("A verification code has been requested. If you have just registered, use the latest code sent to your email.");
      } catch {
        setError("Verification is temporarily unavailable. Try again later.");
      }
    });
  }

  function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    const normalizedEmail = validateOwnerEmail(email);
    const normalizedCode = validateVerificationCode(code);
    if (!normalizedEmail || !normalizedCode) {
      setError("Enter a valid email address and the numeric code from your email.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await authClient.emailOtp.verifyEmail({
          email: normalizedEmail,
          otp: normalizedCode,
        });
        if (result.error) {
          setError("The verification code is invalid or expired. Request a new code and try again.");
          return;
        }
        setStep("verified");
        setMessage("Email verified. Creating your first house…");
        // Neon Auth is configured to create a session after successful OTP
        // verification. The protected owner route provisions the house.
        router.replace("/owner");
        router.refresh();
      } catch {
        setError("Email verification failed. Request a new code and try again.");
      }
    });
  }

  return (
    <div className="mt-8 space-y-5">
      {step === "email" ? (
        <form onSubmit={sendCode} className="space-y-5">
          <label className="block space-y-2 text-sm">
            <span className="text-slate-300">Account email</span>
            <input autoComplete="email" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none focus:border-cyan-500" type="email" required maxLength={320} value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <button className="w-full rounded-lg bg-cyan-500 px-4 py-3 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={pending}>
            {pending ? "Sending code…" : "Send verification code"}
          </button>
        </form>
      ) : null}

      {step === "code" ? (
        <form onSubmit={verifyCode} className="space-y-5">
          <p className="text-sm text-slate-400">Enter the numeric code sent to {email} when you registered. Use resend if the code has expired.</p>
          <label className="block space-y-2 text-sm">
            <span className="text-slate-300">Verification code</span>
            <input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]*" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 tracking-[.25em] text-slate-100 outline-none focus:border-cyan-500" type="text" required minLength={4} maxLength={12} value={code} onChange={(event) => setCode(event.target.value)} />
          </label>
          <button className="w-full rounded-lg bg-cyan-500 px-4 py-3 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={pending}>
            {pending ? "Verifying…" : "Verify email"}
          </button>
          <button
            className="w-full text-sm text-cyan-400 disabled:opacity-60"
            type="button"
            disabled={pending}
            onClick={() => {
              setError(null);
              setMessage(null);
              startTransition(async () => {
                try {
                  const result = await authClient.emailOtp.sendVerificationOtp({
                    email,
                    type: "email-verification",
                  });
                  if (result.error) {
                    setError("A new code could not be sent. Try again later.");
                    return;
                  }
                  setCode("");
                  setMessage("A new verification code has been sent.");
                } catch {
                  setError("A new verification code could not be sent. Try again later.");
                }
              });
            }}
          >
            Resend verification code
          </button>
        </form>
      ) : null}

      {step === "verified" ? (
        <div className="space-y-4">
          <p className="text-sm text-emerald-300" role="status">Email verification completed.</p>
          <Link href="/owner" className="block w-full rounded-lg bg-cyan-500 px-4 py-3 text-center font-semibold text-slate-950">
            Continue to your house
          </Link>
        </div>
      ) : null}
      {message ? <p className="text-sm text-slate-300" role="status">{message}</p> : null}
      {error ? <p className="text-sm text-rose-300" role="alert">{error}</p> : null}
      <p className="text-xs leading-5 text-slate-500">Email verification is required before SmartHouse creates a house or grants an owner membership.</p>
    </div>
  );
}
