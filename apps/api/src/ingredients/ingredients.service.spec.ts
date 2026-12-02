import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { StockMovementType } from '@prisma/client';
import { IngredientsService } from './ingredients.service';

describe('IngredientsService FIFO deduction', () => {
  it('deducts from earliest expiring lot first and carries remainder to next lot', async () => {
    const updatedLots: Array<{ id: string; decrement: number }> = [];
    const movements: Array<{ lotId?: string; delta: number }> = [];

    const mockTx = {
      ingredient: {
        findUnique: async () => ({ id: 'ing-1', name: 'Butter', currentStock: '500' }),
        update: async () => ({ id: 'ing-1', currentStock: '200' }),
      },
      stockLot: {
        findMany: async () => [
          { id: 'lot-1', quantityRemaining: '200' },
          { id: 'lot-2', quantityRemaining: '300' },
        ],
        update: async (args: { where: { id: string }; data: { quantityRemaining: { decrement: number } } }) => {
          updatedLots.push({ id: args.where.id, decrement: args.data.quantityRemaining.decrement });
        },
      },
      stockMovement: {
        create: async (args: { data: { stockLotId?: string; quantityDelta: number } }) => {
          movements.push({ lotId: args.data.stockLotId, delta: args.data.quantityDelta });
        },
      },
    };

    const service = new IngredientsService({} as never);
    await service.deductFromLotsTx(
      mockTx as never,
      'ing-1',
      300,
      StockMovementType.PRODUCTION_USE,
      'Batch 1',
      'batch-1',
      'user-1',
    );

    assert.deepEqual(updatedLots, [
      { id: 'lot-1', decrement: 200 },
      { id: 'lot-2', decrement: 100 },
    ]);
    assert.deepEqual(movements, [
      { lotId: 'lot-1', delta: -200 },
      { lotId: 'lot-2', delta: -100 },
    ]);
  });

  it('rejects deduction when stock is insufficient', async () => {
    const mockTx = {
      ingredient: {
        findUnique: async () => ({ id: 'ing-1', name: 'Butter', currentStock: '100' }),
      },
    };

    const service = new IngredientsService({} as never);
    await assert.rejects(
      () =>
        service.deductFromLotsTx(
          mockTx as never,
          'ing-1',
          250,
          StockMovementType.PRODUCTION_USE,
          'Batch 1',
        ),
      /Insufficient stock for Butter/,
    );
  });
});
