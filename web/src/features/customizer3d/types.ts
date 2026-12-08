export type ComponentSlot =
  | 'FRAME'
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
  stockQty: number;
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
  droneSku: string;
  categorySlug: string;
  maxPayloadG: number;
  compatibleBuildCount: number;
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

export const slots: Record<ComponentSlot, [string, string]> = {
  FRAME: ['Рама', 'Frame'],
  PROPELLER: ['Винты', 'Propellers'],
  MOTOR: ['Моторы', 'Motors'],
  CAMERA_GIMBAL: ['Камера', 'Camera'],
  BATTERY: ['Аккумулятор', 'Battery'],
  LED_KIT: ['Подсветка', 'Lighting'],
  PROP_GUARD: ['Защита винтов', 'Prop guards'],
};
