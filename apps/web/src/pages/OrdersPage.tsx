import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { formatCents, type OrderStatus, type OrderType, type PaymentMethod } from '@bms/shared';
import { TableSkeleton } from '../components/Skeleton';
import { ReceiptModal } from '../components/ReceiptModal';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth';
import { can } from '../lib/permissions';
import { useMinLoading } from '../lib/useMinLoading';

interface Order {
  id: string;
  orderNumber: string;
  type: OrderType;
  status: OrderStatus;
  customerName: string | null;
  customerPhone: string | null;
  pickupAt: string | null;
  totalCents: number;
  paidCents: number;
  paymentMethod: PaymentMethod;
  createdAt: string;
  items: Array<{ id: string; productNameSnapshot: string; quantity: number }>;
  receipts: Array<{ id: string; receiptNumber: string }>;
}

const nextStatusMap: Partial<Record<OrderStatus, OrderStatus>> = {
  PENDING: 'IN_KITCHEN',
  IN_KITCHEN: 'READY',
  READY: 'COMPLETED',
};

export function OrdersPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [viewingReceiptId, setViewingReceiptId] = useState<string | null>(null);
  const [completingOrder, setCompletingOrder] = useState<Order | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: () => apiFetch<Order[]>('/orders'),
  });

  const showSkeleton = useMinLoading(isLoading);

  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status,
      method,
      paidCents,
    }: {
      id: string;
      status: OrderStatus;
      method?: PaymentMethod;
      paidCents?: number;
    }) =>
      apiFetch(`/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          paymentMethod: method,
          paidCents,
        }),
      }),
    onSuccess: () => {
      setCompletingOrder(null);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['admin-activity'] });
    },
  });

  const issueReceiptMutation = useMutation({
    mutationFn: (orderId: string) =>
      apiFetch<{ id: string }>(`/orders/${orderId}/receipt`, { method: 'POST' }),
    onSuccess: (receipt) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-activity'] });
      setViewingReceiptId(receipt.id);
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Orders & Pre-Orders</h1>
        <p className="mt-1 text-sm text-smoke-500">
          Track counter sales, advance pre-orders, and view or download payment receipts
        </p>
      </div>

      {completingOrder && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-pink-300 bg-pink-50 p-4">
          <div className="text-sm">
            <p className="font-semibold text-pink-950">
              Complete Pre-Order {completingOrder.orderNumber} (
              {formatCents(completingOrder.totalCents)})
            </p>
            <p className="text-xs text-pink-900">
              Select payment method to record payment and generate a saved receipt:
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['CASH', 'CARD', 'SPLIT'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPaymentMethod(m)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  paymentMethod === m
                    ? 'border-pink-700 bg-pink-600 text-white'
                    : 'border-pink-300 bg-white text-smoke-700'
                }`}
              >
                {m}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                statusMutation.mutate({
                  id: completingOrder.id,
                  status: 'COMPLETED',
                  method: paymentMethod,
                  paidCents: completingOrder.totalCents,
                })
              }
              className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
            >
              Confirm & Issue Receipt
            </button>
            <button
              type="button"
              onClick={() => setCompletingOrder(null)}
              className="rounded-lg border border-smoke-300 bg-white px-3 py-1.5 text-xs text-smoke-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {showSkeleton ? (
        <TableSkeleton columns={7} />
      ) : (
        <div className="table-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-smoke-200 bg-smoke-50 text-xs uppercase text-smoke-500">
              <tr>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Customer / Pickup</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-smoke-100">
              {orders.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-smoke-500">
                    No orders yet. Completed Counter POS sales and new pre-orders will appear here.
                  </td>
                </tr>
              )}
              {orders.map((order) => {
                const nextStatus = nextStatusMap[order.status];
                const savedReceipt = order.receipts?.[0];
                return (
                  <tr key={order.id}>
                    <td className="px-4 py-3 font-medium">{order.orderNumber}</td>
                    <td className="px-4 py-3 text-xs">{order.type}</td>
                    <td className="px-4 py-3 text-xs text-smoke-600">
                      {order.items
                        .map((i) => `${i.productNameSnapshot} ×${i.quantity}`)
                        .join(', ')}
                    </td>
                    <td className="px-4 py-3 text-xs text-smoke-600">
                      {order.customerName ?? 'Walk-in'}
                      {order.pickupAt && (
                        <div className="text-smoke-400">
                          Pickup: {new Date(order.pickupAt).toLocaleString()}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium">{formatCents(order.totalCents)}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-smoke-100 px-2.5 py-0.5 text-xs font-medium">
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      {savedReceipt ? (
                        <button
                          type="button"
                          onClick={() => setViewingReceiptId(savedReceipt.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-pink-300 bg-pink-50 px-2.5 py-1 text-xs font-medium text-pink-900 hover:bg-pink-100"
                        >
                          <FileText className="h-3 w-3" />
                          Receipt
                        </button>
                      ) : (
                        order.status !== 'CANCELLED' &&
                        can(user?.role, 'issueReceipt') && (
                          <button
                            type="button"
                            onClick={() => issueReceiptMutation.mutate(order.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-smoke-200 px-2.5 py-1 text-xs font-medium text-smoke-700 hover:bg-smoke-100"
                          >
                            <FileText className="h-3 w-3" />
                            Generate Receipt
                          </button>
                        )
                      )}

                      {nextStatus && (
                        <button
                          type="button"
                          onClick={() => {
                            if (nextStatus === 'COMPLETED' && order.type === 'PRE_ORDER') {
                              setCompletingOrder(order);
                            } else {
                              statusMutation.mutate({ id: order.id, status: nextStatus });
                            }
                          }}
                          className="rounded-lg bg-pink-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-pink-700"
                        >
                          Mark {nextStatus}
                        </button>
                      )}
                      {order.status !== 'CANCELLED' && (
                        <button
                          type="button"
                          onClick={() =>
                            statusMutation.mutate({ id: order.id, status: 'CANCELLED' })
                          }
                          className="rounded-lg border border-smoke-200 px-2.5 py-1 text-xs font-medium text-smoke-600 hover:bg-smoke-100"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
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
