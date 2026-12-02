import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { RecipesService } from './recipes.service';

describe('RecipesService', () => {
  it('computes batchCostCents and unitCostCents from ingredient costs', async () => {
    const mockPrisma = {
      recipe: {
        findMany: async () => [
          {
            id: 'rec-1',
            yieldQuantity: 10,
            product: { id: 'p-1', name: 'Croissant', sku: 'PRD-1', sellingPriceCents: 425 },
            items: [
              { quantity: '500', ingredient: { avgCostPerUnitCents: '0.2000' } }, // 100 cents
              { quantity: '250', ingredient: { avgCostPerUnitCents: '1.2000' } }, // 300 cents
            ],
          },
        ],
      },
    };

    const service = new RecipesService(mockPrisma as never);
    const result = await service.findAll();

    assert.equal(result[0].batchCostCents, 400);
    assert.equal(result[0].unitCostCents, 40);
  });
});
