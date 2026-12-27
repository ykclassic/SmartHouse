"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { AdaptiveDpr, Html, OrbitControls } from "@react-three/drei";
import { SofaModel } from "@/components/display/assets/sofa-model";
import {
  BackSide,
  Color,
  MathUtils,
  type AmbientLight,
  type DirectionalLight,
  type Group,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
  type PointLight,
} from "three";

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

type RoomName = "Living room" | "Bedroom" | "Kitchen" | "Garage";

const palette = {
  wall: "#e8e9e5",
  trim: "#9ba9b2",
  floor: "#c9c5b9",
  glass: "#83c7e5",
};

function RoomLight({
  position,
  on,
  brightness = 1,
  color = "#ffdda0",
}: {
  position: [number, number, number];
  on: boolean;
  brightness?: number;
  color?: string;
}) {
  const bulb = useRef<MeshStandardMaterial>(null);
  const lamp = useRef<PointLight>(null);

  useFrame((_, delta) => {
    const target = on ? brightness : 0;
    if (bulb.current) {
      bulb.current.emissiveIntensity = MathUtils.damp(
        bulb.current.emissiveIntensity,
        target * 1.4,
        7,
        delta,
      );
    }
    if (lamp.current) {
      lamp.current.intensity = MathUtils.damp(
        lamp.current.intensity,
        target * 2.1,
        7,
        delta,
      );
    }
  });

  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[0.12, 16, 12]} />
        <meshStandardMaterial
          ref={bulb}
          color={on ? color : "#647184"}
          emissive={color}
          emissiveIntensity={0}
          roughness={0.35}
        />
      </mesh>
      <pointLight ref={lamp} color={color} intensity={0} distance={5} decay={2} />
    </group>
  );
}

function ProceduralSofa() {
  return (
    <group position={[-3.8, 0.2, 0.65]}>
      <mesh position={[0, 0.42, 0]} castShadow>
        <boxGeometry args={[2.55, 0.55, 0.98]} />
        <meshStandardMaterial color="#355b70" roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.88, -0.36]} castShadow>
        <boxGeometry args={[2.55, 0.9, 0.25]} />
        <meshStandardMaterial color="#29495e" roughness={0.9} />
      </mesh>
      {[-0.88, 0, 0.88].map((x) => (
        <mesh key={x} position={[x, 0.9, 0.12]} castShadow>
          <boxGeometry args={[0.68, 0.45, 0.14]} />
          <meshStandardMaterial color="#dfb98e" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function BedroomFurniture() {
  return (
    <group position={[3.35, 0.18, -1.65]}>
      <mesh position={[0, 0.34, 0]} castShadow>
        <boxGeometry args={[2.55, 0.42, 2.25]} />
        <meshStandardMaterial color="#735c4a" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.58, 0]} castShadow>
        <boxGeometry args={[2.42, 0.22, 2.1]} />
        <meshStandardMaterial color="#e7eaf0" roughness={0.98} />
      </mesh>
      {[-0.62, 0.62].map((x) => (
        <mesh key={x} position={[x, 0.74, -0.68]} castShadow>
          <boxGeometry args={[0.72, 0.16, 0.52]} />
          <meshStandardMaterial color="#ffffff" roughness={1} />
        </mesh>
      ))}
      <mesh position={[0, 0.72, 0.55]}>
        <boxGeometry args={[2.35, 0.08, 0.92]} />
        <meshStandardMaterial color="#8ca6bd" roughness={1} />
      </mesh>
    </group>
  );
}

function KitchenFurniture() {
  return (
    <group position={[3.35, 0, 2.4]}>
      <mesh position={[0, 0.55, -0.65]} castShadow>
        <boxGeometry args={[4.2, 1.05, 0.7]} />
        <meshStandardMaterial color="#536779" roughness={0.72} />
      </mesh>
      <mesh position={[0, 1.12, -0.65]} castShadow>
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
  );
}

function GarageCar() {
  return (
    <group position={[8.6, 0.25, -0.25]}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[2.4, 0.55, 1.25]} />
        <meshStandardMaterial color="#bd5548" metalness={0.35} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.85, -0.08]} castShadow>
        <boxGeometry args={[1.25, 0.55, 1.05]} />
        <meshStandardMaterial color="#8fc5d8" metalness={0.35} roughness={0.2} />
      </mesh>
      {[-0.78, 0.78].map((x) =>
        [-0.43, 0.43].map((z) => (
          <mesh key={x + ":" + z} position={[x, 0.18, z]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.25, 0.25, 0.16, 18]} />
            <meshStandardMaterial color="#151a21" roughness={0.9} />
          </mesh>
        )),
      )}
    </group>
  );
}

