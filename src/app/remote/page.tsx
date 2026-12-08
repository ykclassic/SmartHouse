"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { createRealtimeClient, type RawLiveQueryUpdate, type SealedLiveQuery } from "@neon/realtime/client";
import { drizzleParsers } from "@neon/realtime-drizzle/client";

type HouseState = {
  sessionId: string;
  timeOfDay: "day" | "night";
  frontDoorLocked: boolean;
  frontDoorOpen: boolean;
  garageDoorOpen: boolean;
  porchLightOn: boolean;
  livingRoomLightOn: boolean;
  livingRoomBrightness: number;
  livingRoomFanOn: boolean;
  bedroomLightOn: boolean;
  bedroomCurtainsOpen: boolean;
  kitchenLightOn: boolean;
  acTemp: number;
  securityAlarmArmed: boolean;
  stateVersion: number;
};

type Preset = "AWAY_MODE" | "MOVIE_NIGHT" | "MORNING_WAKE";

function normalizeState(raw: Record<string, unknown>): HouseState {
  return {
    sessionId: String(raw.sessionId),
    timeOfDay: raw.timeOfDay === "night" ? "night" : "day",
    frontDoorLocked: Boolean(raw.frontDoorLocked),
    frontDoorOpen: Boolean(raw.frontDoorOpen),
    garageDoorOpen: Boolean(raw.garageDoorOpen),
    porchLightOn: Boolean(raw.porchLightOn),
    livingRoomLightOn: Boolean(raw.livingRoomLightOn),
    livingRoomBrightness: Number(raw.livingRoomBrightness ?? 1000) / 1000,
    livingRoomFanOn: Boolean(raw.livingRoomFanOn),
    bedroomLightOn: Boolean(raw.bedroomLightOn),
    bedroomCurtainsOpen: Boolean(raw.bedroomCurtainsOpen),
    kitchenLightOn: Boolean(raw.kitchenLightOn),
    acTemp: Number(raw.acTemp ?? 23),
    securityAlarmArmed: Boolean(raw.securityAlarmArmed),
    stateVersion: Number(raw.stateVersion ?? 0),
  };
}

function ControlButton({
  label,
  value,
  onClick,
  disabled,
  active = false,
}: {
  label: string;
  value: string;
  onClick: () => void;
  disabled: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={active}
      className={
        "flex min-h-16 items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 " +
        (active
          ? "border-cyan-500/60 bg-cyan-500/10"
          : "border-slate-700 bg-slate-950 hover:border-slate-500")
      }
    >
      <span className="text-sm text-slate-200">{label}</span>
      <span className={"text-xs font-semibold " + (active ? "text-cyan-300" : "text-slate-400")}>
        {value}
      </span>
    </button>
  );
}

