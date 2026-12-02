import type { BaseUnit } from './enums';

export type DisplayUnit = 'g' | 'kg' | 'ml' | 'l' | 'pcs';

const UNIT_CONVERSION: Record<DisplayUnit, { baseUnit: BaseUnit; factor: number }> = {
  g: { baseUnit: 'GRAM', factor: 1 },
  kg: { baseUnit: 'GRAM', factor: 1000 },
  ml: { baseUnit: 'MILLILITER', factor: 1 },
  l: { baseUnit: 'MILLILITER', factor: 1000 },
  pcs: { baseUnit: 'PIECE', factor: 1 },
};

/**
 * Convert a quantity from a human-friendly display unit (e.g. kg, l) into its
 * normalized base unit (GRAM, MILLILITER, PIECE).
 */
export function toBaseUnit(
  amount: number,
  displayUnit: DisplayUnit,
): { baseUnit: BaseUnit; baseAmount: number } {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('Quantity must be a non-negative finite number');
  }
  const spec = UNIT_CONVERSION[displayUnit];
  return {
    baseUnit: spec.baseUnit,
    baseAmount: Math.round(amount * spec.factor * 1000) / 1000,
  };
}

/**
 * Format a base-unit quantity for UI display (auto-scaling g -> kg and ml -> l).
 */
export function formatBaseQuantity(amount: number, baseUnit: BaseUnit): string {
  if (baseUnit === 'GRAM') {
    if (Math.abs(amount) >= 1000) {
      return `${Number((amount / 1000).toFixed(2))} kg`;
    }
    return `${Number(amount.toFixed(1))} g`;
  }
  if (baseUnit === 'MILLILITER') {
    if (Math.abs(amount) >= 1000) {
      return `${Number((amount / 1000).toFixed(2))} L`;
    }
    return `${Number(amount.toFixed(1))} ml`;
  }
  return `${Number(amount.toFixed(2))} pcs`;
}

/**
 * Application currency code. The bakery operates in Ugandan Shillings (UGX).
 */
export const CURRENCY_CODE = 'UGX';

/**
 * Format integer cents as a currency string (e.g. 1250 -> "UGX 12.50").
 */
export function formatCents(cents: number, currencyCode = CURRENCY_CODE): string {
  const sign = cents < 0 ? '-' : '';
  const value = Math.abs(cents) / 100;
  return `${sign}${currencyCode} ${value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
