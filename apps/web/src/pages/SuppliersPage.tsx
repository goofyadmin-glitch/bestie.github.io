import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Truck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth';
import { can } from '../lib/permissions';

interface Supplier {
  id: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  notes: string | null;
  _count: { ingredients: number };
}

export function SuppliersPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const canManage = can(user?.role, 'manageSuppliers');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => apiFetch<Supplier[]>('/suppliers'),
  });

  function buildPayload() {
    return {
      name: name.trim(),
      contactName: contactName.trim() || undefined,
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      notes: notes.trim() || undefined,
    };
  }

  function resetForm() {
    setEditingId(null);
    setName('');
    setContactName('');
    setPhone('');
    setEmail('');
    setNotes('');
    setErrorMsg(null);
  }

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/suppliers', { method: 'POST', body: JSON.stringify(buildPayload()) }),
    onSuccess: () => {
      resetForm();
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
    },
    onError: (err) =>
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add supplier'),
  });

  const updateMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/suppliers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(buildPayload()),
      }),
    onSuccess: () => {
      resetForm();
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
    },
    onError: (err) =>
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update supplier'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/suppliers/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setConfirmingId(null);
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
    },
    onError: (err) =>
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete supplier'),
  });

  function startEdit(supplier: Supplier) {
    setConfirmingId(null);
    setEditingId(supplier.id);
    setName(supplier.name);
    setContactName(supplier.contactName ?? '');
    setPhone(supplier.phone ?? '');
    setEmail(supplier.email ?? '');
    setNotes(supplier.notes ?? '');
    setErrorMsg(null);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (editingId) updateMutation.mutate(editingId);
    else createMutation.mutate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Suppliers</h1>
        <p className="mt-1 text-sm text-smoke-500">
          Manage the vendors that deliver ingredients and stock lots
        </p>
      </div>

      {canManage && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-xl border border-smoke-200 bg-white p-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              {editingId ? 'Edit Supplier' : 'Add Supplier'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-smoke-500 hover:underline"
              >
                Cancel edit
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <input
              type="text"
              required
              placeholder="Supplier name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-w-44 flex-1 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Contact person"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              className="w-44 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-36 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-52 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
              className="rounded-lg bg-pink-600 px-4 py-2 text-sm font-medium text-white hover:bg-pink-700 disabled:opacity-50"
            >
              {editingId ? 'Save Changes' : 'Add Supplier'}
            </button>
          </div>
          <input
            type="text"
            placeholder="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          />
          {errorMsg && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{errorMsg}</p>
          )}
        </form>
      )}

      <div className="table-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-smoke-200 bg-smoke-50 text-xs uppercase text-smoke-500">
            <tr>
              <th className="px-4 py-3">Supplier</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Ingredients</th>
              {canManage && <th className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-smoke-100">
            {suppliers.length === 0 ? (
              <tr>
                <td
                  colSpan={canManage ? 6 : 5}
                  className="px-4 py-12 text-center text-sm text-smoke-500"
                >
                  No suppliers yet. Add one to start linking ingredients to vendors.
                </td>
              </tr>
            ) : (
              suppliers.map((supplier) => (
                <tr key={supplier.id}>
                  <td className="px-4 py-3">
                    <p className="inline-flex items-center gap-1.5 font-medium">
                      <Truck className="h-3.5 w-3.5 text-pink-600" />
                      {supplier.name}
                    </p>
                    {supplier.notes && (
                      <p className="text-xs text-smoke-400">{supplier.notes}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-smoke-600">
                    {supplier.contactName ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-smoke-600">
                    {supplier.phone ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-smoke-600">
                    {supplier.email ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-smoke-600">
                    {supplier._count.ingredients}
                  </td>
                  {canManage && (
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      {confirmingId === supplier.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => deleteMutation.mutate(supplier.id)}
                            disabled={deleteMutation.isPending}
                            className="rounded-lg bg-rose-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-800 disabled:opacity-50"
                          >
                            Confirm delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingId(null)}
                            disabled={deleteMutation.isPending}
                            className="rounded-lg border border-smoke-200 px-2.5 py-1 text-xs font-medium text-smoke-700 hover:bg-smoke-100"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => startEdit(supplier)}
                            className="rounded-lg border border-smoke-200 px-2.5 py-1 text-xs font-medium text-smoke-700 hover:bg-smoke-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setErrorMsg(null);
                              resetForm();
                              setConfirmingId(supplier.id);
                            }}
                            className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
