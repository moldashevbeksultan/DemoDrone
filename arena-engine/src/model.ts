import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { design, type Design } from './design';

// Classroom illustrations in normalized scene units. The camera faces +Z.
export function createDrone(profile: Design & { hullColorHex: string; ledColorHex: string }) {
  const d = design(profile),
    group = new T.Group();
  const hull = profile.hullColorHex,
    led = profile.ledColorHex,
    alloy = '#92a8bd',
    dark = '#18253a',
    trim = d.accent;
  const materials = new Map<string, T.MeshStandardMaterial>();
  function mesh(g: T.BufferGeometry, c: string, x: number, y: number, z: number, glow = false) {
    const key = c + glow;
    if (!materials.has(key))
      materials.set(
        key,
        new T.MeshStandardMaterial({
          color: c,
          metalness: 0.28,
          roughness: 0.4,
          emissive: glow ? c : 0,
          emissiveIntensity: 0.75,
        }),
      );
    const m = new T.Mesh(g, materials.get(key));
    m.position.set(x, y, z);
    group.add(m);
    return m;
  }
  const box = (x: number, y: number, z: number, w: number, h: number, l: number, c: string, glow = false) =>
    mesh(new T.BoxGeometry(w, h, l), c, x, y, z, glow);
  const cyl = (x: number, y: number, z: number, r: number, h: number, c: string, n = 20, glow = false) =>
    mesh(new T.CylinderGeometry(r, r, h, n), c, x, y, z, glow);
  const ring = (
    x: number,
    y: number,
    z: number,
    r: number,
    t: number,
    c: string,
    glow = false,
    arc = Math.PI * 2,
  ) => {
    const m = mesh(new T.TorusGeometry(r, t, 6, 36, arc), c, x, y, z, glow);
    m.rotation.x = Math.PI / 2;
    return m;
  };
  const { w, z } = d;
  const sides = d.lite ? 24 : d.sport ? 5 : d.wide ? 8 : 6;
  for (const [y, h, c] of [
    [0, 0.27, hull],
    [0.126, 0.025, led],
    [0.165, 0.055, hull],
  ] as const) {
    const body = mesh(new T.CylinderGeometry(0.95, 1, h, sides), c, 0, y, 0, c === led);
    body.scale.set(w, 1, z);
  }
  for (const s of [-1, 1]) {
    box(s * w * 0.46, 0.202, 0, 0.046, 0.015, z * 1.13, trim);
    if (d.wide || d.hex) {
      box(s * w * 0.72, -0.29, 0, 0.055, 0.4, 0.07, alloy);
      box(s * w * 0.72, -0.48, 0, 0.085, 0.055, z * 1.6, dark);
    }
    if (d.light === 'DUAL') box(s * w * 0.82, 0.04, 0, 0.045, 0.055, z, led, true);
  }
  if (d.light === 'RING') ring(0, 0.21, 0, w * 0.83, 0.027, led, true);
  for (const [i, [x, b]] of d.rotors.entries()) {
    const anchor = d.fold || d.wide ? Math.sign(b) * z * 0.46 : 0;
    const length = Math.hypot(x, b - anchor),
      yaw = Math.atan2(x, b - anchor);
    box(x / 2, 0, (b + anchor) / 2, d.wide ? 0.19 : 0.125, 0.102, length, alloy).rotation.y = yaw;
    box(
      x / 2,
      0.057,
      (b + anchor) / 2,
      0.069,
      0.02,
      length * 0.88,
      d.light ? led : hull,
      !!d.light,
    ).rotation.y = yaw;
    if (profile.parts?.FRAME) {
      box(
        x * 0.72,
        0.065,
        anchor + (b - anchor) * 0.72,
        d.wide ? 0.2 : 0.14,
        0.038,
        0.15,
        trim,
      ).rotation.y = yaw;
    }
    if (d.fold) {
      cyl(x * 0.53, 0.045, anchor + (b - anchor) * 0.53, 0.106, 0.15, dark);
      cyl(x * 0.53, 0.126, anchor + (b - anchor) * 0.53, 0.056, 0.02, trim);
    }
    const r = d.motor === 'LIFT' ? 0.19 : d.motor === 'ECO' ? 0.105 : 0.139;
    const h = d.motor === 'SPORT' ? 0.29 : d.motor === '2306' ? 0.24 : 0.19;
    cyl(x, h / 2 - 0.04, b, r, h, dark, 12);
    cyl(x, h - 0.066, b, r + 0.008, 0.047, d.motor === 'SPORT' ? '#ff7048' : trim);
    const top = h + 0.015;
    if (d.guard) {
      const cage = d.guard === 'CAGE',
        partial = d.guard === 'LITE';
      ring(x, top, b, 0.5, cage ? 0.047 : 0.026, alloy, false, partial ? Math.PI : undefined).rotation.z =
        partial ? (x < 0 ? Math.PI / 2 : -Math.PI / 2) : 0;
      box(x + Math.sign(x) * 0.25, 0.058, b, 0.5, 0.036, 0.04, alloy);
      box(x + Math.sign(x) * 0.5, (top + 0.058) / 2, b, 0.038, top - 0.05, 0.04, alloy);
      if (cage) {
        ring(x, 0.065, b, 0.5, 0.029, trim);
        box(x, 0.065, b, 0.04, 0.03, 1, alloy);
      }
    }
    for (let j = 0; j < d.blades; j++) {
      const a = i * 0.87 + (j * 2 * Math.PI) / d.blades;
      const at = (len: number) => [x + Math.sin(a) * len, top, b + Math.cos(a) * len] as const;
      const blade = mesh(
        new T.SphereGeometry(1, 12, 6),
        d.prop === 'CARBON' ? dark : d.prop === 'BI' ? trim : alloy,
        ...at(0.23),
      );
      blade.scale.set(d.bladeWidth * 0.6, 0.019, 0.238);
      blade.rotation.y = a;
      box(...at(0.395), d.bladeWidth * 0.72, 0.034, 0.046, trim).rotation.y = a;
    }
    cyl(x, top, b, 0.078, 0.085, hull);
    cyl(x, top + 0.045, b, 0.039, 0.015, led, 12, true);
  }
  if (d.bat) {
    const l = d.bat === 'MINI' ? 0.34 : d.bat === '6S' ? 0.55 : 0.69;
    for (let i = 0; i < d.cells; i++) {
      const x = (i - (d.cells - 1) / 2) * 0.16;
      box(x, 0.293, -0.05, 0.152, 0.19, l, dark);
      box(x, 0.39, -0.05, 0.111, 0.009, l * 0.63, d.bat === '6S' ? '#ef9844' : trim);
    }
    box(0, 0.3, -0.05, d.cells * 0.16 + 0.019, 0.205, 0.1, alloy);
  }
  if (d.cam) {
    const y = -0.224,
      pano = d.cam === 'PANO',
      dual = d.cam === '8K',
      zoom = d.cam === 'ZOOM';
    box(0, -0.105, z * 0.76, 0.14, 0.28, 0.16, alloy);
    if (pano) mesh(new T.SphereGeometry(0.224, 20, 14), alloy, 0, y, z);
    else box(0, y, z, dual ? 0.55 : d.cam === 'HD' ? 0.25 : 0.38, dual ? 0.32 : 0.27, 0.25, dark);
    for (const x of dual ? [-0.13, 0.13] : [0]) {
      const r = pano ? 0.15 : dual || d.cam === 'HD' ? 0.091 : 0.123;
      const depth = zoom ? 0.39 : pano ? 0.27 : 0.19;
      for (const [offset, rad, c] of [
        [depth / 2, r, alloy],
        [depth, r * 0.9, dark],
        [depth + 0.025, r * 0.64, '#1977aa'],
        [depth + 0.038, r * 0.32, '#68e8ff'],
      ] as const) {
        cyl(x, y, z + offset, rad, offset === depth / 2 ? depth : 0.026, c).rotation.x = Math.PI / 2;
      }
    }
  }
  // Parts stay rigid in flight. Batch by finish to reduce draw calls on phones.
  const result = new T.Group();
  for (const material of materials.values()) {
    const pieces = group.children.flatMap((node) => {
      if (!(node instanceof T.Mesh) || node.material !== material) return [];
      node.updateMatrix();
      return [node.geometry.applyMatrix4(node.matrix)];
    });
    result.add(new T.Mesh(mergeGeometries(pieces), material));
    pieces.forEach((piece) => piece.dispose());
  }
  return result;
}
