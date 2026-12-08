import React, { Component, Suspense, useEffect, useRef, useMemo } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { CameraPreset, ComponentSlot, CustomizerComponentOption } from './types';

import { createDrone } from '../../../../arena-engine/src/model';
interface DroneScene3DProps {
  droneSku: string;
  categorySlug: string;
  baseModelGlbUrl?: string;
  requiredBaseGlbName: string;
  hullColorHex: string;
  ledColorHex: string;
  selectedComponents: Partial<Record<ComponentSlot, CustomizerComponentOption>>;
  cameraPreset: CameraPreset;
  zoomTrigger: { delta: number; seq: number };
  onContextLost: () => void;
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

function Assembly({ profile }: { profile: Parameters<typeof createDrone>[0] }) {
  const model = useMemo(() => createDrone(profile), [profile]);
  useEffect(
    () => () => {
      model.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          node.geometry.dispose();
          node.material.dispose();
        }
      });
    },
    [model],
  );
  return <primitive object={model} />;
}

const CameraRigController: React.FC<{
  preset: CameraPreset;
  zoomTrigger: { delta: number; seq: number };
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}> = ({ preset, zoomTrigger, controlsRef }) => {
  const { camera, size, invalidate } = useThree();

  useEffect(() => {
    const positions: Record<CameraPreset, [number, number, number]> = {
      ISO: [2.45, 3.25, 3.95],
      TOP: [0, 4.5, 0.01],
      BOTTOM: [0, -4.5, 0.01],
      FRONT: [0, 0.5, 4.4],
      SIDE: [4.4, 0.5, 0],
    };
    const [x, y, z] = positions[preset];
    camera.position.set(x, y, z).multiplyScalar(Math.max(1, size.height / size.width));
    invalidate();
    camera.lookAt(0, 0, 0);
    controlsRef.current?.update();
  }, [preset, camera, controlsRef, size.width, size.height, invalidate]);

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
  droneSku,
  categorySlug,
  baseModelGlbUrl,
  requiredBaseGlbName,
  hullColorHex,
  ledColorHex,
  selectedComponents,
  cameraPreset,
  zoomTrigger,
  onMissingAsset,
  onContextLost,
}) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const partsKey = JSON.stringify(
    Object.fromEntries(Object.entries(selectedComponents).map(([k, v]) => [k, v?.sku])),
  );
  const profile = useMemo(
    () => ({ droneSku, categorySlug, hullColorHex, ledColorHex, parts: JSON.parse(partsKey) }),
    [droneSku, categorySlug, hullColorHex, ledColorHex, partsKey],
  );
  const fallbackNode = <Assembly profile={profile} />;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        borderRadius: 'var(--radius-lg)',
        overflow: 'hidden',
        background: 'radial-gradient(circle at center, #344460 0%, #0a1120 100%)',
        border: '1px solid var(--border-subtle)',
      }}
    >
      <Canvas
        onCreated={({ gl }) =>
          gl.domElement.addEventListener('webglcontextlost', onContextLost, { once: true })
        }
        dpr={[1, 1.5]}
        frameloop="demand"
        camera={{ position: [3.2, 2.2, 3.2], fov: 45 }}
      >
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

        <hemisphereLight intensity={1.9} groundColor="#586280" />
        <directionalLight position={[-4, 2, -3]} intensity={3} color="#72ddff" />
        <OrbitControls
          ref={controlsRef}
          enableDamping
          dampingFactor={0.08}
          minDistance={1.8}
          enablePan={false}
          maxDistance={16}
        />
        <CameraRigController preset={cameraPreset} zoomTrigger={zoomTrigger} controlsRef={controlsRef} />
      </Canvas>
    </div>
  );
};
