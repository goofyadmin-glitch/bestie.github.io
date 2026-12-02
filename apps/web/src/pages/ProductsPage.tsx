import { useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatCents } from '@bms/shared';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth';
import { can } from '../lib/permissions';

interface Category {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

interface Product {
  id: string;
  name: string;
  sku: string;
  sellingPriceCents: number;
  currentStock: number;
  isActive: boolean;
  category: { id: string; name: string };
}

function priceToCents(amount: string): number {
  const [wholePart = '0', fractionalPart = ''] = amount.trim().split('.');
  const centsPart = fractionalPart.padEnd(2, '0').slice(0, 2);
  return Number(wholePart || '0') * 100 + Number(centsPart || '0');
}

export function ProductsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const canManage = can(user?.role, 'manageProducts');
  const formRef = useRef<HTMLFormElement>(null);

  const [showCategories, setShowCategories] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [priceAmount, setPriceAmount] = useState('5.00');
  const [stock, setStock] = useState('0');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<Category[]>('/products/categories'),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => apiFetch<Product[]>('/products'),
  });

  function resetForm() {
    setEditingId(null);
    setName('');
    setSku('');
    setCategoryId('');
    setPriceAmount('5.00');
    setStock('0');
    setErrorMsg(null);
  }

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/products', {
        method: 'POST',
        body: JSON.stringify({
          name,
          sku,
          categoryId: categoryId || categories[0]?.id,
          sellingPriceCents: priceToCents(priceAmount),
          currentStock: Number(stock) || 0,
        }),
      }),
    onSuccess: () => {
      resetForm();
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err) =>
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add product'),
  });

  const updateMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/products/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          categoryId: categoryId || categories[0]?.id,
          sellingPriceCents: priceToCents(priceAmount),
          currentStock: Number(stock) || 0,
        }),
      }),
    onSuccess: () => {
      resetForm();
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err) =>
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update product'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/products/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setConfirmingId(null);
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err) =>
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete product'),
  });

  function startEdit(product: Product) {
    setConfirmingId(null);
    setEditingId(product.id);
    setName(product.name);
    setSku(product.sku);
    setCategoryId(product.category.id);
    setPriceAmount((product.sellingPriceCents / 100).toFixed(2));
    setStock(String(product.currentStock));
    setErrorMsg(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (editingId) updateMutation.mutate(editingId);
    else createMutation.mutate();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Finished Products</h1>
          <p className="mt-1 text-sm text-smoke-500">
            Manage bakery catalog items, selling prices, and shelf counts
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowCategories((prev) => !prev)}
            className="rounded-lg border border-smoke-300 bg-white px-3 py-2 text-xs font-medium text-smoke-700 hover:bg-smoke-100"
          >
            {showCategories ? 'Hide Categories' : 'Manage Categories'}
          </button>
        )}
      </div>

      {canManage && showCategories && <CategoryManager />}

      {canManage && (
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="space-y-3 rounded-xl border border-smoke-200 bg-white p-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              {editingId ? 'Edit Product' : 'Add Product'}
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
              placeholder="Product name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-w-44 flex-1 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="SKU (e.g. PRD-BAG-01)"
              value={sku}
              disabled={Boolean(editingId)}
              onChange={(e) => setSku(e.target.value)}
              className="w-40 rounded-lg border border-smoke-300 px-3 py-2 text-sm disabled:bg-smoke-100 disabled:text-smoke-500"
            />
            <select
              required
              value={categoryId || categories[0]?.id || ''}
              onChange={(e) => setCategoryId(e.target.value)}
              className="rounded-lg border border-smoke-300 px-3 py-2 text-sm"
            >
              {!categories.length && <option value="">No categories available</option>}
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              required
              step="0.01"
              min="0"
              placeholder="Price (UGX)"
              value={priceAmount}
              onChange={(e) => setPriceAmount(e.target.value)}
              className="w-28 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              required
              min="0"
              placeholder="Shelf stock"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="w-28 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={
                createMutation.isPending ||
                updateMutation.isPending ||
                categories.length === 0
              }
              className="rounded-lg bg-pink-600 px-4 py-2 text-sm font-medium text-white hover:bg-pink-700 disabled:opacity-50"
            >
              {editingId ? 'Save Changes' : 'Add Product'}
            </button>
          </div>
          {errorMsg && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{errorMsg}</p>
          )}
        </form>
      )}

      <div className="table-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-smoke-200 bg-smoke-50 text-xs uppercase text-smoke-500">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Selling Price</th>
              <th className="px-4 py-3">Shelf Stock</th>
              {canManage && <th className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-smoke-100">
            {products.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{p.name}</p>
                  <p className="text-xs text-smoke-400">{p.sku}</p>
                </td>
                <td className="px-4 py-3 text-xs text-smoke-600">{p.category.name}</td>
                <td className="px-4 py-3 font-medium">{formatCents(p.sellingPriceCents)}</td>
                <td className="px-4 py-3 font-medium">{p.currentStock}</td>
                {canManage && (
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    {confirmingId === p.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(p.id)}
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
                          onClick={() => startEdit(p)}
                          disabled={deleteMutation.isPending}
                          className="rounded-lg border border-smoke-200 px-2.5 py-1 text-xs font-medium text-smoke-700 hover:bg-smoke-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            resetForm();
                            setConfirmingId(p.id);
                          }}
                          disabled={deleteMutation.isPending}
                          className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CategoryManager() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<Category[]>('/products/categories'),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => apiFetch<Product[]>('/products?includeInactive=true'),
  });

  const productCounts = products.reduce<Record<string, number>>((acc, p) => {
    acc[p.category.id] = (acc[p.category.id] ?? 0) + 1;
    return acc;
  }, {});

  function resetForm() {
    setEditingId(null);
    setCatName('');
    setCatSlug('');
    setSortOrder('0');
    setErrorMsg(null);
  }

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/products/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: catName.trim(),
          slug: slugify(catSlug || catName),
          sortOrder: Number(sortOrder) || 0,
        }),
      }),
    onSuccess: () => {
      resetForm();
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err) =>
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add category'),
  });

  const updateMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/products/categories/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: catName.trim(),
          slug: slugify(catSlug || catName),
          sortOrder: Number(sortOrder) || 0,
        }),
      }),
    onSuccess: () => {
      resetForm();
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err) =>
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update category'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/products/categories/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setConfirmingId(null);
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err) =>
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete category'),
  });

  function startEdit(category: Category) {
    setConfirmingId(null);
    setEditingId(category.id);
    setCatName(category.name);
    setCatSlug(category.slug);
    setSortOrder(String(category.sortOrder));
    setErrorMsg(null);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (editingId) updateMutation.mutate(editingId);
    else createMutation.mutate();
  }

  return (
    <div className="space-y-3 rounded-xl border border-pink-200 bg-pink-50/40 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">
          {editingId ? 'Edit Category' : 'Add Category'}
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

      <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
        <input
          type="text"
          required
          placeholder="Category name"
          value={catName}
          onChange={(e) => setCatName(e.target.value)}
          className="min-w-40 flex-1 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          placeholder="Slug (auto)"
          value={catSlug}
          onChange={(e) => setCatSlug(e.target.value)}
          className="w-40 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
        />
        <input
          type="number"
          min="0"
          placeholder="Sort order"
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          className="w-28 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={createMutation.isPending || updateMutation.isPending}
          className="rounded-lg bg-pink-600 px-4 py-2 text-sm font-medium text-white hover:bg-pink-700 disabled:opacity-50"
        >
          {editingId ? 'Save Category' : 'Add Category'}
        </button>
      </form>

      {errorMsg && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{errorMsg}</p>
      )}

      <div className="table-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-smoke-200 bg-smoke-50 text-xs uppercase text-smoke-500">
            <tr>
              <th className="px-4 py-2.5">Name</th>
              <th className="px-4 py-2.5">Slug</th>
              <th className="px-4 py-2.5">Sort</th>
              <th className="px-4 py-2.5">Products</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-smoke-100">
            {categories.map((category) => (
              <tr key={category.id}>
                <td className="px-4 py-2.5 font-medium">{category.name}</td>
                <td className="px-4 py-2.5 text-xs text-smoke-500">{category.slug}</td>
                <td className="px-4 py-2.5 text-xs text-smoke-500">{category.sortOrder}</td>
                <td className="px-4 py-2.5 text-xs text-smoke-600">
                  {productCounts[category.id] ?? 0}
                </td>
                <td className="px-4 py-2.5 text-right space-x-2 whitespace-nowrap">
                  {confirmingId === category.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(category.id)}
                        disabled={deleteMutation.isPending}
                        className="rounded-lg bg-rose-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-800 disabled:opacity-50"
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingId(null)}
                        className="rounded-lg border border-smoke-200 px-2.5 py-1 text-xs font-medium text-smoke-700 hover:bg-smoke-100"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => startEdit(category)}
                        className="rounded-lg border border-smoke-200 px-2.5 py-1 text-xs font-medium text-smoke-700 hover:bg-smoke-100"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          resetForm();
                          setConfirmingId(category.id);
                        }}
                        className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        Delete
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
