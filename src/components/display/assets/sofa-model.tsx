"use client";

import { Component, Suspense, useMemo, type ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { Mesh } from "three";

const SOFA_MODEL_PATH = "/models/smarthouse/sofa.glb";

type ModelBoundaryProps = {
  children: ReactNode;
  fallback: ReactNode;
  resetKey: string;
};

type ModelBoundaryState = {
  failed: boolean;
};

class ModelErrorBoundary extends Component<ModelBoundaryProps, ModelBoundaryState> {
  state: ModelBoundaryState = { failed: false };

  static getDerivedStateFromError(): ModelBoundaryState {
    return { failed: true };
  }

  componentDidUpdate(previousProps: ModelBoundaryProps) {
    if (previousProps.resetKey !== this.props.resetKey && this.state.failed) {
      this.setState({ failed: false });
    }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function LoadedSofa() {
  const { scene } = useGLTF(SOFA_MODEL_PATH);
  const model = useMemo(() => {
    const instance = scene.clone(true);
    instance.traverse((object) => {
      if (object instanceof Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    return instance;
  }, [scene]);

  return (
    <group position={[-3.8, 0.2, 0.65]}>
      <primitive object={model} dispose={null} />
    </group>
  );
}

export function SofaModel({
  enabled,
  fallback,
}: {
  enabled: boolean;
  fallback: ReactNode;
}) {
  if (!enabled) return <>{fallback}</>;

  return (
    <ModelErrorBoundary fallback={fallback} resetKey={SOFA_MODEL_PATH}>
      <Suspense fallback={fallback}>
        <LoadedSofa />
      </Suspense>
    </ModelErrorBoundary>
  );
}
