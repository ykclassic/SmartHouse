"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { House3DScene } from "@/components/house/house-3d-scene";
import { SignOutButton } from "@/components/auth/sign-out-button";
import type { HouseViewState } from "@/lib/house/types";

type Props = {
  initialState: HouseViewState;
  readOnly?: boolean;
  showScene?: boolean;
  title?: string;
};

type Patch = Partial<Omit<HouseViewState, "sessionId" | "stateVersion" | "updatedAt">>;

function StatusPill({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${active ? "bg-emerald-400/15 text-emerald-300" : "bg-slate-700 text-slate-300"}`}>
      {children}
    </span>
  );
}

export function HouseWorkspace({
  initialState,
  readOnly = false,
  showScene = true,
  title = "Your SmartHouse",
}: Props) {
  const [house, setHouse] = useState(initialState);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  // Keep uncommitted slider values separate from server snapshots so polling cannot overwrite a draft.
  const [brightnessDraft, setBrightnessDraft] = useState<number | null>(null);
  const [temperatureDraft, setTemperatureDraft] = useState<number | null>(null);
  const pollInFlight = useRef(false);

  const refreshHouse = useCallback(async () => {
    if (pollInFlight.current) return;
    pollInFlight.current = true;
    try {
      const response = await fetch("/api/owner/house", { cache: "no-store" });
      if (!response.ok) {
        setConnectionError(response.status === 401 || response.status === 403
          ? "Your session is no longer authorized. Sign in again to refresh this house."
          : "The house service is temporarily unavailable. Showing the last confirmed state.");
        return;
      }
      const payload = (await response.json()) as { house: HouseViewState };
      setConnectionError(null);
      setHouse((current) =>
        payload.house.stateVersion > current.stateVersion ? payload.house : current,
      );
    } catch {
      setConnectionError("Network connection lost. Showing the last confirmed state.");
    } finally {
      pollInFlight.current = false;
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void refreshHouse();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [refreshHouse]);

  async function update(changes: Patch) {
    if (readOnly || pending) return;
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/owner/house", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion: house.stateVersion, changes }),
      });
      const payload = (await response.json()) as { house?: HouseViewState; error?: { message?: string } };
      if (!response.ok || !payload.house) {
        if (response.status === 409) {
          await refreshHouse();
          setError("Another device changed the house. The latest state has been loaded; retry your change.");
        } else {
          setError(payload.error?.message ?? "The house could not be updated.");
        }
        return;
      }
      setHouse(payload.house);
      if (changes.livingRoomBrightness !== undefined) setBrightnessDraft(null);
      if (changes.acTemp !== undefined) setTemperatureDraft(null);
      setConnectionError(null);
      setMessage("House state saved.");
    } catch {
      setError("Network error. The house state was not confirmed.");
    } finally {
      setPending(false);
    }
  }

  async function applyPreset(preset: "AWAY_MODE" | "MOVIE_NIGHT" | "MORNING_WAKE") {
    if (readOnly || pending) return;
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/owner/house", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion: house.stateVersion, preset }),
      });
      const payload = (await response.json()) as { house?: HouseViewState; error?: { message?: string } };
      if (!response.ok || !payload.house) {
        if (response.status === 409) {
          await refreshHouse();
          setError("Another device changed the house. The latest state has been loaded; retry the preset.");
        } else {
          setError(payload.error?.message ?? "The preset could not be applied.");
        }
        return;
      }
      setHouse(payload.house);
      setConnectionError(null);
      setMessage("Preset applied and saved.");
    } catch {
      setError("Network error. The preset was not confirmed.");
    } finally {
      setPending(false);
    }
  }

  function toggle(label: string, value: boolean, key: keyof Patch) {
    return (
      <button
        type="button"
        disabled={readOnly || pending}
        aria-pressed={value}
        onClick={() => void update({ [key]: !value } as Patch)}
        className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-left transition hover:border-cyan-500/60 disabled:cursor-not-allowed disabled:opacity-55"
      >
        <span className="text-sm text-slate-200">{label}</span>
        <StatusPill active={value}>{value ? "On" : "Off"}</StatusPill>
      </button>
    );
  }

  return (
    <main className="min-h-screen bg-[#070d18] px-4 py-6 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.24em] text-cyan-400">SmartHouse · Owner workspace</p>
            <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">{title}</h1>
            <p className="mt-1 text-sm text-slate-400">Your saved house state, controls and 3D view.</p>
          </div>
          <div className="flex items-center gap-3">
            <StatusPill active={!connectionError}>{connectionError ? "Connection issue" : "Connected"}</StatusPill>
            <nav className="flex flex-wrap items-center gap-3 text-sm" aria-label="House navigation">
              <Link href="/owner" className="text-cyan-300 hover:text-cyan-200">Dashboard</Link>
              <Link href="/display" className="text-cyan-300 hover:text-cyan-200">3D display</Link>
              <Link href="/remote" className="text-cyan-300 hover:text-cyan-200">Remote</Link>
            </nav>
            <SignOutButton />
          </div>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-xs text-slate-400">Front door</p>
            <p className="mt-1 font-semibold">{house.frontDoorOpen ? "Open" : house.frontDoorLocked ? "Locked" : "Closed · unlocked"}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-xs text-slate-400">Security alarm</p>
            <p className="mt-1 font-semibold">{house.securityAlarmArmed ? "Armed" : "Disarmed"}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-xs text-slate-400">Indoor target temperature</p>
            <p className="mt-1 font-semibold">{house.acTemp}°C</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-xs text-slate-400">State version</p>
            <p className="mt-1 font-semibold tabular-nums">v{house.stateVersion}</p>
          </div>
        </section>

        {showScene ? (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Live 3D house</h2>
              <span className="text-xs text-slate-500">Drag to rotate · scroll to zoom</span>
            </div>
            <House3DScene state={house} />
            <p className="text-xs text-slate-500">The model reflects saved door, lighting, curtain and day/night state. It is a simulation; no physical devices are connected.</p>
          </section>
        ) : null}

        <section className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">House controls</h2>
              {readOnly ? <StatusPill active={false}>Read only</StatusPill> : <StatusPill active={!pending}>{pending ? "Saving…" : "Ready"}</StatusPill>}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {toggle("Front door open", house.frontDoorOpen, "frontDoorOpen")}
              {toggle("Front door locked", house.frontDoorLocked, "frontDoorLocked")}
              {toggle("Garage door open", house.garageDoorOpen, "garageDoorOpen")}
              {toggle("Security alarm armed", house.securityAlarmArmed, "securityAlarmArmed")}
              {toggle("Porch light", house.porchLightOn, "porchLightOn")}
              {toggle("Living room light", house.livingRoomLightOn, "livingRoomLightOn")}
              {toggle("Living room fan", house.livingRoomFanOn, "livingRoomFanOn")}
              {toggle("Bedroom light", house.bedroomLightOn, "bedroomLightOn")}
              {toggle("Bedroom curtains open", house.bedroomCurtainsOpen, "bedroomCurtainsOpen")}
              {toggle("Kitchen light", house.kitchenLightOn, "kitchenLightOn")}
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <div className="flex items-center justify-between">
                <label htmlFor="brightness" className="text-sm font-medium">Living room brightness</label>
                <span className="text-sm tabular-nums text-slate-300">{Math.round(house.livingRoomBrightness * 100)}%</span>
              </div>
              <input
                id="brightness"
                type="range"
                min="0.2"
                max="2.5"
                step="0.1"
                value={brightnessDraft ?? house.livingRoomBrightness}
                disabled={readOnly || pending}
                onChange={(event) => setBrightnessDraft(Number(event.target.value))}
                onPointerUp={() => {
                  if (brightnessDraft !== null) void update({ livingRoomBrightness: brightnessDraft });
                }}
                onKeyUp={(event) => {
                  if (event.key.startsWith("Arrow") && brightnessDraft !== null) {
                    void update({ livingRoomBrightness: brightnessDraft });
                  }
                }}
                onBlur={() => {
                  if (brightnessDraft !== null && !readOnly && !pending) {
                    void update({ livingRoomBrightness: brightnessDraft });
                  }
                }}
                className="mt-4 w-full accent-cyan-400 disabled:opacity-50"
              />
              <p className="mt-2 text-xs text-slate-500">Range: 20%–250%. Changes are saved when you release the slider.</p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="temperature" className="text-sm font-medium">Air-conditioning target</label>
                <span className="text-sm tabular-nums text-slate-300">{house.acTemp}°C</span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <button type="button" disabled={readOnly || pending || house.acTemp <= 16} onClick={() => void update({ acTemp: house.acTemp - 1 })} className="rounded-lg border border-slate-700 px-4 py-2 disabled:opacity-40">−</button>
                <input id="temperature" type="range" min="16" max="30" step="1" value={temperatureDraft ?? house.acTemp} disabled={readOnly || pending} onChange={(event) => setTemperatureDraft(Number(event.target.value))} onPointerUp={() => { if (temperatureDraft !== null) void update({ acTemp: temperatureDraft }); }} onKeyUp={(event) => { if (event.key.startsWith("Arrow") && temperatureDraft !== null) void update({ acTemp: temperatureDraft }); }} onBlur={() => { if (temperatureDraft !== null && !readOnly && !pending) void update({ acTemp: temperatureDraft }); }} className="w-full accent-cyan-400 disabled:opacity-50" />
                <button type="button" disabled={readOnly || pending || house.acTemp >= 30} onClick={() => void update({ acTemp: house.acTemp + 1 })} className="rounded-lg border border-slate-700 px-4 py-2 disabled:opacity-40">+</button>
              </div>
            </div>
          </div>

          <aside className="space-y-4">
            <h2 className="text-lg font-semibold">House modes</h2>
            <div className="grid gap-2">
              <button type="button" disabled={readOnly || pending} onClick={() => void applyPreset("AWAY_MODE")} className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-left hover:border-cyan-500/60 disabled:opacity-50">
                <span className="block font-medium">Away mode</span>
                <span className="mt-1 block text-sm text-slate-400">Secure the front door, close the garage, switch off selected appliances and arm the alarm.</span>
              </button>
              <button type="button" disabled={readOnly || pending} onClick={() => void applyPreset("MOVIE_NIGHT")} className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-left hover:border-cyan-500/60 disabled:opacity-50">
                <span className="block font-medium">Movie night</span>
                <span className="mt-1 block text-sm text-slate-400">Set night mode, dim the living room and close bedroom curtains.</span>
              </button>
              <button type="button" disabled={readOnly || pending} onClick={() => void applyPreset("MORNING_WAKE")} className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-left hover:border-cyan-500/60 disabled:opacity-50">
                <span className="block font-medium">Morning wake</span>
                <span className="mt-1 block text-sm text-slate-400">Switch to daytime, open curtains and disarm the alarm.</span>
              </button>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <p className="text-sm font-medium">Environment</p>
              <div className="mt-3 flex gap-2">
                <button type="button" disabled={readOnly || pending || house.timeOfDay === "day"} onClick={() => void update({ timeOfDay: "day" })} className={`flex-1 rounded-lg px-3 py-2 text-sm ${house.timeOfDay === "day" ? "bg-cyan-500 text-slate-950" : "border border-slate-700 text-slate-200"} disabled:opacity-50`}>Day</button>
                <button type="button" disabled={readOnly || pending || house.timeOfDay === "night"} onClick={() => void update({ timeOfDay: "night" })} className={`flex-1 rounded-lg px-3 py-2 text-sm ${house.timeOfDay === "night" ? "bg-cyan-500 text-slate-950" : "border border-slate-700 text-slate-200"} disabled:opacity-50`}>Night</button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-xs text-slate-500">
              <p>House ID</p>
              <p className="mt-1 break-all font-mono text-slate-400">{house.sessionId}</p>
              <p className="mt-3">Last saved: {new Date(house.updatedAt).toISOString().replace("T", " ").slice(0, 19)} UTC</p>
              <p className="mt-1">Other open views refresh from the server every 4 seconds.</p>
            </div>
          </aside>
        </section>

        {message ? <p className="rounded-lg border border-emerald-900 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-300" role="status">{message}</p> : null}
        {error ? <p className="rounded-lg border border-rose-900 bg-rose-950/40 px-4 py-3 text-sm text-rose-300" role="alert">{error}</p> : null}
        {connectionError ? <p className="rounded-lg border border-amber-900 bg-amber-950/40 px-4 py-3 text-sm text-amber-300" role="status">{connectionError}</p> : null}
      </div>
    </main>
  );
}
