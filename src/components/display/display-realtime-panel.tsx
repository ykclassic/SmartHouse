"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  createRealtimeClient,
  type RawLiveQueryUpdate,
  type SealedLiveQuery,
  type LiveQueryChange,
} from "@neon/realtime/client";
import { drizzleParsers } from "@neon/realtime-drizzle/client";
import type { HouseSceneState } from "@/components/display/house-scene";

const HouseScene = dynamic(
  () => import("@/components/display/house-scene").then((module) => module.HouseScene),
  { ssr: false, loading: () => <div className="flex min-h-64 items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 text-sm text-slate-400">Loading the 3D house…</div> },
);

type HouseStateRow = Record<string, unknown>;
type HouseEvent = { id: string; event_type: string; created_at: string | Date };
type DisplayConnection = {
  sessionId: string;
  stateQuery: SealedLiveQuery<HouseStateRow>;
  eventsQuery: SealedLiveQuery<HouseEvent>;
  realtimeUrl: string;
};
type Snapshot = { status: string; data: unknown[]; error?: string };
type RowBuffer<Row> = { order: string[]; rows: Map<string, Row> };

function applyRealtimeUpdate<Row>(
  current: RowBuffer<Row>,
  update: RawLiveQueryUpdate<Row>,
): RowBuffer<Row> {
  if (update.type === "rows") {
    return {
      order: update.rows.map(({ rowId }) => rowId),
      rows: new Map(update.rows.map(({ rowId, row }) => [rowId, row])),
    };
  }

  const next: RowBuffer<Row> = {
    order: [...current.order],
    rows: new Map(current.rows),
  };
  const moves: Extract<LiveQueryChange<Row>, { type: "move" }>[] = [];

  for (const change of update.changes) {
    switch (change.type) {
      case "upsert":
        if (!next.rows.has(change.rowId)) next.order.push(change.rowId);
        next.rows.set(change.rowId, change.row);
        break;
      case "remove":
        next.rows.delete(change.rowId);
        next.order = next.order.filter((rowId) => rowId !== change.rowId);
        break;
      case "move":
        moves.push(change);
        break;
    }
  }

  for (const move of moves) {
    const currentIndex = next.order.indexOf(move.rowId);
    if (currentIndex < 0) {
      throw new Error("Realtime update moved a row missing from the current result.");
    }
    next.order.splice(currentIndex, 1);
    if (move.afterRowId === null) {
      next.order.unshift(move.rowId);
      continue;
    }
    const predecessorIndex = next.order.indexOf(move.afterRowId);
    if (predecessorIndex < 0) {
      throw new Error("Realtime update referenced a missing predecessor row.");
    }
    next.order.splice(predecessorIndex + 1, 0, move.rowId);
  }

  return next;
}

function materializeRows<Row>(buffer: RowBuffer<Row>): Row[] {
  return buffer.order
    .map((rowId) => buffer.rows.get(rowId))
    .filter((row): row is Row => row !== undefined);
}

