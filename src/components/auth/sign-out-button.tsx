"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    setPending(true);
    setError(null);
    try {
      await authClient.signOut();
      router.replace("/auth/sign-in");
      router.refresh();
    } catch {
      setError("Sign-out failed. Reload the page and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="text-right">
      <button className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-200 disabled:opacity-60" type="button" disabled={pending} onClick={handleSignOut}>
        {pending ? "Signing out…" : "Sign out"}
      </button>
      {error ? <p className="mt-2 text-xs text-rose-300" role="alert">{error}</p> : null}
    </div>
  );
}
