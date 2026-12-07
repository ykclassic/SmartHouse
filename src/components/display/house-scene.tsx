"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { MathUtils, type Group } from "three";

export type HouseSceneState = {
  time_of_day?: "day" | "night";
  front_door_locked?: boolean;
  front_door_open?: boolean;
  garage_door_open?: boolean;
  porch_light_on?: boolean;
  living_room_light_on?: boolean;
  living_room_brightness_milli?: number;
  living_room_fan_on?: boolean;
  bedroom_light_on?: boolean;
  bedroom_curtains_open?: boolean;
  kitchen_light_on?: boolean;
  ac_temp_celsius?: number;
  security_alarm_armed?: boolean;
};

function LightBulb({ position, on, color = "#ffd88a", intensity = 1 }: {
  position: [number, number, number];
  on: boolean;
  color?: string;
  intensity?: number;
}) {
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[0.13, 16, 12]} />
        <meshStandardMaterial
          color={on ? color : "#536174"}
          emissive={on ? color : "#000000"}
          emissiveIntensity={on ? 1.6 * intensity : 0}
        />
      </mesh>
      {on ? <pointLight color={color} intensity={2.1 * intensity} distance={5} decay={2} /> : null}
    </group>
  );
}

function Furniture() {
  return (
    <>
      {/* Living room sofa and coffee table */}
      <group position={[-3.8, 0.2, 0.7]}>
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[2.5, 0.55, 0.95]} />
          <meshStandardMaterial color="#355b70" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.9, -0.36]}>
          <boxGeometry args={[2.5, 0.9, 0.25]} />
          <meshStandardMaterial color="#29495e" roughness={0.9} />
        </mesh>
        {[-0.85, 0, 0.85].map((x) => (
          <mesh key={x} position={[x, 0.91, 0.1]}>
            <boxGeometry args={[0.65, 0.48, 0.13]} />
            <meshStandardMaterial color="#e2b47c" roughness={1} />
          </mesh>
        ))}
      </group>
      <mesh position={[-3.6, 0.42, 2.35]}>
        <boxGeometry args={[1.8, 0.18, 0.85]} />
        <meshStandardMaterial color="#8a6548" roughness={0.75} />
      </mesh>
      <mesh position={[-5.75, 1.55, 0.2]}>
        <boxGeometry args={[0.15, 1.4, 2.2]} />
        <meshStandardMaterial color="#111827" metalness={0.45} roughness={0.25} />
      </mesh>
      {/* Bedroom bed */}
      <group position={[3.35, 0.18, -1.65]}>
        <mesh position={[0, 0.35, 0]}>
          <boxGeometry args={[2.5, 0.42, 2.2]} />
          <meshStandardMaterial color="#dce5ef" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.12, 0]}>
          <boxGeometry args={[2.65, 0.25, 2.35]} />
          <meshStandardMaterial color="#735c4a" roughness={0.8} />
        </mesh>
        {[-0.62, 0.62].map((x) => (
          <mesh key={x} position={[x, 0.62, -0.7]}>
            <boxGeometry args={[0.72, 0.18, 0.52]} />
            <meshStandardMaterial color="#ffffff" roughness={1} />
          </mesh>
        ))}
        <mesh position={[0, 0.59, 0.55]}>
          <boxGeometry args={[2.45, 0.12, 0.95]} />
          <meshStandardMaterial color="#8ca6bd" roughness={1} />
        </mesh>
      </group>
      {/* Kitchen counter and cabinets */}
      <group position={[3.35, 0, 2.4]}>
        <mesh position={[0, 0.55, -0.65]}>
          <boxGeometry args={[4.2, 1.05, 0.7]} />
          <meshStandardMaterial color="#536779" roughness={0.72} />
        </mesh>
        <mesh position={[0, 1.12, -0.65]}>
          <boxGeometry args={[4.35, 0.12, 0.82]} />
          <meshStandardMaterial color="#d4d9dc" metalness={0.12} roughness={0.35} />
        </mesh>
        <mesh position={[-0.9, 1.2, -0.65]}>
          <boxGeometry args={[0.8, 0.06, 0.45]} />
          <meshStandardMaterial color="#8ca6ad" metalness={0.65} roughness={0.2} />
        </mesh>
        <mesh position={[1.25, 1.2, -0.65]}>
          <boxGeometry args={[0.8, 0.05, 0.55]} />
          <meshStandardMaterial color="#222b35" roughness={0.3} />
        </mesh>
      </group>
      {/* Garage car */}
      <group position={[8.6, 0.25, -0.25]}>
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[2.4, 0.55, 1.25]} />
          <meshStandardMaterial color="#d65b4a" metalness={0.35} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.85, -0.08]}>
          <boxGeometry args={[1.25, 0.55, 1.05]} />
          <meshStandardMaterial color="#8fc5d8" metalness={0.35} roughness={0.2} />
        </mesh>
        {[-0.78, 0.78].map((x) => [-0.43, 0.43].map((z) => (
          <mesh key={x + ":" + z} position={[x, 0.18, z]}>
            <cylinderGeometry args={[0.25, 0.25, 0.16, 16]} />
            <meshStandardMaterial color="#151a21" roughness={0.9} />
          </mesh>
        )))}
      </group>
    </>
  );
}

