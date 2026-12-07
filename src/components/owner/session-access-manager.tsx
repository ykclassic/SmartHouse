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

  async function issueCredential(
    requestedRole: "controller" | "display",
  ): Promise<IssuedCredential> {
    const response = await fetch("/api/owner/sessions/" + sessionId + "/credentials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: requestedRole, expiresInHours }),
      cache: "no-store",
    });
    const body = await response.json();
    if (!response.ok) {
      throw new Error(body?.error?.message ?? "Credential issuance failed.");
    }
    return body as IssuedCredential;
  }

  async function launch(requestedRole: "controller" | "display") {
    setPending(true);
    setError("");
    try {
      const credential = await issueCredential(requestedRole);
      const endpoint =
        requestedRole === "controller"
          ? "/api/session/" + sessionId + "/controller"
          : "/api/realtime/display/" + sessionId;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: credential.token }),
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body?.error?.message ?? "Unable to connect this device.");
      }
      window.location.assign(
        (requestedRole === "controller" ? "/remote?session=" : "/display?session=") +
          encodeURIComponent(sessionId),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to launch this device.");
      setPending(false);
    }
  }

  async function issue() {
    setPending(true);
    setError("");
    setIssued(null);
    setCopied(false);
    try {
      setIssued(await issueCredential(role));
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
      const response = await fetch(
        "/api/owner/sessions/" + sessionId + "/credentials/" + issued.id,
        { method: "DELETE" },
      );
      const body = await response.json();
      if (!response.ok || !body.revoked) {
        throw new Error(body?.error?.message ?? "Credential revocation failed.");
      }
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
    <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <div>
        <h2 className="font-semibold">Launch your house</h2>
        <p className="mt-1 text-sm text-slate-400">
          One tap connects this device. No credential copying is needed on this browser.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => void launch("controller")}
          className="rounded-xl bg-cyan-400 px-4 py-4 text-left font-semibold text-slate-950 disabled:opacity-50"
        >
          <span className="block text-xl">📱</span>
          <span className="mt-2 block">Launch remote</span>
          <span className="mt-1 block text-xs font-normal text-slate-800">Use this device to control the house</span>
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => void launch("display")}
          className="rounded-xl border border-cyan-700 bg-cyan-950/40 px-4 py-4 text-left font-semibold text-cyan-100 disabled:opacity-50"
        >
          <span className="block text-xl">🖥️</span>
          <span className="mt-2 block">Launch 3D display</span>
          <span className="mt-1 block text-xs font-normal text-cyan-200/70">Show the animated house on this screen</span>
        </button>
      </div>

      <div className="border-t border-slate-800 pt-4">
        <h3 className="text-sm font-semibold">Share access with another device</h3>
        <p className="mt-1 text-sm text-slate-400">
          Issue a separate controller or read-only display credential for a second phone, tablet or computer.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_9rem_auto]">
          <label className="text-sm text-slate-300">
            Role
            <select
              value={role}
              onChange={(event) => setRole(event.target.value as "controller" | "display")}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-2"
            >
              <option value="controller">Controller</option>
              <option value="display">Display (read-only)</option>
            </select>
          </label>
          <label className="text-sm text-slate-300">
            Expires (hours)
            <input
              type="number"
              min={1}
              max={720}
              value={expiresInHours}
              onChange={(event) => setExpiresInHours(Number(event.target.value))}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-2"
            />
          </label>
          <button
            type="button"
            disabled={pending || expiresInHours < 1 || expiresInHours > 720}
            onClick={() => void issue()}
            className="self-end rounded-lg border border-slate-600 px-3 py-2 text-sm font-medium text-slate-200 disabled:opacity-50"
          >
            {pending ? "Working…" : "Issue access"}
          </button>
        </div>
      </div>

      {issued ? (
        <div className="space-y-2 rounded-xl border border-amber-700/50 bg-slate-950 p-3">
          <p className="text-sm font-medium text-amber-300">Copy this credential now. It is shown only once.</p>
          <p className="break-all font-mono text-xs text-slate-200">{issued.token}</p>
          <p className="text-xs text-slate-500">
            Role: {issued.role} · Expires: {new Date(issued.expiresAt).toLocaleString()}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void copyCredential()} className="rounded-lg border border-slate-700 px-3 py-2 text-sm">
              {copied ? "Copied" : "Copy credential"}
            </button>
            <button type="button" disabled={pending} onClick={() => void revokeIssued()} className="rounded-lg border border-rose-900 px-3 py-2 text-sm text-rose-300 disabled:opacity-50">
              Revoke credential
            </button>
          </div>
          <p className="text-xs text-slate-500">
            On the other device, open /remote or /display, then enter this credential and the house session ID.
          </p>
        </div>
      ) : null}
      {error ? <p role="alert" className="text-sm text-rose-300">{error}</p> : null}
    </section>
  );
}
