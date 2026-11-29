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
  return Math.round(qty * 10000) / 10000;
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
  const decimals = unit === 'piece' && Number.isInteger(qty) ? 0 : 3;
  return qty.toFixed(decimals);
}