function CeilingFan({ running }: { running: boolean }) {
  const fan = useRef<Group>(null);
  const speed = useRef(0);

  useFrame((_, delta) => {
    speed.current = MathUtils.damp(speed.current, running ? 12 : 0, 2.4, delta);
    if (fan.current) fan.current.rotation.y += speed.current * delta;
  });

  return (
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
  );
}

function GarageDoor({ open }: { open: boolean }) {
  const door = useRef<Group>(null);

  useFrame((_, delta) => {
    if (!door.current) return;
    const target = open ? 2.55 : 0;
    door.current.children.forEach((panel, index) => {
      const stagger = open ? index * 0.045 : (3 - index) * 0.045;
      const panelTarget = index * 0.54 + (open ? target - stagger : 0);
      panel.position.y = MathUtils.damp(panel.position.y, panelTarget, 4.5, delta);
      panel.rotation.x = MathUtils.damp(
        panel.rotation.x,
        open && index >= 2 ? -0.12 * (index - 1) : 0,
        4,
        delta,
      );
    });
  });

  return (
    <group ref={door} position={[8.6, 0, 2.42]}>
      {[0, 1, 2, 3].map((index) => (
        <group key={index} position={[0, index * 0.54, 0]}>
          <mesh castShadow>
            <boxGeometry args={[4.55, 0.51, 0.12]} />
            <meshStandardMaterial color="#657a8e" metalness={0.25} roughness={0.55} />
          </mesh>
          <mesh position={[0, 0, 0.075]}>
            <boxGeometry args={[4.35, 0.025, 0.025]} />
            <meshStandardMaterial color="#c4d0d8" metalness={0.4} roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function MovingCurtains({ open }: { open: boolean }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);

  useFrame((_, delta) => {
    const spread = open ? 1.0 : 0.48;
    if (left.current) {
      left.current.position.x = MathUtils.damp(left.current.position.x, 3.2 - spread, 5, delta);
    }
    if (right.current) {
      right.current.position.x = MathUtils.damp(right.current.position.x, 3.2 + spread, 5, delta);
    }
  });

  return (
    <>
      <group ref={left} position={[2.72, 1.75, -3.88]}>
        <mesh castShadow>
          <boxGeometry args={[0.9, 1.8, 0.08]} />
          <meshStandardMaterial color="#7587b8" roughness={1} />
        </mesh>
      </group>
      <group ref={right} position={[3.68, 1.75, -3.88]}>
        <mesh castShadow>
          <boxGeometry args={[0.9, 1.8, 0.08]} />
          <meshStandardMaterial color="#7587b8" roughness={1} />
        </mesh>
      </group>
    </>
  );
}

function AnimatedDevices({
  state,
  doorbellEventId,
}: {
  state: HouseSceneState;
  doorbellEventId?: string | null;
}) {
  const frontDoor = useRef<Group>(null);
  const lock = useRef<Group>(null);
  const alarm = useRef<Group>(null);
  const porchFlash = useRef(0);
  const lastDoorbell = useRef<string | null>(null);
  const porchMaterial = useRef<MeshStandardMaterial>(null);

  useFrame((_, delta) => {
    if (frontDoor.current) {
      frontDoor.current.rotation.y = MathUtils.damp(
        frontDoor.current.rotation.y,
        state.front_door_open ? -1.22 : 0,
        4.5,
        delta,
      );
    }
    if (lock.current) {
      const target = state.front_door_locked ? 0 : -0.32;
      lock.current.rotation.z = MathUtils.damp(lock.current.rotation.z, target, 6, delta);
    }
    if (alarm.current) {
      const pulse = state.security_alarm_armed ? 1 + Math.sin(performance.now() / 150) * 0.12 : 1;
      alarm.current.scale.setScalar(pulse);
    }
    if (doorbellEventId && doorbellEventId !== lastDoorbell.current) {
      lastDoorbell.current = doorbellEventId;
      porchFlash.current = 1.15;
    }
    porchFlash.current = Math.max(0, porchFlash.current - delta * 2.8);
    if (porchMaterial.current) {
      porchMaterial.current.emissiveIntensity = Math.max(
        state.porch_light_on ? 1.5 : 0,
        porchFlash.current,
      );
    }
  });

  return (
    <>
      <group ref={frontDoor} position={[-4.85, 0.15, 3.82]}>
        <mesh position={[0.55, 1.08, 0]} castShadow>
          <boxGeometry args={[1.1, 2.16, 0.13]} />
          <meshStandardMaterial color="#8a583b" roughness={0.72} />
        </mesh>
        <group ref={lock} position={[0.91, 1.08, 0.11]}>
          <mesh>
            <boxGeometry args={[0.12, 0.22, 0.08]} />
            <meshStandardMaterial
              color={state.front_door_locked ? "#d8b56b" : "#79d5bc"}
              metalness={0.8}
              roughness={0.2}
            />
          </mesh>
        </group>
      </group>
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
      <group position={[-5.2, 2.7, 3.7]}>
        <mesh>
          <sphereGeometry args={[0.13, 16, 12]} />
          <meshStandardMaterial
            ref={porchMaterial}
            color={state.porch_light_on ? "#ffd17a" : "#647184"}
            emissive="#ffd17a"
            emissiveIntensity={0}
          />
        </mesh>
      </group>
    </>
  );
}

function HouseStructure() {
  return (
    <>
      <mesh position={[0, 0, 0]} receiveShadow castShadow>
        <boxGeometry args={[12.4, 0.28, 8.4]} />
        <meshStandardMaterial color={palette.floor} roughness={0.9} />
      </mesh>
      <mesh position={[-3, 0.16, 0]} receiveShadow>
        <boxGeometry args={[6, 0.06, 8]} />
        <meshStandardMaterial color="#899b9d" roughness={0.85} />
      </mesh>
      <mesh position={[3, 0.16, -2]} receiveShadow>
        <boxGeometry args={[6, 0.06, 4]} />
        <meshStandardMaterial color="#c5a88c" roughness={0.95} />
      </mesh>
      <mesh position={[3, 0.16, 2]} receiveShadow>
        <boxGeometry args={[6, 0.06, 4]} />
        <meshStandardMaterial color="#b9c4c7" roughness={0.9} />
      </mesh>
      <mesh position={[8.6, 0, 0]} receiveShadow>
        <boxGeometry args={[5, 0.28, 5.2]} />
        <meshStandardMaterial color="#c5cbd0" roughness={0.9} />
      </mesh>
      <mesh position={[8.6, 0.16, 0]} receiveShadow>
        <boxGeometry args={[4.9, 0.06, 5.1]} />
        <meshStandardMaterial color="#aeb9c2" roughness={0.85} />
      </mesh>
      {/* Rear and side walls; the open front and open roof form the cutaway. */}
      <mesh position={[0, 1.55, -4.12]} castShadow>
        <boxGeometry args={[12.4, 3.1, 0.22]} />
        <meshStandardMaterial color={palette.wall} roughness={0.95} />
      </mesh>
      <mesh position={[-6.12, 1.55, 0]} castShadow>
        <boxGeometry args={[0.22, 3.1, 8.4]} />
        <meshStandardMaterial color={palette.wall} roughness={0.95} />
      </mesh>
      <mesh position={[6.12, 1.55, 0]} castShadow>
        <boxGeometry args={[0.22, 3.1, 8.4]} />
        <meshStandardMaterial color={palette.wall} roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.55, 0]} castShadow>
        <boxGeometry args={[0.18, 3.1, 8.2]} />
        <meshStandardMaterial color={palette.trim} roughness={0.95} />
      </mesh>
      <mesh position={[3, 1.55, 0]} castShadow>
        <boxGeometry args={[6.1, 3.1, 0.16]} />
        <meshStandardMaterial color={palette.trim} roughness={0.95} />
      </mesh>
      {/* Garage side and rear walls */}
      <mesh position={[8.6, 1.55, -2.55]} castShadow>
        <boxGeometry args={[5, 3.1, 0.18]} />
        <meshStandardMaterial color={palette.wall} roughness={0.95} />
      </mesh>
      <mesh position={[11.1, 1.55, 0]} castShadow>
        <boxGeometry args={[0.18, 3.1, 5.2]} />
        <meshStandardMaterial color={palette.wall} roughness={0.95} />
      </mesh>
      {/* Glazed windows */}
      {[-2.3, 3.2].map((x) => (
        <group key={x} position={[x, 2.05, -4.0]}>
          <mesh>
            <boxGeometry args={[2.1, 1.3, 0.08]} />
            <meshStandardMaterial
              color={palette.glass}
              emissive="#317b9b"
              emissiveIntensity={0.18}
              metalness={0.2}
              roughness={0.15}
            />
          </mesh>
          <mesh position={[0, 0, 0.055]}>
            <boxGeometry args={[0.06, 1.3, 0.04]} />
            <meshStandardMaterial color="#d7e0e5" metalness={0.2} roughness={0.4} />
          </mesh>
        </group>
      ))}
      {/* Front porch step and roofline trim */}
      <mesh position={[-4.8, -0.03, 4.45]} receiveShadow>
        <boxGeometry args={[3.2, 0.18, 1.15]} />
        <meshStandardMaterial color="#b9b8b0" roughness={0.95} />
      </mesh>
      <mesh position={[0, 3.2, -4.12]}>
        <boxGeometry args={[12.4, 0.12, 0.24]} />
        <meshStandardMaterial color="#42556a" metalness={0.25} roughness={0.5} />
      </mesh>
    </>
  );
}

function HouseModel({
  state,
  doorbellEventId,
  onSelectRoom,
}: {
  state: HouseSceneState;
  doorbellEventId?: string | null;
  onSelectRoom: (room: RoomName) => void;
}) {
  const day = state.time_of_day !== "night";
  const brightness = MathUtils.clamp((state.living_room_brightness_milli ?? 1000) / 1000, 0.2, 2.5);
  const temperature = MathUtils.clamp(state.ac_temp_celsius ?? 23, 16, 30);

  const skyMaterial = useRef<MeshBasicMaterial>(null);
  const targetSceneColor = useRef<Color>(new Color("#a9d5f2"));
  const targetGroundColor = useRef<Color>(new Color("#b7c7b0"));
  const groundMaterial = useRef<MeshStandardMaterial>(null);
  const ambient = useRef<AmbientLight>(null);
  const sun = useRef<DirectionalLight>(null);
  useEffect(() => {
    targetSceneColor.current.set(day ? "#a9d5f2" : "#080f25");
    targetGroundColor.current.set(day ? "#b7c7b0" : "#182b37");
  }, [day]);

  useFrame((_, delta) => {
    if (skyMaterial.current) {
      skyMaterial.current.color.lerp(targetSceneColor.current, 1 - Math.exp(-delta * 1.4));
    }
    if (groundMaterial.current) {
      groundMaterial.current.color.lerp(targetGroundColor.current, 1 - Math.exp(-delta * 1.4));
    }
    if (ambient.current) {
      ambient.current.intensity = MathUtils.damp(ambient.current.intensity, day ? 0.95 : 0.24, 2, delta);
    }
    if (sun.current) {
      sun.current.intensity = MathUtils.damp(sun.current.intensity, day ? 2.0 : 0.22, 2, delta);
    }
  });

  return (
    <>
      <ambientLight ref={ambient} intensity={0.95} />
      <directionalLight
        ref={sun}
        position={[7, 12, 6]}
        intensity={2}
        castShadow
        shadow-mapSize-width={768}
        shadow-mapSize-height={768}
      />
      <mesh renderOrder={-1000}>
        <sphereGeometry args={[45, 24, 16]} />
        <meshBasicMaterial ref={skyMaterial} color="#a9d5f2" side={BackSide} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.17, 0]} receiveShadow>
        <planeGeometry args={[32, 26]} />
        <meshStandardMaterial ref={groundMaterial} color="#b7c7b0" roughness={1} />
      </mesh>
      <HouseStructure />
      <SofaModel
        enabled={process.env.NEXT_PUBLIC_SMARTHOUSE_SOFA_GLB_ENABLED === "true"}
        fallback={<ProceduralSofa />}
      />
      <mesh position={[-3.6, 0.42, 2.35]} castShadow>
        <boxGeometry args={[1.8, 0.18, 0.85]} />
        <meshStandardMaterial color="#8a6548" roughness={0.75} />
      </mesh>
      <mesh position={[-5.75, 1.55, 0.2]} castShadow>
        <boxGeometry args={[0.15, 1.4, 2.2]} />
        <meshStandardMaterial color="#111827" metalness={0.45} roughness={0.25} />
      </mesh>
      <BedroomFurniture />
      <KitchenFurniture />
      <GarageCar />
      <GarageDoor open={Boolean(state.garage_door_open)} />
      <MovingCurtains open={state.bedroom_curtains_open !== false} />
      <CeilingFan running={Boolean(state.living_room_fan_on)} />
      <AnimatedDevices state={state} doorbellEventId={doorbellEventId} />
      <RoomLight position={[-3.1, 2.7, 0.1]} on={Boolean(state.living_room_light_on)} brightness={brightness} />
      <RoomLight position={[3.2, 2.7, -1.8]} on={Boolean(state.bedroom_light_on)} color="#f5d9a5" />
      <RoomLight position={[3.1, 2.7, 2.1]} on={Boolean(state.kitchen_light_on)} color="#fff0c7" />
      <RoomLight position={[-5.2, 2.7, 3.7]} on={Boolean(state.porch_light_on)} color="#ffd17a" />
      {/* AC unit and a temperature-coloured status strip. */}
      <group position={[0.12, 2.0, -1.2]}>
        <mesh castShadow>
          <boxGeometry args={[0.2, 0.65, 1.05]} />
          <meshStandardMaterial color="#f1f4f6" roughness={0.4} />
        </mesh>
        <mesh position={[0.12, 0.03, 0]}>
          <boxGeometry args={[0.025, 0.3, 0.62]} />
          <meshStandardMaterial
            color={temperature <= 21 ? "#53bce9" : temperature >= 27 ? "#ed9460" : "#8ac8c0"}
            emissive={temperature <= 21 ? "#168ac7" : temperature >= 27 ? "#c95b28" : "#2c9186"}
            emissiveIntensity={0.8}
          />
        </mesh>
        <Html transform position={[0.16, 0.48, 0]} distanceFactor={7}>
          <div className="rounded-md border border-slate-400 bg-slate-950/90 px-2 py-1 text-center font-mono text-sm text-cyan-200 shadow-lg">
            {temperature}°C
          </div>
        </Html>
      </group>
      <Html position={[-3, 3.35, 3.9]} center distanceFactor={10}>
        <div className="rounded-full border border-white/20 bg-slate-950/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-white/80">
          SmartHouse
        </div>
      </Html>
      <Html position={[-3, 0.24, -1.7]} center distanceFactor={8}>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onSelectRoom("Living room");
          }}
          className="rounded bg-slate-950/75 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/85"
        >
          Living room
        </button>
      </Html>
      <Html position={[3, 0.24, -3.2]} center distanceFactor={8}>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onSelectRoom("Bedroom");
          }}
          className="rounded bg-slate-950/75 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/85"
        >
          Bedroom
        </button>
      </Html>
      <Html position={[3, 0.24, 3.25]} center distanceFactor={8}>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onSelectRoom("Kitchen");
          }}
          className="rounded bg-slate-950/75 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/85"
        >
          Kitchen
        </button>
      </Html>
      <Html position={[8.6, 0.24, 1.95]} center distanceFactor={8}>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onSelectRoom("Garage");
          }}
          className="rounded bg-slate-950/75 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/85"
        >
          Garage
        </button>
      </Html>
      <OrbitControls
        makeDefault
        target={[1, 1, 0]}
        minDistance={9}
        maxDistance={28}
        minPolarAngle={0.32}
        maxPolarAngle={Math.PI / 2 - 0.04}
        enableDamping
        dampingFactor={0.08}
        maxAzimuthAngle={Math.PI * 0.82}
        minAzimuthAngle={-Math.PI * 0.82}
      />
    </>
  );
}

