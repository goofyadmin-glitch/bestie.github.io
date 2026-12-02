export const USER_ROLES = ['ADMIN', 'MANAGER', 'BAKER', 'CASHIER'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const BASE_UNITS = ['GRAM', 'MILLILITER', 'PIECE'] as const;
export type BaseUnit = (typeof BASE_UNITS)[number];

export const STOCK_MOVEMENT_TYPES = [
  'PURCHASE',
  'PRODUCTION_USE',
  'WASTE',
  'ADJUSTMENT',
] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const PRODUCTION_STATUSES = [
  'PLANNED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
] as const;
export type ProductionStatus = (typeof PRODUCTION_STATUSES)[number];

export const ORDER_TYPES = ['POS', 'PRE_ORDER'] as const;
export type OrderType = (typeof ORDER_TYPES)[number];

export const ORDER_STATUSES = [
  'PENDING',
  'IN_KITCHEN',
  'READY',
  'COMPLETED',
  'CANCELLED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ['CASH', 'CARD', 'SPLIT', 'UNPAID'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
