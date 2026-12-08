export type ComponentSlot =
  | 'PROPELLER'
  | 'MOTOR'
  | 'CAMERA_GIMBAL'
  | 'BATTERY'
  | 'LED_KIT'
  | 'PROP_GUARD';

export type CameraPreset = 'ISO' | 'TOP' | 'BOTTOM' | 'FRONT' | 'SIDE';

export interface CustomizerComponentOption {
  id: string;
  sku: string;
  slot: ComponentSlot;
  name: string;
  priceDelta: number;
  weightG: number;
  thrustG: number;
  batteryMah: number;
  flightTimeDeltaMin: number;
  modelGlbUrl?: string;
  requiredGlbName: string;
}

export interface CompatibilityRule {
  sourceComponentId: string;
  targetComponentId: string;
  ruleType: 'REQUIRES' | 'INCOMPATIBLE';
  reason: string;
}

export interface ColorOption {
  code: string;
  name: string;
  hex: string;
  priceModifier: number;
}

export interface CustomizerSchema {
  droneId: string;
  droneName: string;
  basePrice: number;
  baseWeightG: number;
  baseFlightTimeMin: number;
  baseModelGlbUrl?: string;
  requiredBaseGlbName: string;
  components: CustomizerComponentOption[];
  rules: CompatibilityRule[];
  colors: ColorOption[];
}

export interface CalculatedBuildStats {
  totalPrice: number;
  totalWeightG: number;
  estimatedFlightTimeMin: number;
  thrustToWeight: number;
  compatibilityErrors: string[];
}
