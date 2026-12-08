export type ArenaGameMode = 'RACING' | 'OBSTACLE_COURSE' | 'TIME_CHALLENGE' | 'FLIGHT_TEST';

export interface DronePhysicsProfile {
  maxSpeedKmh: number;
  thrustToWeight: number;
  totalWeightG: number;
  estimatedFlightTimeMin: number;
  hullColorHex: string;
  ledColorHex: string;
}

export interface ArenaTelemetry {
  speedKmh: number;
  altitudeM: number;
  elapsedMs: number;
  score: number;
  checkpointsPassed: number;
  totalCheckpoints: number;
  batteryPercent: number;
  finished: boolean;
}

export interface ArenaInputState {
  throttle: number; // -1..1
  yaw: number;      // -1..1
  ascend: number;   // -1..1
  boost: boolean;
}
