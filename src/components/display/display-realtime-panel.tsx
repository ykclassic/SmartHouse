"use client";

import { useEffect, useState } from "react";
import { createRealtimeClient, type SealedLiveQuery } from "@neon/realtime/client";
import { drizzleParsers } from "@neon/realtime-drizzle/client";

type DisplayConnection = {
  sessionId: string;
  sealedQuery: SealedLiveQuery;
  realtimeUrl: string;
};

type Snapshot = {
  status: string;
  data: unknown[];
  error?: string;
};

export function DisplayRealtimePanel({ connection }: { connection: DisplayConnection }) {
  const [snapshot, setSnapshot] = useState<Snapshot>({ status: "connecting", data: [] });

  useEffect(() => {
    const client = createRealtimeClient({
      url: connection.realtimeUrl,
      parsers: { ...drizzleParsers },
    });
    let subscription: ReturnType<typeof client.subscribe> | undefined;
    let disposed = false;
    let refreshing = false;

    const subscribe = (query: SealedLiveQuery) => {
      if (disposed) return;
      subscription?.unsubscribe();
      subscription = client.subscribe(query);
      subscription.onChange((next) => {
        setSnapshot({
          status: next.status,
          data: next.data ?? [],
          ...(next.error ? { error: next.error.message } : {}),
        });
        if (next.status === "stale") void renew();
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
        subscribe(body.sealedQuery as SealedLiveQuery);
      } catch {
        setSnapshot((current) => ({ ...current, status: "stale", error: "Unable to renew display authorization." }));
      } finally {
        refreshing = false;
      }
    };

    subscribe(connection.sealedQuery);
    const interval = window.setInterval(() => void renew(), 45_000);

    return () => {
      disposed = true;
      window.clearInterval(interval);
      subscription?.unsubscribe();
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
        Session-scoped live state. The display credential remains in an HttpOnly cookie.
      </p>
      {snapshot.error ? <p role="alert" className="mt-3 text-sm text-rose-300">{snapshot.error}</p> : null}
      <pre className="mt-4 max-h-96 overflow-auto rounded-lg bg-slate-950 p-3 text-xs text-slate-300">
        {snapshot.data.length ? JSON.stringify(snapshot.data, null, 2) : "Waiting for the initial authorized snapshot…"}
      </pre>
    </section>
  );
}