export function HouseScene({
  state,
  doorbellEventId,
}: {
  state: HouseSceneState;
  doorbellEventId?: string | null;
}) {
  const [selectedRoom, setSelectedRoom] = useState<RoomName | null>(null);

  return (
    <section className="relative h-screen min-h-[480px] w-full overflow-hidden bg-[#0b1422]">
      <Canvas
        shadows
        dpr={[0.8, 1.5]}
        performance={{ min: 0.5, max: 1, debounce: 250 }}
        camera={{ position: [12, 10, 14], fov: 38, near: 0.1, far: 100 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.setClearColor(state.time_of_day === "night" ? "#080f25" : "#a9d5f2");
        }}
      >
        <AdaptiveDpr pixelated />
        <HouseModel
          state={state}
          doorbellEventId={doorbellEventId}
          onSelectRoom={setSelectedRoom}
        />
      </Canvas>
      <div className="pointer-events-none absolute bottom-4 left-4 rounded-lg border border-white/15 bg-slate-950/75 px-3 py-2 text-xs text-slate-200 backdrop-blur">
        Drag to rotate · Scroll to zoom
      </div>
      <div className="pointer-events-none absolute right-4 top-4 rounded-lg border border-white/15 bg-slate-950/75 px-3 py-2 text-xs text-slate-200 backdrop-blur">
        {state.time_of_day === "night" ? "Night environment" : "Day environment"}
      </div>
      {selectedRoom ? (
        <div className="absolute bottom-4 right-4 flex items-center gap-3 rounded-lg border border-cyan-900/70 bg-slate-950/90 px-3 py-2 text-xs text-cyan-100 shadow-xl">
          <span>{selectedRoom} selected</span>
          <button
            type="button"
            onClick={() => setSelectedRoom(null)}
            className="rounded px-2 py-1 text-slate-300 hover:bg-white/10"
            aria-label="Clear selected room"
          >
            Close
          </button>
        </div>
      ) : null}
    </section>
  );
}
