import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Minus, Plus, Trash2 } from 'lucide-react';
import { formatCents, type OrderType, type PaymentMethod } from '@bms/shared';
import { ReceiptModal } from '../components/ReceiptModal';
import { apiFetch } from '../lib/api';

interface Product {
  id: string;
  name: string;
  sku: string;
  sellingPriceCents: number;
  currentStock: number;
  trackInventory: boolean;
  category: { id: string; name: string };
}

interface CartItem {
  product: Product;
  quantity: number;
}

export function PosPage() {
  const queryClient = useQueryClient();
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderType, setOrderType] = useState<OrderType>('POS');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [pickupAt, setPickupAt] = useState('');
  const [notes, setNotes] = useState('');
  const [lastOrder, setLastOrder] = useState<{
    orderNumber: string;
    receiptId?: string;
    receiptNumber?: string;
  } | null>(null);
  const [viewingReceiptId, setViewingReceiptId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => apiFetch<Product[]>('/products'),
  });

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) {
      map.set(p.category.id, p.category.name);
    }
    return [...map.entries()];
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === 'ALL') return products;
    return products.filter((p) => p.category.id === selectedCategory);
  }, [products, selectedCategory]);

  const subtotalCents = cart.reduce(
    (sum, item) => sum + item.product.sellingPriceCents * item.quantity,
    0,
  );
  const discountCents = Math.max(0, Math.round((Number(discountAmount) || 0) * 100));
  const totalCents = Math.max(0, subtotalCents - discountCents);

  const checkoutMutation = useMutation({
    mutationFn: () =>
      apiFetch<{
        orderNumber: string;
        receipts?: Array<{ id: string; receiptNumber: string }>;
      }>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          type: orderType,
          items: cart.map((c) => ({ productId: c.product.id, quantity: c.quantity })),
          discountCents,
          paymentMethod: orderType === 'POS' ? paymentMethod : 'UNPAID',
          customerName: orderType === 'PRE_ORDER' ? customerName : undefined,
          customerPhone: orderType === 'PRE_ORDER' ? customerPhone : undefined,
          pickupAt:
            orderType === 'PRE_ORDER' && pickupAt
              ? new Date(pickupAt).toISOString()
              : undefined,
          notes: notes || undefined,
        }),
      }),
    onSuccess: (created) => {
      const receipt = created.receipts?.[0];
      setLastOrder({
        orderNumber: created.orderNumber,
        receiptId: receipt?.id,
        receiptNumber: receipt?.receiptNumber,
      });
      setCart([]);
      setDiscountAmount('0');
      setCustomerName('');
      setCustomerPhone('');
      setPickupAt('');
      setNotes('');
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['admin-activity'] });
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout failed');
    },
  });

  function addToCart(product: Product) {
    setLastOrder(null);
    setErrorMsg(null);
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i,
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  }

  function updateQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((i) =>
          i.product.id === productId ? { ...i, quantity: i.quantity + delta } : i,
        )
        .filter((i) => i.quantity > 0),
    );
  }

  return (
    <div className="grid gap-6 pb-24 lg:grid-cols-3 lg:pb-0">
      <div className="space-y-4 lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Counter POS</h1>
            <p className="text-sm text-smoke-500">Tap baked goods to ring up or schedule pre-orders</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                selectedCategory === 'ALL'
                  ? 'bg-pink-600 text-white'
                  : 'border border-smoke-200 bg-white text-smoke-700'
              }`}
            >
              All
            </button>
            {categories.map(([id, name]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedCategory(id)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                  selectedCategory === id
                    ? 'bg-pink-600 text-white'
                    : 'border border-smoke-200 bg-white text-smoke-700'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {filteredProducts.map((product) => (
            <button
              key={product.id}
              type="button"
              onClick={() => addToCart(product)}
              className="flex flex-col justify-between rounded-xl border border-smoke-200 bg-white p-4 text-left transition hover:border-pink-400 hover:shadow-sm"
            >
              <div>
                <p className="text-xs font-medium text-smoke-400">{product.category.name}</p>
                <p className="mt-1 font-semibold text-smoke-900">{product.name}</p>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-base font-semibold text-pink-700">
                  {formatCents(product.sellingPriceCents)}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    product.currentStock > 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  Stock: {product.currentStock}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div
        id="pos-cart"
        className="flex scroll-mt-4 flex-col rounded-xl border border-smoke-200 bg-white p-5"
      >
        <div className="mb-4 flex gap-2 rounded-lg bg-smoke-100 p-1">
          {(['POS', 'PRE_ORDER'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setOrderType(t)}
              className={`flex-1 rounded-md py-1.5 text-xs font-semibold ${
                orderType === t ? 'bg-white text-smoke-900 shadow-sm' : 'text-smoke-600'
              }`}
            >
              {t === 'POS' ? 'Counter Sale' : 'Pre-Order'}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          {cart.length === 0 ? (
            <p className="py-8 text-center text-sm text-smoke-400">Cart is empty</p>
          ) : (
            cart.map((item) => (
              <div
                key={item.product.id}
                className="flex items-center justify-between rounded-lg border border-smoke-100 p-2.5 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{item.product.name}</p>
                  <p className="text-xs text-smoke-500">
                    {formatCents(item.product.sellingPriceCents)} each
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateQty(item.product.id, -1)}
                    className="rounded border border-smoke-200 p-1 hover:bg-smoke-100"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-6 text-center text-xs font-semibold">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateQty(item.product.id, 1)}
                    className="rounded border border-smoke-200 p-1 hover:bg-smoke-100"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateQty(item.product.id, -item.quantity)}
                    className="ml-1 text-smoke-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {orderType === 'PRE_ORDER' && (
          <div className="mt-4 space-y-2 border-t border-smoke-200 pt-3">
            <input
              type="text"
              placeholder="Customer name *"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full rounded-lg border border-smoke-300 px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              placeholder="Phone number"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              className="w-full rounded-lg border border-smoke-300 px-3 py-1.5 text-xs"
            />
            <input
              type="datetime-local"
              value={pickupAt}
              onChange={(e) => setPickupAt(e.target.value)}
              className="w-full rounded-lg border border-smoke-300 px-3 py-1.5 text-xs"
            />
          </div>
        )}

        <div className="mt-4 space-y-2 border-t border-smoke-200 pt-3 text-sm">
          <div className="flex justify-between text-smoke-600">
            <span>Subtotal</span>
            <span>{formatCents(subtotalCents)}</span>
          </div>
          <div className="flex items-center justify-between text-smoke-600">
            <span>Discount (UGX)</span>
            <input
              type="number"
              min="0"
              step="0.5"
              value={discountAmount}
              onChange={(e) => setDiscountAmount(e.target.value)}
              className="w-20 rounded border border-smoke-300 px-2 py-0.5 text-right text-xs"
            />
          </div>
          <div className="flex justify-between text-base font-semibold">
            <span>Total</span>
            <span>{formatCents(totalCents)}</span>
          </div>

          {orderType === 'POS' && (
            <div className="flex gap-2 pt-1">
              {(['CASH', 'CARD', 'SPLIT'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`flex-1 rounded-lg border py-1.5 text-xs font-medium ${
                    paymentMethod === m
                      ? 'border-pink-600 bg-pink-50 text-pink-900'
                      : 'border-smoke-200 text-smoke-600'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          )}

          <input
            type="text"
            placeholder="Order notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-lg border border-smoke-300 px-3 py-1.5 text-xs"
          />

          {errorMsg && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{errorMsg}</p>
          )}
          {lastOrder && (
            <div className="space-y-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              <p>
                Order <strong>{lastOrder.orderNumber}</strong> saved!
                {lastOrder.receiptNumber && ` Receipt ${lastOrder.receiptNumber} stored.`}
              </p>
              {lastOrder.receiptId && (
                <button
                  type="button"
                  onClick={() => setViewingReceiptId(lastOrder.receiptId!)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-800"
                >
                  <FileText className="h-3.5 w-3.5" />
                  View / Download Receipt
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={cart.length === 0 || checkoutMutation.isPending}
            onClick={() => checkoutMutation.mutate()}
            className="w-full rounded-lg bg-pink-600 py-2.5 text-sm font-semibold text-white hover:bg-pink-700 disabled:opacity-50"
          >
            {checkoutMutation.isPending
              ? 'Processing...'
              : orderType === 'POS'
                ? `Complete Sale · ${formatCents(totalCents)}`
                : `Create Pre-Order · ${formatCents(totalCents)}`}
          </button>
        </div>
      </div>

      {cart.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-smoke-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="min-w-0">
            <p className="text-xs text-smoke-500">
              {cart.reduce((count, item) => count + item.quantity, 0)} item(s) ·{' '}
              {formatCents(totalCents)}
            </p>
            <p className="truncate text-sm font-semibold text-smoke-900">
              {orderType === 'POS' ? 'Counter Sale' : 'Pre-Order'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              document
                .getElementById('pos-cart')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
            className="shrink-0 rounded-lg bg-pink-600 px-4 py-2 text-sm font-semibold text-white hover:bg-pink-700"
          >
            Review &amp; Pay
          </button>
        </div>
      )}

      {viewingReceiptId && (
        <ReceiptModal
          receiptId={viewingReceiptId}
          onClose={() => setViewingReceiptId(null)}
        />
      )}
    </div>
  );
}
