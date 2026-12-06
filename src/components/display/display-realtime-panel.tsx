"use client";

import { useEffect, useState } from "react";
import { createRealtimeClient, type SealedLiveQuery } from "@neon/realtime/client";
import { drizzleParsers } from "@neon/realtime-drizzle/client";

type DisplayConnection = {
  sessionId: string;
  stateQuery: SealedLiveQuery;
  eventsQuery: SealedLiveQuery;
  realtimeUrl: string;
};

type Snapshot = {
  status: string;
  data: unknown[];
  error?: string;
};

type HouseEvent = { id: string; event_type: string; created_at: string };

export function DisplayRealtimePanel({ connection }: { connection: DisplayConnection }) {
  const [snapshot, setSnapshot] = useState<Snapshot>({ status: "connecting", data: [] });
  const [recentEvent, setRecentEvent] = useState<HouseEvent | null>(null);

  useEffect(() => {
    const client = createRealtimeClient({
      url: connection.realtimeUrl,
      parsers: { ...drizzleParsers },
    });
    const seenKey = `smarthouse:seen-events:${connection.sessionId}`;
    let seen = new Set<string>();
    try {
      const saved = JSON.parse(sessionStorage.getItem(seenKey) ?? "[]");
      if (Array.isArray(saved)) seen = new Set(saved.filter((value): value is string => typeof value === "string"));
    } catch {
      seen = new Set();
    }

    let stateSubscription: ReturnType<typeof client.subscribe> | undefined;
    let eventSubscription: ReturnType<typeof client.subscribe> | undefined;
    let disposed = false;
    let refreshing = false;

    const rememberEvent = (event: HouseEvent) => {
      if (!event.id || seen.has(event.id)) return;
      seen.add(event.id);
      if (seen.size > 1000) seen = new Set(Array.from(seen).slice(-500));
      try { sessionStorage.setItem(seenKey, JSON.stringify(Array.from(seen))); } catch { /* Storage is optional. */ }
      setRecentEvent(event);
    };

    const subscribe = (stateQuery: SealedLiveQuery, eventsQuery: SealedLiveQuery) => {
      if (disposed) return;
      stateSubscription = client.subscribe(stateQuery);
      stateSubscription.onChange((next) => {
        setSnapshot({
          status: next.status,
          data: next.data ?? [],
          ...(next.error ? { error: next.error.message } : {}),
        });
        if (next.status === "stale") void renew();
      });

      eventSubscription = client.subscribe(eventsQuery);
      eventSubscription.onChange((next) => {
        if (next.status === "error") {
          setSnapshot((current) => ({ ...current, error: next.error?.message ?? "Event subscription failed." }));
          return;
        }
        for (const event of (next.data ?? []) as HouseEvent[]) rememberEvent(event);
      });
    };

    const renew = async () => {
      if (refreshing || disposed) return;
      refreshing = true;
      try {
        const response = await fetch(`/api/realtime/display/${connection.sessionId}`, {
          method: "GET",
          cache: "no-store",
        });
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          setSnapshot((current) => ({
            ...current,
            status: "error",
            error: body?.error?.message ?? "Display authorization expired.",
          }));
          return;
        }
        const body = await response.json();
        if (!stateSubscription || !eventSubscription) return;
        await Promise.all([
          stateSubscription.renew(body.stateQuery as SealedLiveQuery),
          eventSubscription.renew(body.eventsQuery as SealedLiveQuery),
        ]);
      } catch {
        setSnapshot((current) => ({ ...current, status: "stale", error: "Unable to renew display authorization." }));
      } finally {
        refreshing = false;
      }
    };

    subscribe(connection.stateQuery, connection.eventsQuery);
    const interval = window.setInterval(() => void renew(), 45_000);

    return () => {
      disposed = true;
      window.clearInterval(interval);
      stateSubscription?.unsubscribe();
      eventSubscription?.unsubscribe();
      client.close();
    };
  }, [connection]);

  return (
    <section className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Authorized display connection</h2>
        <span className={snapshot.status === "live" ? "text-emerald-400" : "text-amber-300"}>
          {snapshot.status}
        </span>
      </div>
      <p className="mt-2 text-sm text-slate-400">
        Session-scoped house state and event subscriptions. Credentials remain in HttpOnly cookies.
      </p>
      {snapshot.error ? <p role="alert" className="mt-3 text-sm text-rose-300">{snapshot.error}</p> : null}
      {recentEvent ? (
        <p className="mt-3 rounded-lg border border-cyan-900 bg-slate-950 p-3 text-sm text-cyan-200" aria-live="polite">
          {recentEvent.event_type.replaceAll("_", " ")} · {new Date(recentEvent.created_at).toLocaleTimeString()}
        </p>
      ) : null}
      <pre className="mt-4 max-h-96 overflow-auto rounded-lg bg-slate-950 p-3 text-xs text-slate-300">
        {snapshot.data.length ? JSON.stringify(snapshot.data, null, 2) : "Waiting for the initial authorized snapshot…"}
      </pre>
    </section>
  );
}
