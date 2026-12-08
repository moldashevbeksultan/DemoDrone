import {
  CalculatedBuildStats,
  ColorOption,
  CompatibilityRule,
  CustomizerComponentOption,
  ComponentSlot,
} from './types';

export function calculateBuildStats(
  basePrice: number,
  baseWeightG: number,
  baseFlightTimeMin: number,
  selected: Partial<Record<ComponentSlot, CustomizerComponentOption>>,
  selectedColor: ColorOption | null,
  rules: CompatibilityRule[]
): CalculatedBuildStats {
  const chosenList = Object.values(selected).filter((c): c is CustomizerComponentOption => Boolean(c));

  const componentsPrice = chosenList.reduce((sum, c) => sum + c.priceDelta, 0);
  const colorPrice = selectedColor?.priceModifier ?? 0;
  const totalPrice = Math.max(0, Number((basePrice + componentsPrice + colorPrice).toFixed(2)));

  const componentsWeight = chosenList.reduce((sum, c) => sum + c.weightG, 0);
  const totalWeightG = Math.max(100, baseWeightG + componentsWeight);

  const totalThrust = chosenList.reduce((sum, c) => sum + c.thrustG, 0);
  const thrustToWeight = totalThrust > 0 ? Number((totalThrust / totalWeightG).toFixed(2)) : 2.1;

  const flightDelta = chosenList.reduce((sum, c) => sum + c.flightTimeDeltaMin, 0);
  const weightPenaltyFactor = Math.pow(baseWeightG / totalWeightG, 0.65);
  const estimatedFlightTimeMin = Math.max(
    3,
    Number(((baseFlightTimeMin + flightDelta) * weightPenaltyFactor).toFixed(1))
  );

  const selectedIds = new Set(chosenList.map((c) => c.id));
  const compatibilityErrors: string[] = [];

  for (const rule of rules) {
    if (!selectedIds.has(rule.sourceComponentId)) continue;
    if (rule.ruleType === 'INCOMPATIBLE' && selectedIds.has(rule.targetComponentId)) {
      compatibilityErrors.push(rule.reason);
    }
    if (rule.ruleType === 'REQUIRES' && !selectedIds.has(rule.targetComponentId)) {
      compatibilityErrors.push(rule.reason);
    }
  }

  return {
    totalPrice,
    totalWeightG,
    estimatedFlightTimeMin,
    thrustToWeight,
    compatibilityErrors,
  };
}
