import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatBaseQuantity, formatCents, type BaseUnit } from '@bms/shared';
import { apiFetch } from '../lib/api';

interface Recipe {
  id: string;
  yieldQuantity: number;
  prepMinutes: number;
  bakeMinutes: number;
  instructions: string | null;
  batchCostCents: number;
  unitCostCents: number;
  product: { id: string; name: string; sku: string; sellingPriceCents: number };
  items: Array<{
    id: string;
    quantity: string;
    ingredient: { id: string; name: string; baseUnit: BaseUnit };
  }>;
}

interface Product {
  id: string;
  name: string;
}

interface Ingredient {
  id: string;
  name: string;
  baseUnit: BaseUnit;
}

export function RecipesPage() {
  const queryClient = useQueryClient();
  const [productId, setProductId] = useState('');
  const [yieldQuantity, setYieldQuantity] = useState('12');
  const [prepMinutes, setPrepMinutes] = useState('30');
  const [bakeMinutes, setBakeMinutes] = useState('20');
  const [instructions, setInstructions] = useState('');
  const [rows, setRows] = useState<Array<{ ingredientId: string; quantity: string }>>([
    { ingredientId: '', quantity: '' },
  ]);

  const { data: recipes = [] } = useQuery({
    queryKey: ['recipes'],
    queryFn: () => apiFetch<Recipe[]>('/recipes'),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => apiFetch<Product[]>('/products'),
  });

  const { data: ingredients = [] } = useQuery({
    queryKey: ['ingredients'],
    queryFn: () => apiFetch<Ingredient[]>('/ingredients'),
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const targetProductId = productId || products[0]?.id;
      return apiFetch(`/recipes/product/${targetProductId}`, {
        method: 'PUT',
        body: JSON.stringify({
          yieldQuantity: Number(yieldQuantity),
          prepMinutes: Number(prepMinutes) || 0,
          bakeMinutes: Number(bakeMinutes) || 0,
          instructions: instructions || undefined,
          items: rows
            .filter((r) => (r.ingredientId || ingredients[0]?.id) && Number(r.quantity) > 0)
            .map((r) => ({
              ingredientId: r.ingredientId || ingredients[0]?.id,
              quantity: Number(r.quantity),
            })),
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recipes'] });
    },
  });

  function handleSave(e: FormEvent) {
    e.preventDefault();
    saveMutation.mutate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Recipes & Costing (BOM)</h1>
        <p className="mt-1 text-sm text-smoke-500">
          Define ingredient bills of materials and monitor batch & unit food costs
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-xl border border-smoke-200 bg-white p-5"
      >
        <h2 className="text-sm font-semibold">Create / Update Product Recipe</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <select
            value={productId || products[0]?.id || ''}
            onChange={(e) => setProductId(e.target.value)}
            className="rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="1"
            placeholder="Yield qty"
            value={yieldQuantity}
            onChange={(e) => setYieldQuantity(e.target.value)}
            className="rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min="0"
            placeholder="Prep (min)"
            value={prepMinutes}
            onChange={(e) => setPrepMinutes(e.target.value)}
            className="rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min="0"
            placeholder="Bake (min)"
            value={bakeMinutes}
            onChange={(e) => setBakeMinutes(e.target.value)}
            className="rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-2">
          {rows.map((row, idx) => (
            <div key={idx} className="flex gap-2">
              <select
                value={row.ingredientId || ingredients[0]?.id || ''}
                onChange={(e) =>
                  setRows((prev) =>
                    prev.map((r, i) =>
                      i === idx ? { ...r, ingredientId: e.target.value } : r,
                    ),
                  )
                }
                className="flex-1 rounded-lg border border-smoke-300 px-3 py-1.5 text-sm"
              >
                {ingredients.map((ing) => (
                  <option key={ing.id} value={ing.id}>
                    {ing.name} ({ing.baseUnit})
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="Base unit qty"
                value={row.quantity}
                onChange={(e) =>
                  setRows((prev) =>
                    prev.map((r, i) =>
                      i === idx ? { ...r, quantity: e.target.value } : r,
                    ),
                  )
                }
                className="w-40 rounded-lg border border-smoke-300 px-3 py-1.5 text-sm"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() => setRows((prev) => [...prev, { ingredientId: '', quantity: '' }])}
            className="text-xs font-medium text-pink-700 hover:underline"
          >
            + Add Ingredient Row
          </button>
        </div>

        <input
          type="text"
          placeholder="Baking instructions (optional)"
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          className="w-full rounded-lg border border-smoke-300 px-3 py-2 text-sm"
        />

        <button
          type="submit"
          disabled={saveMutation.isPending}
          className="rounded-lg bg-pink-600 px-4 py-2 text-sm font-medium text-white hover:bg-pink-700"
        >
          Save Recipe
        </button>
      </form>

      <div className="grid gap-4 md:grid-cols-2">
        {recipes.map((recipe) => {
          const margin =
            recipe.product.sellingPriceCents > 0
              ? Math.round(
                  ((recipe.product.sellingPriceCents - recipe.unitCostCents) /
                    recipe.product.sellingPriceCents) *
                    100,
                )
              : 0;
          return (
            <div
              key={recipe.id}
              className="rounded-xl border border-smoke-200 bg-white p-5"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-smoke-900">{recipe.product.name}</h3>
                  <p className="text-xs text-smoke-500">
                    Yield: {recipe.yieldQuantity} pcs · Prep {recipe.prepMinutes}m · Bake{' '}
                    {recipe.bakeMinutes}m
                  </p>
                </div>
                <div className="text-right text-xs">
                  <p className="font-semibold text-smoke-900">
                    Unit cost: {formatCents(recipe.unitCostCents)}
                  </p>
                  <p className="text-emerald-700">
                    Sell: {formatCents(recipe.product.sellingPriceCents)} ({margin}% margin)
                  </p>
                </div>
              </div>

              <ul className="mt-3 space-y-1 border-t border-smoke-100 pt-3 text-xs text-smoke-700">
                {recipe.items.map((item) => (
                  <li key={item.id} className="flex justify-between">
                    <span>{item.ingredient.name}</span>
                    <span className="font-medium">
                      {formatBaseQuantity(
                        Number(item.quantity),
                        item.ingredient.baseUnit,
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
