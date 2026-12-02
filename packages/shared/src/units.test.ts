import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { toBaseUnit, formatBaseQuantity, formatCents } from './units';

describe('unit helpers', () => {
  it('converts kg and l to base units', () => {
    assert.deepEqual(toBaseUnit(2.5, 'kg'), { baseUnit: 'GRAM', baseAmount: 2500 });
    assert.deepEqual(toBaseUnit(1.25, 'l'), { baseUnit: 'MILLILITER', baseAmount: 1250 });
    assert.deepEqual(toBaseUnit(12, 'pcs'), { baseUnit: 'PIECE', baseAmount: 12 });
  });

  it('rejects negative quantities', () => {
    assert.throws(() => toBaseUnit(-1, 'g'));
  });

  it('formats base quantities cleanly', () => {
    assert.equal(formatBaseQuantity(2500, 'GRAM'), '2.5 kg');
    assert.equal(formatBaseQuantity(450, 'GRAM'), '450 g');
    assert.equal(formatBaseQuantity(1500, 'MILLILITER'), '1.5 L');
    assert.equal(formatBaseQuantity(24, 'PIECE'), '24 pcs');
  });

  it('formats cents cleanly', () => {
    assert.equal(formatCents(1250), 'UGX 12.50');
    assert.equal(formatCents(-305), '-UGX 3.05');
    assert.equal(formatCents(250000), 'UGX 2,500.00');
  });
});