export default function RemotePage() {
  const [sessionId, setSessionId] = useState("");
  const [credential, setCredential] = useState("");
  const [state, setState] = useState<HouseState | null>(null);
  const [brightnessDraft, setBrightnessDraft] = useState(1);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const requestedSession = new URLSearchParams(window.location.search).get("session");
    if (requestedSession) {
      void fetch("/api/session/" + encodeURIComponent(requestedSession) + "/state", {
        cache: "no-store",
      })
        .then(async (response) => {
          if (!response.ok) {
            if (active) setSessionId(requestedSession);
            return;
          }
          const body = await response.json();
          if (!active) return;
          const next = normalizeState(body.state);
          setState(next);
          setBrightnessDraft(next.livingRoomBrightness);
          setFeedback("Controller reconnected.");
        })
        .catch(() => {
          if (active) setSessionId(requestedSession);
        });
    }
    return () => {
      active = false;
    };
  }, []);

  const activeSessionId = state?.sessionId;

  // Subscribe the controller to the same persisted state stream as the
  // display. This keeps controls current when another device changes the house.
  useEffect(() => {
    if (!activeSessionId) return;

    let disposed = false;
    let clientClose: (() => void) | undefined;
    let unsubscribe: (() => void) | undefined;
    let renewQuery: ((query: SealedLiveQuery<Record<string, unknown>>) => Promise<void>) | undefined;
    let renewing = false;

    const setLiveState = (row: Record<string, unknown>) => {
      const next = normalizeState(row);
      setState((current) =>
        current && current.sessionId === next.sessionId && current.stateVersion > next.stateVersion
          ? current
          : next,
      );
      setBrightnessDraft(next.livingRoomBrightness);
    };

    const connectRealtime = async () => {
      if (disposed || clientClose) return;
      try {
        const response = await fetch(
          "/api/session/" + encodeURIComponent(activeSessionId) + "/realtime",
          { cache: "no-store" },
        );
        const body = await response.json();
        if (!response.ok) {
          if (response.status === 401) {
            setState(null);
            setSessionId(activeSessionId);
          }
          throw new Error(body?.error?.message ?? "Controller live authorization failed.");
        }
        if (disposed) return;

        const client = createRealtimeClient({
          url: body.realtimeUrl as string,
          parsers: { ...drizzleParsers },
        });
        clientClose = () => client.close();
        const subscription = client.subscribe<Record<string, unknown>>(
          body.stateQuery as SealedLiveQuery<Record<string, unknown>>,
          { materialize: false },
        );
        unsubscribe = () => subscription.unsubscribe();
        renewQuery = async (query) => {
          await subscription.renew(query);
        };

        subscription.onUpdate((update: RawLiveQueryUpdate<Record<string, unknown>>) => {
          if (update.type === "rows") {
            const row = update.rows[0]?.row;
            if (row) setLiveState(row);
            return;
          }
          for (const change of update.changes) {
            if (change.type === "upsert") setLiveState(change.row);
            if (change.type === "remove") {
              setState(null);
              setError("The house session is no longer available.");
            }
          }
        });
        subscription.onStateChange((connectionState) => {
          if (connectionState.status === "stale") {
            void renew();
            return;
          }
          if (connectionState.status === "error") {
            // Realtime can briefly report an error while recovering its transport.
            // Keep the diagnostic visible only while the subscription is unhealthy;
            // a subsequent live transition clears the stale alert.
            setError(connectionState.error.message);
            return;
          }
          if (connectionState.status === "live") {
            setError("");
          }
        });
      } catch (cause) {
        if (!disposed) {
          setError(cause instanceof Error ? cause.message : "Unable to start live house synchronization.");
        }
      }
    };

    const renew = async () => {
      if (disposed || renewing) return;
      renewing = true;
      try {
        const response = await fetch(
          "/api/session/" + encodeURIComponent(activeSessionId) + "/realtime",
          { cache: "no-store" },
        );
        const body = await response.json();
        if (!response.ok) {
          if (response.status === 401) {
            setState(null);
            setSessionId(activeSessionId);
            setError(body?.error?.message ?? "Controller access has expired or been revoked.");
          } else {
            setError(body?.error?.message ?? "Unable to renew controller live authorization.");
          }
          return;
        }
        if (renewQuery) {
          await renewQuery(body.stateQuery as SealedLiveQuery<Record<string, unknown>>);
        } else {
          await connectRealtime();
        }
      } catch (cause) {
        if (!disposed) {
          setError(cause instanceof Error ? cause.message : "Unable to renew controller live authorization.");
        }
      } finally {
        renewing = false;
      }
    };

    void connectRealtime();
    const retryTimer = window.setInterval(() => {
      if (!clientClose) void connectRealtime();
      else void renew();
    }, 45_000);

    return () => {
      disposed = true;
      if (retryTimer) window.clearInterval(retryTimer);
      unsubscribe?.();
      clientClose?.();
    };
  }, [activeSessionId]);

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setFeedback("");
    setPending(true);
    const id = sessionId.trim();
    try {
      const response = await fetch("/api/session/" + encodeURIComponent(id) + "/controller", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: credential.trim() }),
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body?.error?.message ?? "Unable to authorize this controller.");
      }
      setCredential("");
      await refreshState(id);
      setFeedback("Controller connected. Your house is ready.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to authorize this controller.");
    } finally {
      setPending(false);
    }
  }

  async function refreshState(id = state?.sessionId ?? sessionId.trim()) {
    if (!id) return;
    const response = await fetch("/api/session/" + encodeURIComponent(id) + "/state", {
      cache: "no-store",
    });
    const body = await response.json();
    if (!response.ok) {
      throw new Error(body?.error?.message ?? "Unable to load house state.");
    }
    const next = normalizeState(body.state);
    setState(next);
    setBrightnessDraft(next.livingRoomBrightness);
  }

  async function mutate(changes: Partial<HouseState>) {
    if (!state || pending) return;
    setError("");
    setFeedback("");
    const previous = state;
    const optimistic = { ...state, ...changes };
    if (changes.frontDoorOpen === true) optimistic.frontDoorLocked = false;
    if (changes.frontDoorLocked === true) optimistic.frontDoorOpen = false;
    setState(optimistic);
    setPending(true);
    try {
      const response = await fetch("/api/session/" + state.sessionId + "/state", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedVersion: previous.stateVersion,
          changes: {
            ...changes,
            ...(changes.livingRoomBrightness !== undefined
              ? { livingRoomBrightness: changes.livingRoomBrightness }
              : {}),
          },
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body?.error?.message ?? "House-state mutation failed.");
      }
      const next = normalizeState(body.state);
      setState(next);
      setBrightnessDraft(next.livingRoomBrightness);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "House-state mutation failed.");
      await refreshState(previous.sessionId).catch(() => setState(previous));
    } finally {
      setPending(false);
    }
  }

  async function preset(presetName: Preset) {
    if (!state || pending) return;
    setError("");
    setFeedback("");
    setPending(true);
    try {
      const response = await fetch("/api/session/" + state.sessionId + "/presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedVersion: state.stateVersion,
          preset: presetName,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? "Preset failed.");
      const next = normalizeState(body.state);
      setState(next);
      setBrightnessDraft(next.livingRoomBrightness);
      setFeedback(
        presetName === "AWAY_MODE"
          ? "Away Mode activated."
          : presetName === "MOVIE_NIGHT"
            ? "Movie Night activated."
            : "Morning Wake activated.",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Preset failed.");
      await refreshState().catch(() => undefined);
    } finally {
      setPending(false);
    }
  }

  async function ringDoorbell() {
    if (!state || pending) return;
    setError("");
    setFeedback("");
    setPending(true);
    try {
      const response = await fetch("/api/session/" + state.sessionId + "/doorbell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idempotencyKey: crypto.randomUUID() }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? "Doorbell event failed.");
      setFeedback("Ding dong! Doorbell rang.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Doorbell event failed.");
    } finally {
      setPending(false);
    }
  }

  async function disconnect() {
    if (!state || pending) return;
    setPending(true);
    try {
      await fetch("/api/session/" + state.sessionId + "/controller", {
        method: "DELETE",
      });
      setState(null);
      setFeedback("Controller disconnected.");
    } finally {
      setPending(false);
    }
  }

  async function copyDisplayLink() {
    if (!state) return;
    const url =
      window.location.origin +
      "/display?session=" +
      encodeURIComponent(state.sessionId);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setFeedback("Display link copied. Open it on the big screen.");
    } catch {
      setError("Clipboard access is unavailable. Copy the display link from your browser address bar.");
    }
  }

  async function commitBrightness() {
    if (!state || pending) return;
    await mutate({ livingRoomBrightness: brightnessDraft });
  }

  return (
    <main className="mx-auto min-h-screen max-w-2xl space-y-6 bg-slate-950 px-4 py-6 text-slate-100 sm:px-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <Link className="text-xs font-semibold uppercase tracking-[.24em] text-cyan-400" href="/">
            SmartHouse
          </Link>
          <h1 className="mt-2 text-2xl font-bold">Home remote</h1>
          <p className="mt-1 text-sm text-slate-400">Your house, at your fingertips.</p>
        </div>
        {state ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => void disconnect()}
            className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 disabled:opacity-50"
          >
            Disconnect
          </button>
        ) : null}
      </header>

      {!state ? (
        <form onSubmit={connect} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div>
            <h2 className="font-semibold">Connect to your house</h2>
            <p className="mt-1 text-sm text-slate-400">Use the session ID and controller credential issued by the owner.</p>
          </div>
          <label className="block text-sm text-slate-300">
            House session ID
            <input
              required
              value={sessionId}
              onChange={(event) => setSessionId(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-sm"
              autoComplete="off"
            />
          </label>
          <label className="block text-sm text-slate-300">
            Controller credential
            <input
              required
              value={credential}
              onChange={(event) => setCredential(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-sm"
              autoComplete="off"
              type="password"
            />
          </label>
          {error ? <p role="alert" className="text-sm text-rose-300">{error}</p> : null}
          <button
            disabled={pending}
            className="w-full rounded-xl bg-cyan-400 px-4 py-3 font-semibold text-slate-950 disabled:opacity-50"
          >
            {pending ? "Connecting…" : "Connect remote"}
          </button>
        </form>
      ) : (
        <>
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-500">Connected house</p>
              <p className="mt-1 break-all font-mono text-xs text-slate-300">{state.sessionId}</p>
              <p className="mt-1 text-xs text-slate-500">State version {state.stateVersion}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={pending} onClick={() => void copyDisplayLink()} className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-cyan-300 disabled:opacity-50">
                {copied ? "Link copied" : "Copy display link"}
              </button>
              <a href={"/display?session=" + encodeURIComponent(state.sessionId)} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300">
                Open display
              </a>
            </div>
          </section>

          <section className="space-y-3">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Quick scenes</h2>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" disabled={pending} onClick={() => void preset("AWAY_MODE")} className="rounded-xl border border-slate-700 bg-slate-900 px-2 py-4 text-center text-xs font-semibold disabled:opacity-50">
                <span className="block text-xl">🚪</span><span className="mt-2 block">Away</span>
              </button>
              <button type="button" disabled={pending} onClick={() => void preset("MOVIE_NIGHT")} className="rounded-xl border border-slate-700 bg-slate-900 px-2 py-4 text-center text-xs font-semibold disabled:opacity-50">
                <span className="block text-xl">🎬</span><span className="mt-2 block">Movie Night</span>
              </button>
              <button type="button" disabled={pending} onClick={() => void preset("MORNING_WAKE")} className="rounded-xl border border-slate-700 bg-slate-900 px-2 py-4 text-center text-xs font-semibold disabled:opacity-50">
                <span className="block text-xl">☀️</span><span className="mt-2 block">Morning</span>
              </button>
            </div>
          </section>

          <section className="space-y-3">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Outside & security</h2>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <ControlButton label="Front door lock" value={state.frontDoorLocked ? "Locked" : "Unlocked"} active={state.frontDoorLocked} disabled={pending} onClick={() => void mutate({ frontDoorLocked: !state.frontDoorLocked })} />
              <ControlButton label="Front door" value={state.frontDoorOpen ? "Open" : "Closed"} active={state.frontDoorOpen} disabled={pending} onClick={() => void mutate({ frontDoorOpen: !state.frontDoorOpen })} />
              <ControlButton label="Garage" value={state.garageDoorOpen ? "Open" : "Closed"} active={state.garageDoorOpen} disabled={pending} onClick={() => void mutate({ garageDoorOpen: !state.garageDoorOpen })} />
              <ControlButton label="Porch light" value={state.porchLightOn ? "On" : "Off"} active={state.porchLightOn} disabled={pending} onClick={() => void mutate({ porchLightOn: !state.porchLightOn })} />
              <ControlButton label="Security alarm" value={state.securityAlarmArmed ? "Armed" : "Disarmed"} active={state.securityAlarmArmed} disabled={pending} onClick={() => void mutate({ securityAlarmArmed: !state.securityAlarmArmed })} />
              <button type="button" disabled={pending} onClick={() => void ringDoorbell()} className="flex min-h-16 items-center justify-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-200 disabled:opacity-50">
                🔔 Ring doorbell
              </button>
            </div>
          </section>

          <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Living room</h2>
            <div className="grid grid-cols-2 gap-2">
              <ControlButton label="Main light" value={state.livingRoomLightOn ? "On" : "Off"} active={state.livingRoomLightOn} disabled={pending} onClick={() => void mutate({ livingRoomLightOn: !state.livingRoomLightOn })} />
              <ControlButton label="Ceiling fan" value={state.livingRoomFanOn ? "Spinning" : "Off"} active={state.livingRoomFanOn} disabled={pending} onClick={() => void mutate({ livingRoomFanOn: !state.livingRoomFanOn })} />
            </div>
            <label className="block text-sm text-slate-300">
              <span className="flex justify-between"><span>Light brightness</span><span className="font-mono text-cyan-300">{brightnessDraft.toFixed(2)}×</span></span>
              <input
                type="range"
                min="0.2"
                max="2.5"
                step="0.05"
                value={brightnessDraft}
                disabled={pending}
                onChange={(event) => setBrightnessDraft(Number(event.target.value))}
                onPointerUp={() => void commitBrightness()}
                onKeyUp={() => void commitBrightness()}
                className="mt-3 w-full accent-cyan-400"
              />
              <span className="mt-1 flex justify-between text-xs text-slate-500"><span>Dim</span><span>Bright</span></span>
            </label>
            <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-950 p-3">
              <div><p className="text-sm">Air conditioning</p><p className="text-xs text-slate-500">Temperature setting</p></div>
              <div className="flex items-center gap-3">
                <button type="button" aria-label="Decrease temperature" disabled={pending || state.acTemp <= 16} onClick={() => void mutate({ acTemp: state.acTemp - 1 })} className="h-9 w-9 rounded-lg border border-slate-700 text-lg disabled:opacity-40">−</button>
                <span className="min-w-12 text-center font-mono text-lg text-cyan-300">{state.acTemp}°</span>
                <button type="button" aria-label="Increase temperature" disabled={pending || state.acTemp >= 30} onClick={() => void mutate({ acTemp: state.acTemp + 1 })} className="h-9 w-9 rounded-lg border border-slate-700 text-lg disabled:opacity-40">+</button>
              </div>
            </div>
          </section>

          <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Bedroom & kitchen</h2>
            <div className="grid grid-cols-2 gap-2">
              <ControlButton label="Bedroom light" value={state.bedroomLightOn ? "On" : "Off"} active={state.bedroomLightOn} disabled={pending} onClick={() => void mutate({ bedroomLightOn: !state.bedroomLightOn })} />
              <ControlButton label="Curtains" value={state.bedroomCurtainsOpen ? "Open" : "Closed"} active={state.bedroomCurtainsOpen} disabled={pending} onClick={() => void mutate({ bedroomCurtainsOpen: !state.bedroomCurtainsOpen })} />
              <ControlButton label="Kitchen light" value={state.kitchenLightOn ? "On" : "Off"} active={state.kitchenLightOn} disabled={pending} onClick={() => void mutate({ kitchenLightOn: !state.kitchenLightOn })} />
              <ControlButton label="Day / night" value={state.timeOfDay === "day" ? "Day" : "Night"} active={state.timeOfDay === "day"} disabled={pending} onClick={() => void mutate({ timeOfDay: state.timeOfDay === "day" ? "night" : "day" })} />
            </div>
          </section>
        </>
      )}

      {pending ? <p className="text-xs text-slate-500" aria-live="polite">Saving house changes…</p> : null}
      {feedback ? <p role="status" className="rounded-xl border border-emerald-900 bg-emerald-950/40 p-3 text-sm text-emerald-200">{feedback}</p> : null}
      {error ? <p role="alert" className="rounded-xl border border-rose-900 bg-rose-950/40 p-3 text-sm text-rose-200">{error}</p> : null}
      <p className="text-center text-xs text-slate-600">SmartHouse is a simulated home experience. It does not control physical devices.</p>
    </main>
  );
}
