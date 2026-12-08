import React, { Component, Suspense, useEffect, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, Environment, ContactShadows, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { CameraPreset, ComponentSlot, CustomizerComponentOption } from './types';

interface DroneScene3DProps {
  baseModelGlbUrl?: string;
  requiredBaseGlbName: string;
  hullColorHex: string;
  ledColorHex: string;
  selectedComponents: Partial<Record<ComponentSlot, CustomizerComponentOption>>;
  cameraPreset: CameraPreset;
  zoomTrigger: { delta: number; seq: number };
  onMissingAsset?: (assetName: string) => void;
}

class GlbErrorBoundary extends Component<
  { fallback: React.ReactNode; onErrorAsset?: () => void; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onErrorAsset?.();
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const GlbModelMesh: React.FC<{ url: string; hullColorHex: string }> = ({ url, hullColorHex }) => {
  const { scene } = useGLTF(url);
  useEffect(() => {
    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat && (mesh.name.includes('hull') || mat.name.includes('mat_hull_primary'))) {
          mat.color = new THREE.Color(hullColorHex);
        }
      }
    });
  }, [scene, hullColorHex]);

  return <primitive object={scene} scale={1} />;
};

const ProceduralDroneFallback: React.FC<{
  hullColorHex: string;
  ledColorHex: string;
  hasPropGuards: boolean;
  hasCamera: boolean;
  hasBattery: boolean;
}> = ({ hullColorHex, ledColorHex, hasPropGuards, hasCamera, hasBattery }) => {
  const armPositions: Array<[number, number, number]> = [
    [-0.9, 0, -0.9],
    [0.9, 0, -0.9],
    [-0.9, 0, 0.9],
    [0.9, 0, 0.9],
  ];

  return (
    <group>
      {/* Central Graphite/Custom Hull */}
      <mesh position={[0, 0.05, 0]} castShadow>
        <boxGeometry args={[0.9, 0.22, 1.3]} />
        <meshStandardMaterial color={hullColorHex} metalness={0.65} roughness={0.28} />
      </mesh>

      {/* Neon LED Strip */}
      <mesh position={[0, 0.17, 0]}>
        <boxGeometry args={[0.92, 0.04, 1.32]} />
        <meshStandardMaterial color={ledColorHex} emissive={ledColorHex} emissiveIntensity={2.2} />
      </mesh>

      {/* Arms, Motors & Propellers */}
      {armPositions.map(([x, y, z], idx) => (
        <group key={idx}>
          <mesh position={[x * 0.5, y, z * 0.5]} rotation={[0, idx % 2 === 0 ? Math.PI / 4 : -Math.PI / 4, 0]}>
            <boxGeometry args={[0.1, 0.08, 1.35]} />
            <meshStandardMaterial color="#1f2937" metalness={0.7} roughness={0.35} />
          </mesh>
          {/* Motor */}
          <mesh position={[x, y + 0.1, z]}>
            <cylinderGeometry args={[0.14, 0.14, 0.18, 24]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
          </mesh>
          {/* Propeller */}
          <mesh position={[x, y + 0.22, z]}>
            <boxGeometry args={[0.85, 0.02, 0.09]} />
            <meshStandardMaterial color="#00f0ff" transparent opacity={0.75} />
          </mesh>
          {/* Optional Protective Guard */}
          {hasPropGuards && (
            <mesh position={[x, y + 0.16, z]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.48, 0.025, 12, 32]} />
              <meshStandardMaterial color={ledColorHex} emissive={ledColorHex} emissiveIntensity={0.6} />
            </mesh>
          )}
        </group>
      ))}

      {/* Camera Gimbal */}
      {hasCamera && (
        <group position={[0, -0.18, 0.55]}>
          <mesh>
            <sphereGeometry args={[0.16, 20, 20]} />
            <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.08, 16]} />
            <meshStandardMaterial color="#38bdf8" metalness={0.9} roughness={0.1} />
          </mesh>
        </group>
      )}

      {/* Battery Pack */}
      {hasBattery && (
        <mesh position={[0, 0.24, -0.1]}>
          <boxGeometry args={[0.45, 0.16, 0.72]} />
          <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
        </mesh>
      )}
    </group>
  );
};

const CameraRigController: React.FC<{
  preset: CameraPreset;
  zoomTrigger: { delta: number; seq: number };
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}> = ({ preset, zoomTrigger, controlsRef }) => {
  const { camera } = useThree();

  useEffect(() => {
    const positions: Record<CameraPreset, [number, number, number]> = {
      ISO: [3.2, 2.2, 3.2],
      TOP: [0, 4.5, 0.01],
      BOTTOM: [0, -4.5, 0.01],
      FRONT: [0, 0.5, 4.4],
      SIDE: [4.4, 0.5, 0],
    };
    const [x, y, z] = positions[preset];
    camera.position.set(x, y, z);
    camera.lookAt(0, 0, 0);
    controlsRef.current?.update();
  }, [preset, camera, controlsRef]);

  useEffect(() => {
    if (zoomTrigger.seq === 0) return;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    camera.position.addScaledVector(dir, zoomTrigger.delta);
    controlsRef.current?.update();
  }, [zoomTrigger, camera, controlsRef]);

  return null;
};

export const DroneScene3D: React.FC<DroneScene3DProps> = ({
  baseModelGlbUrl,
  requiredBaseGlbName,
  hullColorHex,
  ledColorHex,
  selectedComponents,
  cameraPreset,
  zoomTrigger,
  onMissingAsset,
}) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const fallbackNode = (
    <ProceduralDroneFallback
      hullColorHex={hullColorHex}
      ledColorHex={ledColorHex}
      hasPropGuards={Boolean(selectedComponents.PROP_GUARD)}
      hasCamera={Boolean(selectedComponents.CAMERA_GIMBAL)}
      hasBattery={Boolean(selectedComponents.BATTERY)}
    />
  );

  return (
    <div style={{ width: '100%', height: '100%', minHeight: 480, borderRadius: 'var(--radius-lg)', overflow: 'hidden', background: 'radial-gradient(circle at center, #131b2e 0%, #07090e 100%)', border: '1px solid var(--border-subtle)' }}>
      <Canvas shadows camera={{ position: [3.2, 2.2, 3.2], fov: 45 }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[5, 8, 5]} intensity={1.4} castShadow />
        <pointLight position={[-4, 2, -4]} intensity={0.8} color="#00f0ff" />

        <Suspense fallback={fallbackNode}>
          {baseModelGlbUrl ? (
            <GlbErrorBoundary
              fallback={fallbackNode}
              onErrorAsset={() => onMissingAsset?.(requiredBaseGlbName)}
            >
              <GlbModelMesh url={baseModelGlbUrl} hullColorHex={hullColorHex} />
            </GlbErrorBoundary>
          ) : (
            fallbackNode
          )}
        </Suspense>

        <ContactShadows position={[0, -0.9, 0]} opacity={0.5} scale={10} blur={2} far={4} />
        <Environment preset="city" />
        <OrbitControls ref={controlsRef} enableDamping dampingFactor={0.08} minDistance={1.8} maxDistance={8} />
        <CameraRigController preset={cameraPreset} zoomTrigger={zoomTrigger} controlsRef={controlsRef} />
      </Canvas>
    </div>
  );
};
