"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { Group } from "three";
import type { HouseViewState } from "@/lib/house/types";

function CeilingFan({ running }: { running: boolean }) {
  const blades = useRef<Group>(null!);
  useFrame((_, delta) => {
    if (running && blades.current) blades.current.rotation.y += delta * 5;
  });

  return (
    <group position={[-2.5, 2.78, 0.4]}>
      <mesh>
        <cylinderGeometry args={[0.12, 0.16, 0.18, 16]} />
        <meshStandardMaterial color="#64748b" metalness={0.55} roughness={0.35} />
      </mesh>
      <group ref={blades}>
        {[0, 1, 2].map((index) => (
          <mesh key={index} rotation={[0, (index * Math.PI * 2) / 3, 0]} position={[0, 0.02, 0]}>
            <boxGeometry args={[0.16, 0.045, 1.15]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.55} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function HouseModel({ state }: { state: HouseViewState }) {
  const daylight = state.timeOfDay === "day";
  const roomGlow = daylight ? 0.12 : 0.04;

  return (
    <group>
      <ambientLight intensity={daylight ? 0.72 : 0.22} />
      <directionalLight
        position={[-5, 9, 7]}
        intensity={daylight ? 2.1 : 0.35}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />

      {/* Base and three open-front rooms */}
      <mesh position={[0, -0.16, 0]} receiveShadow>
        <boxGeometry args={[10.4, 0.3, 7.4]} />
        <meshStandardMaterial color="#64748b" roughness={0.82} />
      </mesh>
      <mesh position={[0, 1.55, -3.55]} castShadow receiveShadow>
        <boxGeometry args={[10.2, 3.1, 0.18]} />
        <meshStandardMaterial color="#dbeafe" roughness={0.9} />
      </mesh>
      <mesh position={[-5.05, 1.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.18, 3.1, 7.2]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
      </mesh>
      <mesh position={[5.05, 1.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.18, 3.1, 7.2]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 3.1, 7.1]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.95} />
      </mesh>
      <mesh position={[-2.55, 1.55, -1.65]} castShadow receiveShadow>
        <boxGeometry args={[4.9, 3.1, 0.12]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
      </mesh>

      {/* Living room */}
      <mesh position={[-2.5, 0.45, 1.35]} castShadow>
        <boxGeometry args={[2.6, 0.75, 0.95]} />
        <meshStandardMaterial color="#475569" roughness={0.95} />
      </mesh>
      <mesh position={[-2.5, 0.88, 1.72]} castShadow>
        <boxGeometry args={[2.6, 0.55, 0.22]} />
        <meshStandardMaterial color="#64748b" roughness={0.95} />
      </mesh>
      <mesh position={[-2.45, 0.28, -0.05]} castShadow>
        <boxGeometry args={[1.35, 0.18, 0.8]} />
        <meshStandardMaterial color="#854d0e" roughness={0.65} />
      </mesh>
      <mesh position={[-4.15, 1.45, -3.36]}>
        <boxGeometry args={[1.45, 0.9, 0.08]} />
        <meshStandardMaterial color="#0f172a" emissive="#0ea5e9" emissiveIntensity={0.25} />
      </mesh>
      <CeilingFan running={state.livingRoomFanOn} />

      {/* Kitchen */}
      <mesh position={[-3.75, 0.62, -2.25]} castShadow>
        <boxGeometry args={[1.8, 1.05, 0.85]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.55} />
      </mesh>
      <mesh position={[-3.75, 1.18, -2.25]}>
        <boxGeometry args={[1.9, 0.08, 0.95]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
      </mesh>
      <mesh position={[-1.7, 0.55, -2.4]} castShadow>
        <boxGeometry args={[1.05, 0.9, 0.72]} />
        <meshStandardMaterial color="#a16207" roughness={0.75} />
      </mesh>

      {/* Bedroom */}
      <mesh position={[2.6, 0.38, -2.25]} castShadow>
        <boxGeometry args={[3.5, 0.45, 2.0]} />
        <meshStandardMaterial color="#78350f" roughness={0.9} />
      </mesh>
      <mesh position={[2.6, 0.68, -2.25]} castShadow>
        <boxGeometry args={[3.35, 0.3, 1.88]} />
        <meshStandardMaterial color="#e0e7ff" roughness={0.95} />
      </mesh>
      <mesh position={[2.6, 0.92, -2.9]} castShadow>
        <boxGeometry args={[1.4, 0.22, 0.55]} />
        <meshStandardMaterial color="#c7d2fe" roughness={0.95} />
      </mesh>
      <mesh position={[state.bedroomCurtainsOpen ? 1.85 : 2.25, 1.7, -3.4]}>
        <boxGeometry args={[0.45, 1.9, 0.04]} />
        <meshStandardMaterial color="#1e3a8a" />
      </mesh>
      <mesh position={[state.bedroomCurtainsOpen ? 3.35 : 2.95, 1.7, -3.4]}>
        <boxGeometry args={[0.45, 1.9, 0.04]} />
        <meshStandardMaterial color="#1e3a8a" />
      </mesh>

      {/* Doors and windows */}
      <mesh position={[-4.94, 1.05, 2.25]} castShadow>
        <boxGeometry args={[0.12, 2.1, 1.15]} />
        <meshStandardMaterial color={state.frontDoorOpen ? "#16a34a" : state.frontDoorLocked ? "#7c2d12" : "#b45309"} />
      </mesh>
      <mesh position={[0, 1.25, -3.43]}>
        <boxGeometry args={[1.8, 1.1, 0.04]} />
        <meshStandardMaterial color="#7dd3fc" transparent opacity={0.6} metalness={0.15} roughness={0.2} />
      </mesh>

      {/* Status-driven room lighting */}
      <pointLight
        position={[-2.5, 2.6, 0.4]}
        intensity={state.livingRoomLightOn ? state.livingRoomBrightness * 1.8 : roomGlow}
        color="#fde68a"
        distance={6}
      />
      <pointLight position={[-3.8, 2.6, -2.2]} intensity={state.kitchenLightOn ? 1.6 : roomGlow} color="#fef3c7" distance={5} />
      <pointLight position={[2.6, 2.6, -2.1]} intensity={state.bedroomLightOn ? 1.7 : roomGlow} color="#c7d2fe" distance={5} />
      <pointLight position={[-4.8, 2.3, 2.7]} intensity={state.porchLightOn ? 1.8 : 0.05} color="#fbbf24" distance={4} />

      {/* Garage panel visibly lifts when opened */}
      <mesh position={[-5.12, state.garageDoorOpen ? 2.7 : 0.95, -2.1]}>
        <boxGeometry args={[0.08, 1.8, 1.8]} />
        <meshStandardMaterial color={state.garageDoorOpen ? "#22c55e" : "#475569"} />
      </mesh>
    </group>
  );
}

export function House3DScene({ state }: { state: HouseViewState }) {
  return (
    <div className="h-[360px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 sm:h-[480px]">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [12, 10, 13], fov: 38, near: 0.1, far: 100 }}
      >
        <color attach="background" args={["#0b1220"]} />
        <HouseModel state={state} />
        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.08}
          minDistance={8}
          maxDistance={24}
          maxPolarAngle={Math.PI / 2.05}
          target={[0, 0.8, 0]}
        />
      </Canvas>
    </div>
  );
}
