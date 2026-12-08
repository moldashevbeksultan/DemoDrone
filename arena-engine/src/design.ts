// Shared by lightweight catalog drawings and the interactive model.
export type Design = { droneSku?: string; categorySlug?: string; parts?: Record<string, string> };
export function design({ droneSku = '', categorySlug = '', parts = {} }: Design) {
  const seed = Array.from(droneSku).reduce((n, c) => (31 * n + c.charCodeAt(0)) >>> 0, 0);
  const part = (slot: string) => parts[slot]?.split('-').pop() || '';
  // Different silhouettes within each family, shared with the catalog drawings.
  const factoryFrames: Record<string, string> = {
    'DL-LUMA-S': 'LITE',
    'DL-PRISM-8': 'HEX',
    'DL-SPRINT-2': 'LITE',
    'DL-FLUX-R': 'CORE',
    'DL-KITE-3': 'SPORT',
    'DL-ORBIT-X': 'CORE',
    'DL-ATLAS-S': 'CORE',
    'DL-FOUNDRY-M': 'HEX',
    'DL-SPROUT-S': 'LITE',
    'DL-MEADOW-M': 'FOLD',
    'DL-LENS-S': 'FOLD',
    'DL-ARCH-M': 'CORE',
    'DL-POST-S': 'FOLD',
    'DL-PARCEL-L': 'HEX',
    'DL-DOT-S': 'LITE',
    'DL-STUDIO-L': 'CARGO',
  };
  const frame =
    part('FRAME') ||
    factoryFrames[droneSku] ||
    (
      {
        racing: 'SPORT',
        freestyle: 'LITE',
        cinematic: 'FOLD',
        industrial: 'CARGO',
        delivery: 'CARGO',
        agricultural: 'HEX',
        inspection: 'HEX',
      } as Record<string, string>
    )[categorySlug] ||
    'CORE';
  const wide = frame === 'CARGO',
    hex = frame === 'HEX',
    sport = frame === 'SPORT',
    fold = frame === 'FOLD',
    lite = frame === 'LITE';
  const w = (wide ? 0.55 : sport ? 0.27 : lite ? 0.31 : 0.4) * (1 + (seed % 3) * 0.06);
  const z = (sport ? 0.83 : lite ? 0.46 : 0.62) * (1 + ((seed >> 3) % 3) * 0.05);
  const reach = 0.92 + (seed % 5) * 0.035;
  const rotors: [number, number][] = [];
  for (const side of [-1, 1]) {
    rotors.push(
      [side * reach * (sport ? 0.79 : 1), hex ? 1.08 : fold ? 0.64 : 0.82],
      [side * reach * (sport ? 1.18 : 1), hex ? -1.08 : fold ? -0.96 : -0.82],
    );
    if (hex) rotors.push([side * 1.38, 0]);
  }
  const prop = part('PROPELLER'),
    cam = part('CAMERA_GIMBAL'),
    bat = part('BATTERY'),
    guard = part('PROP_GUARD'),
    motor = part('MOTOR'),
    light = part('LED_KIT');
  const blades = prop === 'SILENT' ? 4 : prop === 'TRI' || prop === 'CARBON' ? 3 : 2;
  const bladeWidth = prop === 'WIDE' ? 0.19 : prop === 'CARBON' ? 0.14 : prop === 'SILENT' ? 0.068 : 0.1;
  const cells = bat === 'MAX' ? 3 : bat === 'PLUS' || bat === '6S' ? 2 : 1;
  const accent = ['#55def5', '#ff9962', '#b3ed70', '#bd9aff', '#ffd267', '#70f6cf'][seed % 6];
  return {
    frame,
    wide,
    hex,
    sport,
    fold,
    lite,
    w,
    z,
    rotors,
    prop,
    cam,
    bat,
    guard,
    motor,
    light,
    blades,
    bladeWidth,
    cells,
    accent,
  };
}