function AnimatedElements({ state }: { state: HouseSceneState }) {
  const frontDoor = useRef<Group | null>(null);
  const garageDoor = useRef<Group | null>(null);
  const fan = useRef<Group | null>(null);
  const leftCurtain = useRef<Group | null>(null);
  const rightCurtain = useRef<Group | null>(null);
  const alarm = useRef<Group | null>(null);

  useFrame((_, delta) => {
    if (frontDoor.current) {
      frontDoor.current.rotation.y = MathUtils.damp(
        frontDoor.current.rotation.y,
        state.front_door_open ? -1.22 : 0,
        5,
        delta,
      );
    }
    if (garageDoor.current) {
      garageDoor.current.position.y = MathUtils.damp(
        garageDoor.current.position.y,
        state.garage_door_open ? 2.6 : 1.15,
        5,
        delta,
      );
    }
    if (fan.current && state.living_room_fan_on) {
      fan.current.rotation.y += delta * 13;
    }
    const curtainOffset = state.bedroom_curtains_open ? 0.82 : 0.48;
    if (leftCurtain.current) {
      leftCurtain.current.position.x = MathUtils.damp(leftCurtain.current.position.x, 3.2 - curtainOffset, 6, delta);
    }
    if (rightCurtain.current) {
      rightCurtain.current.position.x = MathUtils.damp(rightCurtain.current.position.x, 3.2 + curtainOffset, 6, delta);
    }
    if (alarm.current) {
      alarm.current.scale.setScalar(
        state.security_alarm_armed ? 1 + Math.sin(performance.now() / 150) * 0.12 : 1,
      );
    }
  });

  return (
    <>
      {/* Hinged front door */}
      <group ref={frontDoor} position={[-4.85, 0.15, 3.82]}>
        <mesh position={[0.55, 1.08, 0]}>
          <boxGeometry args={[1.1, 2.16, 0.13]} />
          <meshStandardMaterial color="#8a583b" roughness={0.72} />
        </mesh>
        <mesh position={[0.92, 1.08, 0.09]}>
          <sphereGeometry args={[0.07, 12, 12]} />
          <meshStandardMaterial color={state.front_door_locked ? "#d8b56b" : "#79d5bc"} metalness={0.8} roughness={0.2} />
        </mesh>
      </group>
      {/* Lift-up garage panel */}
      <group ref={garageDoor} position={[8.6, 1.15, 2.42]}>
        <mesh>
          <boxGeometry args={[4.6, 2.15, 0.12]} />
          <meshStandardMaterial color="#657a8e" metalness={0.25} roughness={0.55} />
        </mesh>
        {[-0.72, -0.24, 0.24, 0.72].map((y) => (
          <mesh key={y} position={[0, y, 0.08]}>
            <boxGeometry args={[4.4, 0.035, 0.025]} />
            <meshStandardMaterial color="#b7c5d0" metalness={0.4} roughness={0.35} />
          </mesh>
        ))}
      </group>
      {/* Ceiling fan */}
      <group ref={fan} position={[-3.1, 2.75, -0.15]}>
        <mesh>
          <cylinderGeometry args={[0.14, 0.14, 0.18, 16]} />
          <meshStandardMaterial color="#c3ccd5" metalness={0.65} roughness={0.3} />
        </mesh>
        {[0, 1, 2, 3].map((index) => {
          const angle = index * Math.PI / 2;
          return (
            <mesh
              key={index}
              position={[Math.cos(angle) * 0.55, 0, Math.sin(angle) * 0.55]}
              rotation={[0, -angle, 0]}
            >
              <boxGeometry args={[1.1, 0.07, 0.24]} />
              <meshStandardMaterial color="#a9bac8" metalness={0.35} roughness={0.4} />
            </mesh>
          );
        })}
      </group>
      {/* Bedroom curtains */}
      <group ref={leftCurtain} position={[2.72, 1.75, -3.88]}>
        <mesh>
          <boxGeometry args={[0.9, 1.8, 0.08]} />
          <meshStandardMaterial color="#7587b8" roughness={1} />
        </mesh>
      </group>
      <group ref={rightCurtain} position={[3.68, 1.75, -3.88]}>
        <mesh>
          <boxGeometry args={[0.9, 1.8, 0.08]} />
          <meshStandardMaterial color="#7587b8" roughness={1} />
        </mesh>
      </group>
      {/* Security beacon */}
      <group ref={alarm} position={[-5.45, 2.75, 3.4]}>
        <mesh>
          <sphereGeometry args={[0.2, 16, 12]} />
          <meshStandardMaterial
            color={state.security_alarm_armed ? "#ff3333" : "#536174"}
            emissive={state.security_alarm_armed ? "#ff1010" : "#000000"}
            emissiveIntensity={state.security_alarm_armed ? 2 : 0}
          />
        </mesh>
        {state.security_alarm_armed ? <pointLight color="#ff2525" intensity={2.2} distance={4} /> : null}
      </group>
    </>
  );
}

