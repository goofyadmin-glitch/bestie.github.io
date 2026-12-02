import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatBaseQuantity, type BaseUnit, type ProductionStatus } from '@bms/shared';
import { apiFetch } from '../lib/api';

interface RecipeSummary {
  id: string;
  yieldQuantity: number;
  product: { id: string; name: string };
}

interface ProductionBatch {
  id: string;
  batchNumber: string;
  multiplier: string;
  plannedQty: number;
  actualQty: number | null;
  wasteQty: number;
  status: ProductionStatus;
  scheduledFor: string;
  recipe: {
    product: { name: string };
    items: Array<{
      quantity: string;
      ingredient: { name: string; baseUnit: BaseUnit };
    }>;
  };
}

export function ProductionPage() {
  const queryClient = useQueryClient();
  const [recipeId, setRecipeId] = useState('');
  const [multiplier, setMultiplier] = useState('1');
  const [scheduledFor, setScheduledFor] = useState(
    new Date().toISOString().slice(0, 16),
  );
  const [completingBatch, setCompletingBatch] = useState<ProductionBatch | null>(null);
  const [actualQty, setActualQty] = useState('');
  const [wasteQty, setWasteQty] = useState('0');
  const [confirmingCancelId, setConfirmingCancelId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: batches = [] } = useQuery({
    queryKey: ['production'],
    queryFn: () => apiFetch<ProductionBatch[]>('/production'),
  });

  const { data: recipes = [] } = useQuery({
    queryKey: ['recipes'],
    queryFn: () => apiFetch<RecipeSummary[]>('/recipes'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/production', {
        method: 'POST',
        body: JSON.stringify({
          recipeId: recipeId || recipes[0]?.id,
          multiplier: Number(multiplier),
          scheduledFor: new Date(scheduledFor).toISOString(),
        }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['production'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Failed'),
  });

  const startMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/production/${id}/start`, { method: 'PATCH' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['production'] }),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/production/${id}/cancel`, { method: 'PATCH' }),
    onSuccess: () => {
      setConfirmingCancelId(null);
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['production'] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Failed'),
  });

  const completeMutation = useMutation({
    mutationFn: () => {
      if (!completingBatch) throw new Error('No batch selected');
      return apiFetch(`/production/${completingBatch.id}/complete`, {
        method: 'PATCH',
        body: JSON.stringify({
          actualQty: Number(actualQty),
          wasteQty: Number(wasteQty) || 0,
        }),
      });
    },
    onSuccess: () => {
      setCompletingBatch(null);
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['production'] });
      queryClient.invalidateQueries({ queryKey: ['ingredients'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Failed'),
  });

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    createMutation.mutate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Production & Bake Sheets</h1>
        <p className="mt-1 text-sm text-smoke-500">
          Schedule batches; completing a batch deducts FIFO ingredients and adds shelf stock
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-smoke-200 bg-white p-4"
      >
        <div className="min-w-48 flex-1">
          <label className="mb-1 block text-xs font-medium text-smoke-600">Recipe</label>
          <select
            value={recipeId || recipes[0]?.id || ''}
            onChange={(e) => setRecipeId(e.target.value)}
            className="w-full rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          >
            {recipes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.product.name} (yield {r.yieldQuantity})
              </option>
            ))}
          </select>
        </div>

        <div className="w-32">
          <label className="mb-1 block text-xs font-medium text-smoke-600">Multiplier</label>
          <input
            type="number"
            min="0.25"
            step="0.25"
            value={multiplier}
            onChange={(e) => setMultiplier(e.target.value)}
            className="w-full rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="w-52">
          <label className="mb-1 block text-xs font-medium text-smoke-600">Scheduled For</label>
          <input
            type="datetime-local"
            value={scheduledFor}
            onChange={(e) => setScheduledFor(e.target.value)}
            className="w-full rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={recipes.length === 0 || createMutation.isPending}
          className="rounded-lg bg-pink-600 px-4 py-2 text-sm font-medium text-white hover:bg-pink-700 disabled:opacity-50"
        >
          Schedule Batch
        </button>
      </form>

      {errorMsg && (
        <p className="rounded-lg bg-rose-50 px-4 py-2 text-sm text-rose-700">{errorMsg}</p>
      )}

      {completingBatch && (
        <div className="rounded-xl border border-pink-300 bg-pink-50 p-4">
          <p className="text-sm font-semibold text-pink-950">
            Complete Batch {completingBatch.batchNumber} ({completingBatch.recipe.product.name})
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-pink-900">
                Actual Baked Qty
              </label>
              <input
                type="number"
                min="0"
                value={actualQty}
                onChange={(e) => setActualQty(e.target.value)}
                className="w-32 rounded-lg border border-pink-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-pink-900">
                Waste Qty
              </label>
              <input
                type="number"
                min="0"
                value={wasteQty}
                onChange={(e) => setWasteQty(e.target.value)}
                className="w-28 rounded-lg border border-pink-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => completeMutation.mutate()}
              className="rounded-lg bg-emerald-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-800"
            >
              Confirm & Deduct Ingredients
            </button>
            <button
              type="button"
              onClick={() => setCompletingBatch(null)}
              className="rounded-lg border border-smoke-300 bg-white px-3 py-1.5 text-sm text-smoke-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {batches.map((batch) => {
          const mult = Number(batch.multiplier);
          return (
            <div
              key={batch.id}
              className="rounded-xl border border-smoke-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {batch.batchNumber} · {batch.recipe.product.name}
                  </p>
                  <p className="text-xs text-smoke-500">
                    Multiplier ×{mult} · Planned: {batch.plannedQty} pcs · Scheduled:{' '}
                    {new Date(batch.scheduledFor).toLocaleString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-smoke-100 px-2.5 py-1 text-xs font-semibold">
                    {batch.status}
                  </span>
                  {batch.status === 'PLANNED' && (
                    <button
                      type="button"
                      onClick={() => startMutation.mutate(batch.id)}
                      className="rounded-lg border border-smoke-300 px-3 py-1 text-xs font-medium hover:bg-smoke-100"
                    >
                      Start Bake
                    </button>
                  )}
                  {(batch.status === 'PLANNED' || batch.status === 'IN_PROGRESS') && (
                    <button
                      type="button"
                      onClick={() => {
                        setCompletingBatch(batch);
                        setActualQty(String(batch.plannedQty));
                        setWasteQty('0');
                      }}
                      className="rounded-lg bg-pink-600 px-3 py-1 text-xs font-medium text-white hover:bg-pink-700"
                    >
                      Complete Batch
                    </button>
                  )}
                  {(batch.status === 'PLANNED' || batch.status === 'IN_PROGRESS') &&
                    (confirmingCancelId === batch.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => cancelMutation.mutate(batch.id)}
                          disabled={cancelMutation.isPending}
                          className="rounded-lg bg-rose-700 px-3 py-1 text-xs font-medium text-white hover:bg-rose-800 disabled:opacity-50"
                        >
                          Confirm cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingCancelId(null)}
                          className="rounded-lg border border-smoke-300 px-3 py-1 text-xs font-medium hover:bg-smoke-100"
                        >
                          Keep
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setConfirmingCancelId(batch.id);
                        }}
                        className="rounded-lg border border-rose-200 px-3 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        Cancel Batch
                      </button>
                    ))}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {batch.recipe.items.map((item, idx) => (
                  <span
                    key={idx}
                    className="rounded-md bg-smoke-50 px-2 py-1 text-xs text-smoke-700"
                  >
                    {item.ingredient.name}:{' '}
                    {formatBaseQuantity(
                      Number(item.quantity) * mult,
                      item.ingredient.baseUnit,
                    )}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
