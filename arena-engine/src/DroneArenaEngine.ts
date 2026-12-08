import * as THREE from 'three';
import { ArenaGameMode, ArenaInputState, ArenaTelemetry, DronePhysicsProfile } from './types';

export class DroneArenaEngine {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly droneGroup: THREE.Group;

  private readonly rings: Array<{ mesh: THREE.Mesh; passed: boolean }> = [];
  private readonly obstacles: THREE.Mesh[] = [];

  private profile: DronePhysicsProfile;
  private mode: ArenaGameMode;
  private input: ArenaInputState = { throttle: 0, yaw: 0, ascend: 0, boost: false };
  private keys = new Set<string>();

  private velocity = new THREE.Vector3();
  private yawAngle = 0;
  private score = 0;
  private checkpointsPassed = 0;
  private battery = 100;
  private startTime = 0;
  private running = false;
  private animFrameId = 0;

  private onTelemetry?: (t: ArenaTelemetry) => void;
  private onFinish?: (t: ArenaTelemetry) => void;

  constructor(
    container: HTMLElement,
    profile: DronePhysicsProfile,
    mode: ArenaGameMode,
    callbacks?: {
      onTelemetry?: (t: ArenaTelemetry) => void;
      onFinish?: (t: ArenaTelemetry) => void;
    }
  ) {
    
    this.profile = profile;
    this.mode = mode;
    this.onTelemetry = callbacks?.onTelemetry;
    this.onFinish = callbacks?.onFinish;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#07090e');
    this.scene.fog = new THREE.FogExp2('#07090e', 0.008);

    const w = container.clientWidth || 800;
    const h = container.clientHeight || 500;
    this.camera = new THREE.PerspectiveCamera(65, w / h, 0.1, 300);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.droneGroup = this.buildDroneMesh();
    this.droneGroup.position.set(0, 3, 0);
    this.scene.add(this.droneGroup);

    this.buildEnvironment();
    this.bindKeyboard();
  }

