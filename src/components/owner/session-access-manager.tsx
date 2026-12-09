  async function launch(requestedRole: Role) {
    setPending(true);
    setError("");
    setNotice("");
    let issuedCredentialId: string | null = null;
    let exchangeSucceeded = false;
    try {
      const credential = await issueCredential(requestedRole);
      issuedCredentialId = credential.id;
      const endpoint = requestedRole === "controller"
        ? "/api/session/" + encodeURIComponent(sessionId) + "/controller"
        : "/api/realtime/display/" + encodeURIComponent(sessionId);
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: credential.token }),
        cache: "no-store",
      });
      const body = await readJson(response);
      if (!response.ok) throw new Error(responseError(body, "Unable to connect this device."));
      exchangeSucceeded = true;
      window.location.assign(
        (requestedRole === "controller" ? "/remote?session=" : "/display?session=") +
        encodeURIComponent(sessionId),
      );
    } catch (cause) {
      if (issuedCredentialId && !exchangeSucceeded) {
        await fetch(credentialsUrl + "/" + encodeURIComponent(issuedCredentialId), {
          method: "DELETE",
          cache: "no-store",
        }).catch(() => undefined);
        await loadCredentials().catch(() => undefined);
      }
      setError(cause instanceof Error ? cause.message : "Unable to launch this device.");
      setPending(false);
    }
  }"use client";

import { useCallback, useEffect, useState } from "react";

type Role = "controller" | "display";
type CredentialStatus = "active" | "expired" | "revoked";

type IssuedCredential = {
  id: string;
  memberId: string;
  role: Role;
  expiresAt: string;
  token: string;
};

type ListedCredential = {
  id: string;
  role: Role;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  status: CredentialStatus;
};

async function readJson(response: Response): Promise<Record<string, unknown>> {
  return response.json().catch(() => ({})) as Promise<Record<string, unknown>>;
}

function responseError(body: Record<string, unknown>, fallback: string) {
  const error = body.error;
  if (error && typeof error === "object" && "message" in error &&
      typeof error.message === "string") return error.message;
  return fallback;
}