export function DisplayRealtimePanel({ connection, onDisconnect }: { connection: DisplayConnection; onDisconnect: () => void }) {
  const [snapshot, setSnapshot] = useState<Snapshot>({ status: "connecting", data: [] });
  const [recentEvent, setRecentEvent] = useState<HouseEvent | null>(null);
  const [doorbellEventId, setDoorbellEventId] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  async function enableSound() {
    try {
      const context = audioContextRef.current ?? new window.AudioContext();
      audioContextRef.current = context;
      await context.resume();
      setSoundEnabled(true);
    } catch {
      setSnapshot((current) => ({
        ...current,
        error: "This browser could not enable audio. Check its sound permissions.",
      }));
    }
  }

  useEffect(() => {
    return () => {
      void audioContextRef.current?.close();
      audioContextRef.current = null;
    };
  }, []);

  useEffect(() => {
    const client = createRealtimeClient({
      url: connection.realtimeUrl,
      parsers: { ...drizzleParsers },
    });
    const seenKey = "smarthouse:seen-events:" + connection.sessionId;
    let seen = new Set<string>();
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(seenKey) ?? "[]");
      if (Array.isArray(saved)) {
        seen = new Set(saved.filter((value): value is string => typeof value === "string"));
      }
    } catch {
      seen = new Set();
    }

    let stateSubscription:
      | ReturnType<typeof client.subscribe<HouseStateRow>>
      | undefined;
    let eventSubscription:
      | ReturnType<typeof client.subscribe<HouseEvent>>
      | undefined;
    let disposed = false;
    let refreshing = false;
    let authorizationRejected = false;
    let stateBuffer: RowBuffer<HouseStateRow> = { order: [], rows: new Map() };
    let eventBuffer: RowBuffer<HouseEvent> = { order: [], rows: new Map() };

    const playDoorbell = () => {
      const context = audioContextRef.current;
      if (!context || context.state !== "running") return;
      [659.25, 523.25].forEach((frequency, index) => {
        const startAt = context.currentTime + index * 0.34;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, startAt);
        gain.gain.setValueAtTime(0.0001, startAt);
        gain.gain.exponentialRampToValueAtTime(0.18, startAt + 0.035);
        gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.42);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(startAt);
        oscillator.stop(startAt + 0.45);
      });
    };

    const rememberEvent = (event: HouseEvent, playSound: boolean, triggerVisual = true) => {
      if (!event.id || seen.has(event.id)) return;
      seen.add(event.id);
      if (event.event_type === "DOORBELL_PRESSED") {
        if (triggerVisual) setDoorbellEventId(event.id);
        if (playSound) playDoorbell();
      }
      if (seen.size > 1000) seen = new Set(Array.from(seen).slice(-500));
      try {
        sessionStorage.setItem(seenKey, JSON.stringify(Array.from(seen)));
      } catch {
        // Session storage is optional; in-memory deduplication still applies.
      }
      setRecentEvent(event);
    };

    const renew = async () => {
      if (refreshing || disposed || authorizationRejected) return;
      refreshing = true;
      try {
        const response = await fetch(
          "/api/realtime/display/" + connection.sessionId,
          { method: "GET", cache: "no-store" },
        );
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          const denied = response.status === 401 || response.status === 403;
          if (denied) {
            authorizationRejected = true;
            stateSubscription?.unsubscribe();
            eventSubscription?.unsubscribe();
            client.close();
          }
          setSnapshot((current) => ({
            ...current,
            status: "error",
            error: body?.error?.message ?? (denied
              ? "Display authorization expired or was revoked."
              : "Display authorization could not be renewed."),
          }));
          return;
        }
        const body = await response.json();
        if (!stateSubscription || !eventSubscription) return;
        await Promise.all([
          stateSubscription.renew(body.stateQuery as SealedLiveQuery<HouseStateRow>),
          eventSubscription.renew(body.eventsQuery as SealedLiveQuery<HouseEvent>),
        ]);
        setSnapshot((current) => ({
          ...current,
          status: stateSubscription?.getState().status ?? "live",
          error: undefined,
        }));
      } catch {
        setSnapshot((current) => ({
          ...current,
          status: "stale",
          error: "Unable to renew display authorization.",
        }));
      } finally {
        refreshing = false;
      }
    };

    try {
      stateSubscription = client.subscribe<HouseStateRow>(
        connection.stateQuery,
        { materialize: false },
      );
      stateSubscription.onUpdate((update) => {
        try {
          const nextBuffer = applyRealtimeUpdate(stateBuffer, update);
          const currentRow = materializeRows(stateBuffer)[0];
          const nextRow = materializeRows(nextBuffer)[0];
          const currentVersion = currentRow ? Number(currentRow.state_version) : -1;
          const nextVersion = nextRow ? Number(nextRow.state_version) : -1;

          // A reconnect or delayed update must never regress the rendered house state.
          if (
            nextBuffer.order.length === 0 ||
            !Number.isFinite(currentVersion) ||
            !Number.isFinite(nextVersion) ||
            nextVersion >= currentVersion
          ) {
            stateBuffer = nextBuffer;
          }

          setSnapshot({
            status: stateSubscription?.getState().status ?? "connecting",
            data: materializeRows(stateBuffer),
          });
        } catch (cause) {
          setSnapshot((current) => ({
            ...current,
            status: "error",
            error: cause instanceof Error ? cause.message : "Unable to apply a Realtime state update.",
          }));
        }
      });
      stateSubscription.onStateChange((state) => {
        setSnapshot((current) => ({
          ...current,
          status: state.status,
          ...(state.status === "error" ? { error: state.error.message } : { error: undefined }),
        }));
        if (state.status === "stale" || state.status === "error") void renew();
        if (state.status === "live") {
          setSnapshot((current) => ({ ...current, error: undefined }));
        }
      });

      eventSubscription = client.subscribe<HouseEvent>(
        connection.eventsQuery,
        { materialize: false },
      );
      eventSubscription.onUpdate((update) => {
        try {
          eventBuffer = applyRealtimeUpdate(eventBuffer, update);
          if (update.type === "rows") {
            for (const { row } of update.rows) rememberEvent(row, false, false);
          } else {
            for (const change of update.changes) {
              if (change.type === "upsert") rememberEvent(change.row, true);
            }
          }
        } catch (cause) {
          setSnapshot((current) => ({
            ...current,
            error: cause instanceof Error ? cause.message : "Unable to apply a Realtime event update.",
          }));
        }
      });
      eventSubscription.onStateChange((state) => {
        if (state.status === "stale" || state.status === "error") {
          if (state.status === "error") {
            setSnapshot((current) => ({ ...current, error: state.error.message }));
          }
          void renew();
        }
      });
    } catch (cause) {
      setSnapshot((current) => ({
        ...current,
        status: "error",
        error: cause instanceof Error ? cause.message : "Unable to start the display subscriptions.",
      }));
    }

    const interval = window.setInterval(() => void renew(), 45_000);
    return () => {
      disposed = true;
      window.clearInterval(interval);
      stateSubscription?.unsubscribe();
      eventSubscription?.unsubscribe();
      client.close();
    };
  }, [connection]);

  const recentEventTime = recentEvent
    ? recentEvent.created_at instanceof Date
      ? recentEvent.created_at.toLocaleTimeString()
      : new Date(recentEvent.created_at).toLocaleTimeString()
    : null;

  return (
    <section className="relative flex min-h-screen w-full flex-col overflow-hidden bg-[#0b1422] text-white">
      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 bg-gradient-to-b from-slate-950/90 to-transparent px-4 py-4 sm:px-7">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-cyan-300">SmartHouse</p>
          <h2 className="truncate text-lg font-semibold tracking-tight sm:text-xl">Your home, in real time</h2>
          <p className="mt-0.5 text-xs text-slate-300">
            <span className={snapshot.status === "live" ? "text-emerald-300" : "text-amber-300"}>● {snapshot.status}</span>
            <span className="mx-2 text-slate-600">·</span>
            Session {connection.sessionId.slice(0, 8)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => void enableSound()}
            className="rounded-full border border-white/20 bg-slate-950/70 px-4 py-2 text-xs font-semibold text-cyan-100 backdrop-blur hover:bg-slate-800"
          >
            {soundEnabled ? "Sound on" : "Enable sound"}
          </button>
          <button
            type="button"
            onClick={onDisconnect}
            className="rounded-full border border-white/20 bg-slate-950/70 px-3 py-2 text-xs font-semibold text-slate-200 backdrop-blur hover:bg-slate-800"
          >
            Disconnect
          </button>
        </div>
      </header>

      <div className="min-h-screen flex-1">
        {snapshot.data[0] ? (
          <HouseScene
            state={snapshot.data[0] as HouseSceneState}
            doorbellEventId={doorbellEventId}
          />
        ) : (
          <div className="flex min-h-screen items-center justify-center bg-[#0b1422] px-6 text-center text-sm text-slate-400">
            Waiting for the authorized house-state snapshot…
          </div>
        )}
      </div>

      {snapshot.error ? (
        <p role="alert" className="absolute bottom-16 left-4 right-4 z-30 mx-auto max-w-xl rounded-xl border border-rose-900/80 bg-slate-950/90 p-3 text-sm text-rose-200 shadow-xl">
          {snapshot.error}
        </p>
      ) : null}
      {recentEvent && recentEventTime ? (
        <p className="pointer-events-none absolute bottom-4 left-1/2 z-20 -translate-x-1/2 rounded-full border border-cyan-800/70 bg-slate-950/85 px-4 py-2 text-xs text-cyan-100 shadow-xl" aria-live="polite">
          {recentEvent.event_type.replaceAll("_", " ")} · {recentEventTime}
        </p>
      ) : null}
      <details className="absolute bottom-4 right-4 z-20 max-w-[min(90vw,420px)] rounded-lg border border-white/15 bg-slate-950/80 p-3 text-slate-200 backdrop-blur">
        <summary className="cursor-pointer text-[10px] font-semibold uppercase tracking-wider text-slate-300">Display diagnostics</summary>
        <pre className="mt-3 max-h-48 overflow-auto text-[10px] text-slate-300">
          {snapshot.data.length ? JSON.stringify(snapshot.data, null, 2) : "No state received yet."}
        </pre>
      </details>
    </section>
  );
}