function HouseModel({ state }: { state: HouseSceneState }) {
  const day = state.time_of_day !== "night";
  const brightness = Math.max(0.2, Math.min(2.5, (state.living_room_brightness_milli ?? 1000) / 1000));

  return (
    <>
      <color attach="background" args={[day ? "#a9d5f2" : "#080f25"]} />
      <ambientLight intensity={day ? 0.9 : 0.22} />
      <directionalLight
        position={[7, 12, 6]}
        intensity={day ? 2.2 : 0.28}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.16, 0]} receiveShadow>
        <planeGeometry args={[28, 22]} />
        <meshStandardMaterial color={day ? "#b7c7b0" : "#182b37"} roughness={1} />
      </mesh>
      {/* House foundation and room floors */}
      <mesh position={[0, 0, 0]} receiveShadow>
        <boxGeometry args={[12.4, 0.28, 8.4]} />
        <meshStandardMaterial color="#d8d5cd" roughness={0.9} />
      </mesh>
      <mesh position={[-3, 0.16, 0]} receiveShadow>
        <boxGeometry args={[6, 0.06, 8]} />
        <meshStandardMaterial color="#8c9e9f" roughness={0.85} />
      </mesh>
      <mesh position={[3, 0.16, -2]} receiveShadow>
        <boxGeometry args={[6, 0.06, 4]} />
        <meshStandardMaterial color="#c5a88c" roughness={0.95} />
      </mesh>
      <mesh position={[3, 0.16, 2]} receiveShadow>
        <boxGeometry args={[6, 0.06, 4]} />
        <meshStandardMaterial color="#b9c4c7" roughness={0.9} />
      </mesh>
      {/* Attached garage bay */}
      <mesh position={[8.6, 0, 0]} receiveShadow>
        <boxGeometry args={[5.0, 0.28, 5.2]} />
        <meshStandardMaterial color="#c5cbd0" roughness={0.9} />
      </mesh>
      <mesh position={[8.6, 0.16, 0]} receiveShadow>
        <boxGeometry args={[4.9, 0.06, 5.1]} />
        <meshStandardMaterial color="#aeb9c2" roughness={0.85} />
      </mesh>
      <mesh position={[8.6, 1.55, -2.55]}>
        <boxGeometry args={[5.0, 3.1, 0.18]} />
        <meshStandardMaterial color="#e0e5e8" roughness={0.95} />
      </mesh>
      <mesh position={[11.1, 1.55, 0]}>
        <boxGeometry args={[0.18, 3.1, 5.2]} />
        <meshStandardMaterial color="#e0e5e8" roughness={0.95} />
      </mesh>
      {/* Rear and side walls; front remains open for the dollhouse view */}
      <mesh position={[0, 1.55, -4.12]}>
        <boxGeometry args={[12.4, 3.1, 0.22]} />
        <meshStandardMaterial color="#e7e9e6" roughness={0.95} />
      </mesh>
      <mesh position={[-6.12, 1.55, 0]}>
        <boxGeometry args={[0.22, 3.1, 8.4]} />
        <meshStandardMaterial color="#e7e9e6" roughness={0.95} />
      </mesh>
      <mesh position={[6.12, 1.55, 0]}>
        <boxGeometry args={[0.22, 3.1, 8.4]} />
        <meshStandardMaterial color="#e7e9e6" roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.55, 0]}>
        <boxGeometry args={[0.18, 3.1, 8.2]} />
        <meshStandardMaterial color="#d7dcdf" roughness={0.95} />
      </mesh>
      <mesh position={[3, 1.55, 0]}>
        <boxGeometry args={[6.1, 3.1, 0.16]} />
        <meshStandardMaterial color="#d7dcdf" roughness={0.95} />
      </mesh>
      {/* Windows */}
      <mesh position={[-2.3, 2.05, -4.0]}>
        <boxGeometry args={[2.1, 1.3, 0.08]} />
        <meshStandardMaterial color="#85c8e8" emissive="#317b9b" emissiveIntensity={0.18} metalness={0.2} roughness={0.15} />
      </mesh>
      <mesh position={[3.2, 2.05, -4.0]}>
        <boxGeometry args={[2.1, 1.3, 0.08]} />
        <meshStandardMaterial color="#85c8e8" emissive="#317b9b" emissiveIntensity={0.18} metalness={0.2} roughness={0.15} />
      </mesh>
      <Furniture />
      <AnimatedElements state={state} />
      {/* Room lights */}
      <LightBulb position={[-3.1, 2.7, 0.1]} on={Boolean(state.living_room_light_on)} intensity={brightness} />
      <LightBulb position={[3.2, 2.7, -1.8]} on={Boolean(state.bedroom_light_on)} color="#f5d9a5" />
      <LightBulb position={[3.1, 2.7, 2.1]} on={Boolean(state.kitchen_light_on)} color="#fff0c7" />
      <LightBulb position={[-5.2, 2.7, 3.7]} on={Boolean(state.porch_light_on)} color="#ffd17a" />
      {/* AC / thermostat panel */}
      <group position={[0.12, 2.0, -1.2]}>
        <mesh>
          <boxGeometry args={[0.18, 0.65, 1.05]} />
          <meshStandardMaterial color="#f1f4f6" roughness={0.4} />
        </mesh>
        <Html transform position={[0.11, 0, 0]} distanceFactor={7}>
          <div className="rounded-md border border-slate-400 bg-slate-950/90 px-2 py-1 text-center font-mono text-sm text-cyan-200 shadow-lg">
            {state.ac_temp_celsius ?? 23}°C
          </div>
        </Html>
      </group>
      {/* Porch light and alarm labels */}
      <Html position={[-3, 3.25, 3.9]} center distanceFactor={10}>
        <div className="rounded-full border border-white/20 bg-slate-950/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-white/80">
          SmartHouse
        </div>
      </Html>
      <mesh position={[0, 3.2, -4.12]}>
        <boxGeometry args={[12.3, 0.08, 0.2]} />
        <meshStandardMaterial color="#42556a" metalness={0.25} roughness={0.5} />
      </mesh>
      <OrbitControls
        makeDefault
        target={[1.0, 1.0, 0]}
        minDistance={9}
        maxDistance={28}
        minPolarAngle={0.35}
        maxPolarAngle={1.42}
        enableDamping
        dampingFactor={0.08}
      />
      <Html position={[-3, 0.25, -1.7]} center distanceFactor={8}>
        <div className="pointer-events-none rounded bg-slate-950/65 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/75">
          Living
        </div>
      </Html>
      <Html position={[3, 0.25, -3.2]} center distanceFactor={8}>
        <div className="pointer-events-none rounded bg-slate-950/65 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/75">
          Bedroom
        </div>
      </Html>
      <Html position={[3, 0.25, 3.25]} center distanceFactor={8}>
        <div className="pointer-events-none rounded bg-slate-950/65 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/75">
          Kitchen
        </div>
      </Html>
      <Html position={[8.6, 0.25, 1.95]} center distanceFactor={8}>
        <div className="pointer-events-none rounded bg-slate-950/65 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/75">
          Garage
        </div>
      </Html>
    </>
  );
}

export function HouseScene({ state }: { state: HouseSceneState }) {
  return (
    <div className="relative h-[min(72vh,720px)] min-h-[480px] w-full overflow-hidden rounded-2xl border border-slate-700 bg-slate-950">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [15, 12, 18], fov: 38, near: 0.1, far: 100 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <HouseModel state={state} />
      </Canvas>
      <div className="pointer-events-none absolute bottom-4 left-4 rounded-lg border border-white/15 bg-slate-950/75 px-3 py-2 text-xs text-slate-200 backdrop-blur">
        Drag to rotate · Scroll to zoom
      </div>
      <div className="pointer-events-none absolute right-4 top-4 rounded-lg border border-white/15 bg-slate-950/75 px-3 py-2 text-xs text-slate-200 backdrop-blur">
        {state.time_of_day === "night" ? "Night mode" : "Day mode"}
      </div>
    </div>
  );
}
