import type { UserRole } from '@bms/shared';

const ALL: UserRole[] = ['ADMIN', 'MANAGER', 'BAKER', 'CASHIER'];

export type Section =
  | 'dashboard'
  | 'pos'
  | 'orders'
  | 'dailySales'
  | 'production'
  | 'recipes'
  | 'inventory'
  | 'products'
  | 'suppliers'
  | 'activity'
  | 'staff';

/**
 * Sidebar sections and the roles that may open them. Mirrors the API's
 * role guards so navigation only exposes areas a role can actually use.
 */
export const SECTION_ROLES: Record<Section, UserRole[]> = {
  dashboard: ALL,
  pos: ['ADMIN', 'MANAGER', 'CASHIER'],
  orders: ALL,
  dailySales: ['ADMIN', 'MANAGER'],
  production: ['ADMIN', 'MANAGER', 'BAKER'],
  recipes: ['ADMIN', 'MANAGER', 'BAKER'],
  inventory: ['ADMIN', 'MANAGER', 'BAKER'],
  products: ALL,
  suppliers: ['ADMIN', 'MANAGER'],
  activity: ['ADMIN', 'MANAGER'],
  staff: ['ADMIN', 'MANAGER'],
};

export type Capability =
  | 'createOrder'
  | 'updateOrderStatus'
  | 'issueReceipt'
  | 'manageProduction'
  | 'manageRecipes'
  | 'createIngredient'
  | 'editIngredient'
  | 'adjustStock'
  | 'manageProducts'
  | 'manageCategories'
  | 'manageSuppliers'
  | 'manageStaff'
  | 'viewStaff';

/** In-page actions and the roles allowed to perform them (API @Roles mirror). */
export const CAPABILITIES: Record<Capability, UserRole[]> = {
  createOrder: ['ADMIN', 'MANAGER', 'CASHIER'],
  updateOrderStatus: ['ADMIN', 'MANAGER', 'BAKER', 'CASHIER'],
  issueReceipt: ['ADMIN', 'MANAGER', 'CASHIER'],
  manageProduction: ['ADMIN', 'MANAGER', 'BAKER'],
  manageRecipes: ['ADMIN', 'MANAGER', 'BAKER'],
  createIngredient: ['ADMIN', 'MANAGER'],
  editIngredient: ['ADMIN', 'MANAGER'],
  adjustStock: ['ADMIN', 'MANAGER', 'BAKER'],
  manageProducts: ['ADMIN', 'MANAGER'],
  manageCategories: ['ADMIN', 'MANAGER'],
  manageSuppliers: ['ADMIN', 'MANAGER'],
  manageStaff: ['ADMIN'],
  viewStaff: ['ADMIN', 'MANAGER'],
};

export function canAccessSection(role: UserRole | undefined, section: Section): boolean {
  return role ? SECTION_ROLES[section].includes(role) : false;
}

export function can(role: UserRole | undefined, capability: Capability): boolean {
  return role ? CAPABILITIES[capability].includes(role) : false;
}