  private buildDroneMesh(): THREE.Group {
    const group = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.2, 1.1),
      new THREE.MeshStandardMaterial({ color: this.profile.hullColorHex, metalness: 0.7, roughness: 0.3 })
    );
    group.add(hull);

    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.05, 1.14),
      new THREE.MeshStandardMaterial({
        color: this.profile.ledColorHex,
        emissive: this.profile.ledColorHex,
        emissiveIntensity: 2,
      })
    );
    led.position.y = 0.12;
    group.add(led);
    return group;
  }

  private buildEnvironment(): void {
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const dir = new THREE.DirectionalLight(0x00f0ff, 1.2);
    dir.position.set(20, 40, 20);
    this.scene.add(dir);

    const grid = new THREE.GridHelper(300, 60, 0x00f0ff, 0x1e293b);
    this.scene.add(grid);

    const ringCount = this.mode === 'FLIGHT_TEST' ? 4 : 8;
    for (let i = 1; i <= ringCount; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.14, 12, 32),
        new THREE.MeshStandardMaterial({
          color: '#00f0ff',
          emissive: '#00f0ff',
          emissiveIntensity: 1.4,
        })
      );
      const x = Math.sin(i * 0.8) * 14;
      const y = 3.5 + (i % 3) * 2.2;
      const z = -i * 22;
      ring.position.set(x, y, z);
      this.scene.add(ring);
      this.rings.push({ mesh: ring, passed: false });

      if (this.mode === 'OBSTACLE_COURSE' && i % 2 === 0) {
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(2.2, 12, 2.2),
          new THREE.MeshStandardMaterial({ color: '#8b5cf6', emissive: '#8b5cf6', emissiveIntensity: 0.5 })
        );
        pillar.position.set(x + 4.5, 6, z + 8);
        this.scene.add(pillar);
        this.obstacles.push(pillar);
      }
    }
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
  }

  private handleKeyDown = (e: KeyboardEvent) => this.keys.add(e.code);
  private handleKeyUp = (e: KeyboardEvent) => this.keys.delete(e.code);

  public setVirtualInput(next: Partial<ArenaInputState>): void {
    this.input = { ...this.input, ...next };
  }

  public start(): void {
    this.startTime = performance.now();
    this.running = true;
    this.loop(this.startTime);
  }

  public dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.animFrameId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.dispose();
  }

  private loop = (now: number) => {
    if (!this.running) return;
    this.animFrameId = requestAnimationFrame(this.loop);

    const dt = 1 / 60;
    this.updatePhysics(dt);
    this.checkCollisions();

    const elapsedMs = Math.round(now - this.startTime);
    const speedKmh = Math.round(this.velocity.length() * 3.6);

    const telemetry: ArenaTelemetry = {
      speedKmh,
      altitudeM: Number(this.droneGroup.position.y.toFixed(1)),
      elapsedMs,
      score: this.score,
      checkpointsPassed: this.checkpointsPassed,
      totalCheckpoints: this.rings.length,
      batteryPercent: Math.max(0, Number(this.battery.toFixed(1))),
      finished: this.checkpointsPassed >= this.rings.length,
    };

    this.onTelemetry?.(telemetry);

    if (telemetry.finished || this.battery <= 0) {
      this.running = false;
      this.onFinish?.(telemetry);
      return;
    }

    this.renderer.render(this.scene, this.camera);
  };

  private updatePhysics(dt: number): void {
    const throttle = this.keys.has('KeyW') ? 1 : this.keys.has('KeyS') ? -1 : this.input.throttle;
    const yaw = this.keys.has('KeyA') ? 1 : this.keys.has('KeyD') ? -1 : this.input.yaw;
    const ascend = this.keys.has('Space') ? 1 : this.keys.has('ShiftLeft') ? -1 : this.input.ascend;
    const boost = this.keys.has('KeyE') || this.input.boost;

    this.yawAngle += yaw * 2.2 * dt;
    this.droneGroup.rotation.y = this.yawAngle;

    const maxSpeedMs = (this.profile.maxSpeedKmh / 3.6) * (boost ? 1.35 : 1.0);
    const accel = 18 * Math.max(1, this.profile.thrustToWeight * 0.6);

    const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yawAngle);
    this.velocity.addScaledVector(forward, throttle * accel * dt);
    this.velocity.y += ascend * accel * 0.7 * dt;

    // Air drag & clamping
    this.velocity.multiplyScalar(0.96);
    if (this.velocity.length() > maxSpeedMs) {
      this.velocity.setLength(maxSpeedMs);
    }

    this.droneGroup.position.addScaledVector(this.velocity, dt);
    if (this.droneGroup.position.y < 0.8) {
      this.droneGroup.position.y = 0.8;
      this.velocity.y = 0;
    }

    // Battery drain scaled by estimatedFlightTimeMin
    const drainPerSec = 100 / Math.max(60, this.profile.estimatedFlightTimeMin * 60);
    this.battery -= drainPerSec * (boost ? 1.8 : 1.0) * dt;

    // Chase camera
    const camOffset = new THREE.Vector3(0, 2.4, 6.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yawAngle);
    this.camera.position.lerp(this.droneGroup.position.clone().add(camOffset), 0.12);
    this.camera.lookAt(this.droneGroup.position);
  }

  private checkCollisions(): void {
    for (const ring of this.rings) {
      if (!ring.passed && ring.mesh.position.distanceTo(this.droneGroup.position) < 3.0) {
        ring.passed = true;
        this.checkpointsPassed += 1;
        this.score += 250;
        (ring.mesh.material as THREE.MeshStandardMaterial).color.set('#22c55e');
        (ring.mesh.material as THREE.MeshStandardMaterial).emissive.set('#22c55e');
      }
    }

    for (const obs of this.obstacles) {
      if (obs.position.distanceTo(this.droneGroup.position) < 2.2) {
        this.velocity.multiplyScalar(-0.4);
        this.score = Math.max(0, this.score - 50);
      }
    }
  }
}
