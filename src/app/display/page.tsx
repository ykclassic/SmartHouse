"use client";

import { FormEvent, useEffect, useState } from "react";
import { DisplayRealtimePanel } from "@/components/display/display-realtime-panel";
import type { SealedLiveQuery } from "@neon/realtime/client";

type HouseStateRow = Record<string, unknown>;
type HouseEventRow = {
  id: string;
  event_type: string;
  payload: unknown;
  idempotency_key: string;
  created_at: Date;
};
type DisplayConnection = {
  sessionId: string;
  stateQuery: SealedLiveQuery<HouseStateRow>;
  eventsQuery: SealedLiveQuery<HouseEventRow>;
  realtimeUrl: string;
};

export default function DisplayPage() {
  const [sessionId, setSessionId] = useState("");
  const [credential, setCredential] = useState("");
  const [connection, setConnection] = useState<DisplayConnection | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    const requestedSession = new URLSearchParams(window.location.search).get("session");
    if (!requestedSession) return;

    void fetch("/api/realtime/display/" + encodeURIComponent(requestedSession), {
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) {
          if (active) setSessionId(requestedSession);
          return;
        }
        const body = await response.json();
        if (!active) return;
        setConnection({
          sessionId: requestedSession,
          stateQuery: body.stateQuery as SealedLiveQuery<HouseStateRow>,
          eventsQuery: body.eventsQuery as SealedLiveQuery<HouseEventRow>,
          realtimeUrl: body.realtimeUrl as string,
        });
      })
      .catch(() => {
        if (active) setSessionId(requestedSession);
      });

    return () => {
      active = false;
    };
  }, []);

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      const response = await fetch(
        "/api/realtime/display/" + encodeURIComponent(sessionId.trim()),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ credential: credential.trim() }),
          cache: "no-store",
        },
      );
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body?.error?.message ?? "Unable to authorize this display.");
      }
      setConnection({
        sessionId: sessionId.trim(),
        stateQuery: body.stateQuery as SealedLiveQuery<HouseStateRow>,
        eventsQuery: body.eventsQuery as SealedLiveQuery<HouseEventRow>,
        realtimeUrl: body.realtimeUrl as string,
      });
      setCredential("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to authorize this display.");
    } finally {
      setPending(false);
    }
  }

  async function disconnect() {
    if (!connection) return;
    await fetch("/api/realtime/display/" + connection.sessionId, { method: "DELETE" });
    setConnection(null);
  }

  return (
    <main className="min-h-screen w-full bg-slate-950 p-0 text-slate-100">
      {!connection ? <h1 className="mb-2 font-semibold">SmartHouse · Display</h1> : null}
      {!connection ? <p className="mb-4 text-amber-300">Session not connected</p> : null}
      {!connection ? (
        <form onSubmit={connect} className="mt-8 max-w-xl space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h2 className="font-semibold">Connect an authorized display</h2>
          <label className="block text-sm text-slate-300">
            House session ID
            <input required value={sessionId} onChange={(event) => setSessionId(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-sm" autoComplete="off" />
          </label>
          <label className="block text-sm text-slate-300">
            Display credential
            <input required value={credential} onChange={(event) => setCredential(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-sm" autoComplete="off" type="password" />
          </label>
          {error ? <p role="alert" className="text-sm text-rose-300">{error}</p> : null}
          <button disabled={pending} className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 disabled:opacity-50">
            {pending ? "Connecting…" : "Connect display"}
          </button>
          <p className="text-xs text-slate-500">
            The credential is exchanged for an HttpOnly session cookie and is not saved in browser storage.
          </p>
        </form>
      ) : (
        <div className="min-h-screen">
          <button onClick={() => void disconnect()} className="rounded-lg border border-slate-700 px-4 py-2 text-sm">
            Disconnect display
          </button>
          <DisplayRealtimePanel connection={connection} />
        </div>
      )}
    </main>
  );
}
