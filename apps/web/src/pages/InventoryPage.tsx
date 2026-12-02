import { Fragment, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { formatBaseQuantity, formatCents, type BaseUnit } from '@bms/shared';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth';
import { can } from '../lib/permissions';

interface StockLot {
  id: string;
  lotCode: string | null;
  quantityRemaining: string;
  unitCostCents: string;
  receivedAt: string;
  expiresAt: string | null;
}

interface Ingredient {
  id: string;
  name: string;
  sku: string;
  baseUnit: BaseUnit;
  currentStock: string;
  reorderLevel: string;
  avgCostPerUnitCents: string;
  supplierId: string | null;
  supplier: { id: string; name: string } | null;
  stockLots: StockLot[];
}

interface Supplier {
  id: string;
  name: string;
}

export function InventoryPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const canAdjust = can(user?.role, 'adjustStock');
  const canEdit = can(user?.role, 'editIngredient');

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [baseUnit, setBaseUnit] = useState<BaseUnit>('GRAM');
  const [reorderLevel, setReorderLevel] = useState('1000');
  const [supplierId, setSupplierId] = useState('');

  const [selectedIng, setSelectedIng] = useState<Ingredient | null>(null);
  const [actionMode, setActionMode] = useState<'RECEIVE' | 'WASTE' | 'EDIT' | null>(null);
  const [qty, setQty] = useState('');
  const [unitCostCents, setUnitCostCents] = useState('0.20');
  const [lotCode, setLotCode] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [reason, setReason] = useState('');

  const [editName, setEditName] = useState('');
  const [editBaseUnit, setEditBaseUnit] = useState<BaseUnit>('GRAM');
  const [editReorderLevel, setEditReorderLevel] = useState('0');
  const [editSupplierId, setEditSupplierId] = useState('');

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmingDeactivateId, setConfirmingDeactivateId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: ingredients = [] } = useQuery({
    queryKey: ['ingredients'],
    queryFn: () => apiFetch<Ingredient[]>('/ingredients'),
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => apiFetch<Supplier[]>('/suppliers'),
  });

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['ingredients'] });
    queryClient.invalidateQueries({ queryKey: ['ingredient-alerts'] });
  }

  const createIngMutation = useMutation({
    mutationFn: () =>
      apiFetch('/ingredients', {
        method: 'POST',
        body: JSON.stringify({
          name,
          sku,
          baseUnit,
          reorderLevel: Number(reorderLevel),
          supplierId: supplierId || undefined,
        }),
      }),
    onSuccess: () => {
      setName('');
      setSku('');
      setSupplierId('');
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Failed'),
  });

  const receiveMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/ingredients/${selectedIng!.id}/receive`, {
        method: 'POST',
        body: JSON.stringify({
          quantity: Number(qty),
          unitCostCents: Number(unitCostCents),
          lotCode: lotCode || undefined,
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
        }),
      }),
    onSuccess: () => {
      closePanel();
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Failed'),
  });

  const wasteMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/ingredients/${selectedIng!.id}/adjust`, {
        method: 'POST',
        body: JSON.stringify({
          type: 'WASTE',
          quantityDelta: -Math.abs(Number(qty)),
          reason: reason || 'Spoilage / waste',
        }),
      }),
    onSuccess: () => {
      closePanel();
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Failed'),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/ingredients/${selectedIng!.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editName,
          baseUnit: editBaseUnit,
          reorderLevel: Number(editReorderLevel),
          supplierId: editSupplierId || null,
        }),
      }),
    onSuccess: () => {
      closePanel();
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Failed'),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/ingredients/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setConfirmingDeactivateId(null);
      setErrorMsg(null);
      invalidate();
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Failed'),
  });

  function closePanel() {
    setSelectedIng(null);
    setActionMode(null);
    setQty('');
    setReason('');
    setErrorMsg(null);
  }

  function openEdit(ing: Ingredient) {
    setSelectedIng(ing);
    setActionMode('EDIT');
    setEditName(ing.name);
    setEditBaseUnit(ing.baseUnit);
    setEditReorderLevel(String(Number(ing.reorderLevel)));
    setEditSupplierId(ing.supplierId ?? '');
    setErrorMsg(null);
  }

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    createIngMutation.mutate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Ingredients & FIFO Lots</h1>
        <p className="mt-1 text-sm text-smoke-500">
          Track raw material stock, expiry lots, deliveries, and spoilage
        </p>
      </div>

      {can(user?.role, 'createIngredient') && (
        <form
          onSubmit={handleCreate}
          className="flex flex-wrap items-end gap-3 rounded-xl border border-smoke-200 bg-white p-4"
        >
          <input
            type="text"
            required
            placeholder="Ingredient name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-w-40 flex-1 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="SKU (e.g. ING-CHOC-01)"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            className="w-44 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          />
          <select
            value={baseUnit}
            onChange={(e) => setBaseUnit(e.target.value as BaseUnit)}
            className="rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          >
            <option value="GRAM">GRAM</option>
            <option value="MILLILITER">MILLILITER</option>
            <option value="PIECE">PIECE</option>
          </select>
          <input
            type="number"
            min="0"
            placeholder="Reorder level"
            value={reorderLevel}
            onChange={(e) => setReorderLevel(e.target.value)}
            className="w-36 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          />
          <select
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            className="w-44 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          >
            <option value="">No supplier</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-lg bg-pink-600 px-4 py-2 text-sm font-medium text-white hover:bg-pink-700"
          >
            Add Ingredient
          </button>
        </form>
      )}

      {errorMsg && !selectedIng && (
        <p className="rounded-lg bg-rose-50 px-4 py-2 text-sm text-rose-700">{errorMsg}</p>
      )}

      {selectedIng && actionMode && (
        <div className="rounded-xl border border-pink-300 bg-pink-50 p-4">
          <p className="text-sm font-semibold text-pink-950">
            {actionMode === 'RECEIVE' && 'Receive Delivery'}
            {actionMode === 'WASTE' && 'Log Waste'}
            {actionMode === 'EDIT' && 'Edit Ingredient'}
            {' · '}
            {selectedIng.name} ({selectedIng.sku})
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            {actionMode === 'EDIT' ? (
              <>
                <input
                  type="text"
                  placeholder="Ingredient name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-48 rounded-lg border border-pink-300 bg-white px-3 py-1.5 text-sm"
                />
                <select
                  value={editBaseUnit}
                  onChange={(e) => setEditBaseUnit(e.target.value as BaseUnit)}
                  className="rounded-lg border border-pink-300 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="GRAM">GRAM</option>
                  <option value="MILLILITER">MILLILITER</option>
                  <option value="PIECE">PIECE</option>
                </select>
                <input
                  type="number"
                  min="0"
                  placeholder="Reorder level"
                  value={editReorderLevel}
                  onChange={(e) => setEditReorderLevel(e.target.value)}
                  className="w-36 rounded-lg border border-pink-300 bg-white px-3 py-1.5 text-sm"
                />
                <select
                  value={editSupplierId}
                  onChange={(e) => setEditSupplierId(e.target.value)}
                  className="w-44 rounded-lg border border-pink-300 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="">No supplier</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => updateMutation.mutate()}
                  disabled={updateMutation.isPending}
                  className="rounded-lg bg-pink-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-pink-700 disabled:opacity-50"
                >
                  Save Changes
                </button>
              </>
            ) : (
              <>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder={`Qty (${selectedIng.baseUnit})`}
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="w-40 rounded-lg border border-pink-300 bg-white px-3 py-1.5 text-sm"
                />
                {actionMode === 'RECEIVE' ? (
                  <>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Unit cost (UGX cents)"
                      value={unitCostCents}
                      onChange={(e) => setUnitCostCents(e.target.value)}
                      className="w-36 rounded-lg border border-pink-300 bg-white px-3 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Lot code"
                      value={lotCode}
                      onChange={(e) => setLotCode(e.target.value)}
                      className="w-32 rounded-lg border border-pink-300 bg-white px-3 py-1.5 text-sm"
                    />
                    <input
                      type="date"
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                      className="rounded-lg border border-pink-300 bg-white px-3 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => receiveMutation.mutate()}
                      className="rounded-lg bg-emerald-700 px-4 py-1.5 text-sm font-medium text-white"
                    >
                      Save Delivery
                    </button>
                  </>
                ) : (
                  <>
                    <input
                      type="text"
                      placeholder="Reason"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="w-56 rounded-lg border border-pink-300 bg-white px-3 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => wasteMutation.mutate()}
                      className="rounded-lg bg-rose-700 px-4 py-1.5 text-sm font-medium text-white"
                    >
                      Confirm Waste
                    </button>
                  </>
                )}
              </>
            )}
            <button
              type="button"
              onClick={closePanel}
              className="rounded-lg border border-smoke-300 bg-white px-3 py-1.5 text-sm"
            >
              Cancel
            </button>
          </div>
          {errorMsg && (
            <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {errorMsg}
            </p>
          )}
        </div>
      )}

      <div className="table-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-smoke-200 bg-smoke-50 text-xs uppercase text-smoke-500">
            <tr>
              <th className="px-4 py-3">Ingredient</th>
              <th className="px-4 py-3">On Hand</th>
              <th className="px-4 py-3">Reorder Min</th>
              <th className="px-4 py-3">Supplier</th>
              <th className="px-4 py-3">Active Lots</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-smoke-100">
            {ingredients.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-smoke-500">
                  No ingredients yet.
                </td>
              </tr>
            )}
            {ingredients.map((ing) => {
              const isLow = Number(ing.currentStock) <= Number(ing.reorderLevel);
              const isExpanded = expandedId === ing.id;
              return (
                <Fragment key={ing.id}>
                  <tr>
                    <td className="px-4 py-3">
                      <p className="font-medium">{ing.name}</p>
                      <p className="text-xs text-smoke-400">{ing.sku}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-semibold ${
                          isLow ? 'text-rose-700' : 'text-smoke-900'
                        }`}
                      >
                        {formatBaseQuantity(Number(ing.currentStock), ing.baseUnit)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-smoke-500">
                      {formatBaseQuantity(Number(ing.reorderLevel), ing.baseUnit)}
                    </td>
                    <td className="px-4 py-3 text-xs text-smoke-600">
                      {ing.supplier?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-smoke-600">
                      {ing.stockLots.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : ing.id)}
                          className="inline-flex items-center gap-1 font-medium text-pink-700 hover:underline"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-3 w-3" />
                          ) : (
                            <ChevronRight className="h-3 w-3" />
                          )}
                          {ing.stockLots.length} lot(s)
                        </button>
                      ) : (
                        '0 lot(s)'
                      )}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      {canAdjust && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setErrorMsg(null);
                              setSelectedIng(ing);
                              setActionMode('RECEIVE');
                            }}
                            className="rounded-lg bg-pink-600 px-2.5 py-1 text-xs font-medium text-white"
                          >
                            + Receive
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setErrorMsg(null);
                              setSelectedIng(ing);
                              setActionMode('WASTE');
                            }}
                            className="rounded-lg border border-smoke-200 px-2.5 py-1 text-xs font-medium text-smoke-700"
                          >
                            Log Waste
                          </button>
                        </>
                      )}
                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(ing)}
                            className="rounded-lg border border-smoke-200 px-2.5 py-1 text-xs font-medium text-smoke-700 hover:bg-smoke-100"
                          >
                            Edit
                          </button>
                          {confirmingDeactivateId === ing.id ? (
                            <>
                              <button
                                type="button"
                                onClick={() => deactivateMutation.mutate(ing.id)}
                                disabled={deactivateMutation.isPending}
                                className="rounded-lg bg-rose-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-800 disabled:opacity-50"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmingDeactivateId(null)}
                                className="rounded-lg border border-smoke-200 px-2.5 py-1 text-xs font-medium text-smoke-700 hover:bg-smoke-100"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setErrorMsg(null);
                                setConfirmingDeactivateId(ing.id);
                              }}
                              className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                            >
                              Deactivate
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                  {isExpanded && ing.stockLots.length > 0 && (
                    <tr key={`${ing.id}-lots`} className="bg-smoke-50">
                      <td colSpan={6} className="px-4 py-3">
                        <p className="mb-2 text-xs font-semibold uppercase text-smoke-500">
                          FIFO lots (oldest expiry first)
                        </p>
                        <table className="w-full text-left text-xs">
                          <thead className="text-smoke-400">
                            <tr>
                              <th className="py-1">Lot code</th>
                              <th className="py-1">Remaining</th>
                              <th className="py-1">Unit cost</th>
                              <th className="py-1">Received</th>
                              <th className="py-1">Expires</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ing.stockLots.map((lot) => {
                              const expiringSoon =
                                lot.expiresAt &&
                                new Date(lot.expiresAt).getTime() - Date.now() <
                                  7 * 24 * 60 * 60 * 1000;
                              return (
                                <tr key={lot.id} className="border-t border-smoke-100">
                                  <td className="py-1.5 font-medium">{lot.lotCode ?? '—'}</td>
                                  <td className="py-1.5">
                                    {formatBaseQuantity(
                                      Number(lot.quantityRemaining),
                                      ing.baseUnit,
                                    )}
                                  </td>
                                  <td className="py-1.5">
                                    {formatCents(Number(lot.unitCostCents))}
                                  </td>
                                  <td className="py-1.5 text-smoke-500">
                                    {new Date(lot.receivedAt).toLocaleDateString()}
                                  </td>
                                  <td
                                    className={`py-1.5 ${
                                      expiringSoon ? 'font-medium text-rose-700' : 'text-smoke-500'
                                    }`}
                                  >
                                    {lot.expiresAt
                                      ? new Date(lot.expiresAt).toLocaleDateString()
                                      : '—'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
