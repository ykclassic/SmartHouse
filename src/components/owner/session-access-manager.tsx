"use client";

import { useState } from "react";

type IssuedCredential = {
  id: string;
  memberId: string;
  role: "controller" | "display";
  expiresAt: string;
  token: string;
};

export function SessionAccessManager({ sessionId }: { sessionId: string }) {
  const [role, setRole] = useState<"controller" | "display">("controller");
  const [expiresInHours, setExpiresInHours] = useState(168);
  const [issued, setIssued] = useState<IssuedCredential | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);

  async function issue() {
    setPending(true);
    setError("");
    setIssued(null);
    setCopied(false);
    try {
      const response = await fetch(`/api/owner/sessions/${sessionId}/credentials`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, expiresInHours }),
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? "Credential issuance failed.");
      setIssued(body);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Credential issuance failed.");
    } finally {
      setPending(false);
    }
  }

  async function revokeIssued() {
    if (!issued) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/owner/sessions/${sessionId}/credentials/${issued.id}`, { method: "DELETE" });
      const body = await response.json();
      if (!response.ok || !body.revoked) throw new Error(body?.error?.message ?? "Credential revocation failed.");
      setIssued(null);
      setCopied(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Credential revocation failed.");
    } finally {
      setPending(false);
    }
  }

  async function copyCredential() {
    if (!issued) return;
    try {
      await navigator.clipboard.writeText(issued.token);
      setCopied(true);
    } catch {
      setError("Clipboard access was unavailable. Copy the credential manually.");
    }
  }

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <h2 className="font-semibold">Session access</h2>
      <p className="mt-2 text-sm text-slate-400">Create a separate, revocable credential for a controller or read-only display.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_9rem_auto]">
        <label className="text-sm text-slate-300">
          Role
          <select value={role} onChange={(event) => setRole(event.target.value as "controller" | "display")} className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-2">
            <option value="controller">Controller</option>
            <option value="display">Display (read-only)</option>
          </select>
        </label>
        <label className="text-sm text-slate-300">
          Expires (hours)
          <input type="number" min={1} max={720} value={expiresInHours} onChange={(event) => setExpiresInHours(Number(event.target.value))} className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-2" />
        </label>
        <button disabled={pending || expiresInHours < 1 || expiresInHours > 720} onClick={() => void issue()} className="self-end rounded-lg bg-cyan-500 px-3 py-2 text-sm font-medium text-slate-950 disabled:opacity-50">
          {pending ? "Issuing…" : "Issue access"}
        </button>
      </div>
      {issued ? (
        <div className="mt-4 space-y-2 rounded-lg border border-amber-700/50 bg-slate-950 p-3">
          <p className="text-sm font-medium text-amber-300">Copy this credential now. It is shown only once.</p>
          <p className="break-all font-mono text-xs text-slate-200">{issued.token}</p>
          <p className="text-xs text-slate-500">Role: {issued.role} · Expires: {new Date(issued.expiresAt).toLocaleString()}</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => void copyCredential()} className="rounded-lg border border-slate-700 px-3 py-2 text-sm">{copied ? "Copied" : "Copy credential"}</button>
            <button disabled={pending} onClick={() => void revokeIssued()} className="rounded-lg border border-rose-900 px-3 py-2 text-sm text-rose-300 disabled:opacity-50">Revoke credential</button>
          </div>
          <p className="text-xs text-slate-500">Enter this credential with the house session ID on the corresponding /remote or /display page.</p>
        </div>
      ) : null}
      {error ? <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p> : null}
    </section>
  );
}
