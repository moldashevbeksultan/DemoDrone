export type Track = 'training-field' | 'neon-canyon';
export type Action = 'forward' | 'back' | 'left' | 'right' | 'up' | 'down' | 'boost';

export function gatePosition(track: Track, index: number): [number, number, number] {
  return track === 'training-field'
    ? [0, 3, -index * 22]
    : [Math.sin(index * 0.8) * 14, 3.5 + (index % 3) * 2.2, -index * 22];
}

export class FlightControls {
  private held = new Map<number, Action>();
  press(pointer: number, action: Action) { this.held.set(pointer, action); }
  release(pointer: number) { this.held.delete(pointer); }
  reset() { this.held.clear(); }
  value() {
    const active = new Set(this.held.values());
    const axis = (a: Action, b: Action) => Number(active.has(a)) - Number(active.has(b));
    return {
      throttle: axis('forward','back'),
      yaw: axis('left','right'),
      ascend: axis('up','down'),
      boost: active.has('boost'),
    };
  }
}

export type StickSide = 'left' | 'right';

export class ThumbSticks {
  private owners = new Map<StickSide, number>();
  private axes = { yaw:0, ascend:0, throttle:0, strafe:0, boost:false };

  press(side: StickSide, pointer: number) {
    if (!this.owners.has(side)) this.owners.set(side,pointer);
  }

  // Coordinates are measured in pad radii. A small dead zone and axis snap
  // let a thumb hold a straight course without pixel-perfect alignment.
  move(pointer: number, x: number, y: number) {
    const distance = Math.hypot(x,y);
    const strength = Math.min(1,Math.max(0,(distance-0.12)/0.88));
    if (Math.abs(x)<Math.abs(y)*0.14) x=0;
    if (Math.abs(y)<Math.abs(x)*0.14) y=0;
    const scale = strength/(Math.hypot(x,y)||1);
    if (this.owners.get('left')===pointer) {
      this.axes.yaw = -x*scale || 0;
      this.axes.ascend = -y*scale || 0;
    }
    if (this.owners.get('right')===pointer) {
      this.axes.strafe = x*scale || 0;
      this.axes.throttle = -y*scale || 0;
    }
  }

  release(pointer: number) {
    this.move(pointer,0,0);
    for (const [side,id] of this.owners) if (id===pointer) this.owners.delete(side);
  }
  toggleBoost() { this.axes.boost = !this.axes.boost; }
  reset() {
    this.owners.clear();
    this.axes = { yaw:0, ascend:0, throttle:0, strafe:0, boost:false };
  }
  value() { return {...this.axes}; }
}
