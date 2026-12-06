"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

type HouseState = {
  sessionId: string;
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
  timeOfDay: "day" | "night";
  stateVersion: number;
};

export default function RemotePage() {
  const [sessionId, setSessionId] = useState("");
  const [credential, setCredential] = useState("");
  const [state, setState] = useState<HouseState | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const id = sessionId.trim();
    try {
      const response = await fetch(`/api/session/${id}/controller`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: credential.trim() }),
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? "Unable to authorize this controller.");
      setCredential("");
      await refreshState(id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to authorize this controller.");
    } finally {
      setPending(false);
    }
  }

  async function refreshState(id = state?.sessionId ?? sessionId.trim()) {
    const response = await fetch(`/api/session/${id}/state`, { cache: "no-store" });
    const body = await response.json();
    if (!response.ok) throw new Error(body?.error?.message ?? "Unable to load house state.");
    setState(body.state);
  }

  async function mutate(changes: Record<string, unknown>) {
    if (!state) return;
    setError("");
    setPending(true);
    try {
      const response = await fetch(`/api/session/${state.sessionId}/state`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion: state.stateVersion, changes }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? "House-state mutation failed.");
      setState(body.state);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "House-state mutation failed.");
      await refreshState().catch(() => undefined);
    } finally {
      setPending(false);
    }
  }

  async function preset(presetName: "AWAY_MODE" | "MOVIE_NIGHT" | "MORNING_WAKE") {
    if (!state) return;
    setError("");
    setPending(true);
    try {
      const response = await fetch(`/api/session/${state.sessionId}/presets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion: state.stateVersion, preset: presetName }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? "Preset failed.");
      setState(body.state);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Preset failed.");
      await refreshState().catch(() => undefined);
    } finally {
      setPending(false);
    }
  }

  async function ringDoorbell() {
    if (!state) return;
    setError("");
    setPending(true);
    try {
      const response = await fetch(`/api/session/${state.sessionId}/doorbell`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idempotencyKey: crypto.randomUUID() }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? "Doorbell event failed.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Doorbell event failed.");
    } finally {
      setPending(false);
    }
  }

  async function disconnect() {
    if (!state) return;
    await fetch(`/api/session/${state.sessionId}/controller`, { method: "DELETE" });
    setState(null);
  }

  return (
    <main className="mx-auto min-h-screen max-w-[480px] space-y-6 bg-slate-950 px-5 py-8 text-slate-100">
      <Link className="text-sm text-cyan-400" href="/">← SmartHouse</Link>
      <h1 className="text-2xl font-semibold">Remote controller</h1>
      {!state ? (
        <form onSubmit={connect} className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h2 className="font-medium">Connect an authorized controller</h2>
          <label className="block text-sm text-slate-300">
            House session ID
            <input required value={sessionId} onChange={(event) => setSessionId(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-sm" autoComplete="off" />
          </label>
          <label className="block text-sm text-slate-300">
            Controller credential
            <input required value={credential} onChange={(event) => setCredential(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-sm" autoComplete="off" type="password" />
          </label>
          <button disabled={pending} className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 disabled:opacity-50">{pending ? "Connecting…" : "Connect controller"}</button>
        </form>
      ) : (
        <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-medium">Connected · version {state.stateVersion}</h2>
            <button onClick={() => void disconnect()} className="text-sm text-cyan-400">Disconnect</button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button disabled={pending} onClick={() => void mutate({ porchLightOn: !state.porchLightOn })} className="rounded-lg border border-slate-700 p-3 text-left">Porch light: {state.porchLightOn ? "On" : "Off"}</button>
            <button disabled={pending} onClick={() => void mutate({ livingRoomLightOn: !state.livingRoomLightOn })} className="rounded-lg border border-slate-700 p-3 text-left">Living room: {state.livingRoomLightOn ? "On" : "Off"}</button>
            <button disabled={pending} onClick={() => void mutate({ frontDoorOpen: !state.frontDoorOpen })} className="rounded-lg border border-slate-700 p-3 text-left">Front door: {state.frontDoorOpen ? "Open" : "Closed"}</button>
            <button disabled={pending} onClick={() => void mutate({ garageDoorOpen: !state.garageDoorOpen })} className="rounded-lg border border-slate-700 p-3 text-left">Garage: {state.garageDoorOpen ? "Open" : "Closed"}</button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button disabled={pending} onClick={() => void preset("AWAY_MODE")} className="rounded-lg bg-slate-800 px-3 py-2 text-sm">Away mode</button>
            <button disabled={pending} onClick={() => void preset("MOVIE_NIGHT")} className="rounded-lg bg-slate-800 px-3 py-2 text-sm">Movie night</button>
            <button disabled={pending} onClick={() => void preset("MORNING_WAKE")} className="rounded-lg bg-slate-800 px-3 py-2 text-sm">Morning wake</button>
            <button disabled={pending} onClick={() => void ringDoorbell()} className="rounded-lg bg-slate-800 px-3 py-2 text-sm">Ring doorbell</button>
          </div>
          <button disabled={pending} onClick={() => void refreshState()} className="text-sm text-cyan-400">Refresh state</button>
        </section>
      )}
      {error ? <p role="alert" className="text-sm text-rose-300">{error}</p> : null}
      <p className="text-xs text-slate-500">Controller credentials are held in an HttpOnly cookie after exchange. Every mutation is re-authorized and version-checked on the server.</p>
    </main>
  );
}
