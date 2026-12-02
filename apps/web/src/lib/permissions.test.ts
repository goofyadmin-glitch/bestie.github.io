import { describe, expect, it } from 'vitest';
import { can, canAccessSection } from './permissions';

describe('permissions', () => {
  it('hides the Counter POS from bakers but not cashiers', () => {
    expect(canAccessSection('BAKER', 'pos')).toBe(false);
    expect(canAccessSection('CASHIER', 'pos')).toBe(true);
  });

  it('restricts staff management to admins', () => {
    expect(can('ADMIN', 'manageStaff')).toBe(true);
    expect(can('MANAGER', 'manageStaff')).toBe(false);
    // Managers can still view the staff section (read-only).
    expect(canAccessSection('MANAGER', 'staff')).toBe(true);
  });

  it('lets admins and managers manage suppliers but not cashiers', () => {
    expect(can('MANAGER', 'manageSuppliers')).toBe(true);
    expect(can('CASHIER', 'manageSuppliers')).toBe(false);
  });

  it('denies everything for an undefined role', () => {
    expect(canAccessSection(undefined, 'dashboard')).toBe(false);
    expect(can(undefined, 'createOrder')).toBe(false);
  });
});
