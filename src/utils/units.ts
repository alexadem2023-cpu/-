import {InventoryItem, InventoryUnit, RecipeItem} from '../types/models';

export function getCompatibleUnits(baseUnit: InventoryUnit): InventoryUnit[] {
  if (baseUnit === 'kg' || baseUnit === 'g') return ['g', 'kg'];
  if (baseUnit === 'L' || baseUnit === 'ml') return ['ml', 'L'];
  return ['piece'];
}

export function getDefaultRecipeUnit(baseUnit: InventoryUnit): InventoryUnit {
  if (baseUnit === 'kg') return 'g';
  if (baseUnit === 'L') return 'ml';
  return baseUnit;
}

/**
 * Converts a quantity from `fromUnit` into `toUnit`.
 */
export function convertUnit(
  quantity: number,
  fromUnit: InventoryUnit,
  toUnit: InventoryUnit
): number {
  if (fromUnit === toUnit) return quantity;

  if (fromUnit === 'g' && toUnit === 'kg') return quantity / 1000;
  if (fromUnit === 'kg' && toUnit === 'g') return quantity * 1000;

  if (fromUnit === 'ml' && toUnit === 'L') return quantity / 1000;
  if (fromUnit === 'L' && toUnit === 'ml') return quantity * 1000;

  return quantity;
}

export function roundQty(qty: number): number {
  return Math.round(qty * 1000000) / 1000000;
}

export function roundTND(amount: number): number {
  return Math.round(amount * 1000) / 1000;
}

export function calculateRecipeCost(
  recipe: RecipeItem[],
  inventoryMap: Map<string, InventoryItem>
): number {
  let total = 0;
  for (const entry of recipe) {
    const item = inventoryMap.get(entry.itemId);
    if (!item) continue;
    const inStockUnit = convertUnit(entry.quantity, entry.unit, item.unit);
    total += inStockUnit * item.unitCost;
  }
  return roundTND(total);
}

export function getTodayDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatQty(qty: number, unit: InventoryUnit): string {
  if (unit === 'piece' && Number.isInteger(qty)) {
    return qty.toFixed(0);
  }
  if (Math.abs(qty * 1000 - Math.round(qty * 1000)) > 0.01) {
    return Number(qty.toFixed(4)).toString();
  }
  return qty.toFixed(3);
}

/**
 * Computes per-serving recipe entry from a batch yield (e.g. 1 kg -> 80 coffees = 12.5 g/coffee).
 */
export function calculateYieldPerServing(
  batchQty: number,
  batchUnit: InventoryUnit,
  servingsCount: number,
  stockUnit: InventoryUnit
): {quantity: number; unit: InventoryUnit} {
  const safeBatch = Math.max(0, Number(batchQty) || 0);
  const safeServings = Math.max(0, Number(servingsCount) || 0);
  const targetUnit = getDefaultRecipeUnit(stockUnit);

  if (safeBatch <= 0 || safeServings <= 0) {
    return {quantity: 0, unit: targetUnit};
  }

  const totalInTarget = convertUnit(safeBatch, batchUnit, targetUnit);
  const perServingInTarget = totalInTarget / safeServings;

  // Keep target unit (g/ml/piece) unless value is cleanly better in stockUnit
  const rounded = roundQty(perServingInTarget);
  if (rounded <= 0) {
    return {quantity: roundQty(safeBatch / safeServings), unit: batchUnit};
  }
  return {quantity: rounded, unit: targetUnit};
}

/**
 * Attempts to infer a clean batch yield (e.g. 12.5 g -> 1 kg = 80 servings, or 0.02 piece -> 1 piece = 50 servings).
 */
export function inferYieldFromServing(
  quantity: number,
  recipeUnit: InventoryUnit,
  stockUnit: InventoryUnit
): {batchQty: number; batchUnit: InventoryUnit; servingsCount: number} | null {
  if (!Number.isFinite(quantity) || quantity <= 0) return null;

  const inStockUnit = convertUnit(quantity, recipeUnit, stockUnit);
  if (inStockUnit > 0 && inStockUnit <= 1) {
    const rawServings = 1 / inStockUnit;
    const rounded = Math.round(rawServings);
    if (rounded >= 2 && Math.abs(rawServings - rounded) < 0.02) {
      return {
        batchQty: 1,
        batchUnit: stockUnit,
        servingsCount: rounded,
      };
    }
  }

  if (recipeUnit !== stockUnit && quantity > 0 && quantity <= 1) {
    const rawServings = 1 / quantity;
    const rounded = Math.round(rawServings);
    if (rounded >= 2 && Math.abs(rawServings - rounded) < 0.02) {
      return {
        batchQty: 1,
        batchUnit: recipeUnit,
        servingsCount: rounded,
      };
    }
  }

  return null;
}