export function SessionAccessManager({ sessionId }: { sessionId: string }) {
  const [role, setRole] = useState<Role>("controller");
  const [expiresInHours, setExpiresInHours] = useState(168);
  const [issued, setIssued] = useState<IssuedCredential | null>(null);
  const [credentials, setCredentials] = useState<ListedCredential[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);

  const credentialsUrl = "/api/owner/sessions/" + encodeURIComponent(sessionId) + "/credentials";

  const loadCredentials = useCallback(async () => {
    const response = await fetch(credentialsUrl, { cache: "no-store" });
    const body = await readJson(response);
    if (!response.ok) throw new Error(responseError(body, "Unable to load access credentials."));
    const rows = body.credentials;
    if (!Array.isArray(rows)) throw new Error("The credential inventory response was invalid.");
    setCredentials(rows as ListedCredential[]);
  }, [credentialsUrl]);

  useEffect(() => {
    let active = true;
    void fetch(credentialsUrl, { cache: "no-store" })
      .then(async (response) => {
        const body = await readJson(response);
        if (!response.ok) throw new Error(responseError(body, "Unable to load access credentials."));
        if (active && Array.isArray(body.credentials)) {
          setCredentials(body.credentials as ListedCredential[]);
        }
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load access credentials.");
      });
    return () => { active = false; };
  }, [credentialsUrl]);

  async function issueCredential(requestedRole: Role): Promise<IssuedCredential> {
    const response = await fetch(credentialsUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: requestedRole, expiresInHours }),
      cache: "no-store",
    });
    const body = await readJson(response);
    if (!response.ok) throw new Error(responseError(body, "Credential issuance failed."));
    return body as unknown as IssuedCredential;
  }

  async function launch(requestedRole: Role) {
    setPending(true);
    setError("");
    setNotice("");
    try {
      const credential = await issueCredential(requestedRole);
      const endpoint = requestedRole === "controller"
        ? "/api/session/" + encodeURIComponent(sessionId) + "/controller"
        : "/api/realtime/display/" + encodeURIComponent(sessionId);
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: credential.token }),
        cache: "no-store",
      });
      const body = await readJson(response);
      if (!response.ok) throw new Error(responseError(body, "Unable to connect this device."));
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
    setNotice("");
    setIssued(null);
    setCopied(false);
    try {
      const credential = await issueCredential(role);
      setIssued(credential);
      await loadCredentials();
      setNotice("Access credential created. Copy its secret now; it cannot be retrieved later.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Credential issuance failed.");
    } finally {
      setPending(false);
    }
  }

  async function revokeCredential(credentialId: string) {
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(credentialsUrl + "/" + encodeURIComponent(credentialId), {
        method: "DELETE",
        cache: "no-store",
      });
      const body = await readJson(response);
      if (!response.ok || body.revoked !== true) {
        throw new Error(responseError(body, "Credential revocation failed."));
      }
      if (issued?.id === credentialId) {
        setIssued(null);
        setCopied(false);
      }
      await loadCredentials();
      setNotice("Credential revoked. Connected clients will be denied on their next authorization renewal.");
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
      setNotice("Credential copied.");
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
        <button type="button" disabled={pending} onClick={() => void launch("controller")}
          className="rounded-xl bg-cyan-400 px-4 py-4 text-left font-semibold text-slate-950 disabled:opacity-50">
          <span className="block text-xl">📱</span>
          <span className="mt-2 block">Launch remote</span>
          <span className="mt-1 block text-xs font-normal text-slate-800">Use this device to control the house</span>
        </button>
        <button type="button" disabled={pending} onClick={() => void launch("display")}
          className="rounded-xl border border-cyan-700 bg-cyan-950/40 px-4 py-4 text-left font-semibold text-cyan-100 disabled:opacity-50">
          <span className="block text-xl">🖥️</span>
          <span className="mt-2 block">Launch 3D display</span>
          <span className="mt-1 block text-xs font-normal text-cyan-200/70">Show the animated house on this screen</span>
        </button>
      </div>

      <div className="border-t border-slate-800 pt-4">
        <h3 className="text-sm font-semibold">Share access with another device</h3>
        <p className="mt-1 text-sm text-slate-400">
          Issue a separate controller or read-only display credential for another device.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_9rem_auto]">
          <label className="text-sm text-slate-300">
            Role
            <select value={role} onChange={(event) => setRole(event.target.value as Role)}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-2">
              <option value="controller">Controller</option>
              <option value="display">Display (read-only)</option>
            </select>
          </label>
          <label className="text-sm text-slate-300">
            Expires (hours)
            <input type="number" min={1} max={720} value={expiresInHours}
              onChange={(event) => setExpiresInHours(Number(event.target.value))}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-2" />
          </label>
          <button type="button" disabled={pending || !Number.isInteger(expiresInHours) || expiresInHours < 1 || expiresInHours > 720}
            onClick={() => void issue()}
            className="self-end rounded-lg border border-slate-600 px-3 py-2 text-sm font-medium text-slate-200 disabled:opacity-50">
            {pending ? "Working…" : "Issue access"}
          </button>
        </div>
      </div>

      {issued ? (
        <div className="space-y-2 rounded-xl border border-amber-700/50 bg-slate-950 p-3">
          <p className="text-sm font-medium text-amber-300">One-time secret — it will not be shown again.</p>
          <p className="break-all font-mono text-xs text-slate-200">{issued.token}</p>
          <p className="text-xs text-slate-500">Role: {issued.role} · Expires: {new Date(issued.expiresAt).toLocaleString()}</p>
          <button type="button" onClick={() => void copyCredential()}
            className="rounded-lg border border-slate-700 px-3 py-2 text-sm">
            {copied ? "Copied" : "Copy credential"}
          </button>
        </div>
      ) : null}

      <div className="border-t border-slate-800 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Issued access credentials</h3>
          <button type="button" disabled={pending} onClick={() => {
            setPending(true);
            setError("");
            void loadCredentials().catch((cause) => setError(cause instanceof Error ? cause.message : "Refresh failed."))
              .finally(() => setPending(false));
          }} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs disabled:opacity-50">
            Refresh
          </button>
        </div>
        {credentials.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No shared controller or display credentials have been issued.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-800">
            {credentials.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-200">
                    {item.role === "controller" ? "Controller" : "Display (read-only)"}
                    <span className={"ml-2 text-xs " + (item.status === "active" ? "text-emerald-400" : "text-slate-500")}>
                      {item.status}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Created {new Date(item.createdAt).toLocaleString()} · Expires {new Date(item.expiresAt).toLocaleString()}
                    {item.revokedAt ? " · Revoked " + new Date(item.revokedAt).toLocaleString() : ""}
                  </p>
                </div>
                {item.status === "active" ? (
                  <button type="button" disabled={pending} onClick={() => void revokeCredential(item.id)}
                    className="rounded-lg border border-rose-900 px-3 py-2 text-xs text-rose-300 disabled:opacity-50">
                    Revoke
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      {notice ? <p role="status" className="text-sm text-emerald-300">{notice}</p> : null}
      {error ? <p role="alert" className="text-sm text-rose-300">{error}</p> : null}
    </section>
  );
}
