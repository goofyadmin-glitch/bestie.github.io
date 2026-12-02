import { useQuery } from '@tanstack/react-query';
import { Download, Printer, X } from 'lucide-react';
import { formatCents } from '@bms/shared';
import { apiFetch } from '../lib/api';
import { downloadReceiptFile, type PaymentReceiptRecord } from '../lib/receipts';
import { TextLinesSkeleton } from './Skeleton';

interface ReceiptModalProps {
  receiptId: string;
  onClose: () => void;
}

export function ReceiptModal({ receiptId, onClose }: ReceiptModalProps) {
  const { data: receipt, isLoading } = useQuery({
    queryKey: ['receipt', receiptId],
    queryFn: () => apiFetch<PaymentReceiptRecord>(`/receipts/${receiptId}`),
  });

  const snap = receipt?.receiptSnapshot;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 print:static print:bg-white print:p-0">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-smoke-200 bg-white p-6 shadow-xl print:max-h-none print:overflow-visible print:border-0 print:shadow-none">
        <div className="mb-4 flex items-center justify-between print:hidden">
          <h2 className="text-base font-semibold">Payment Receipt</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-smoke-500 hover:bg-smoke-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isLoading || !snap ? (
          <TextLinesSkeleton className="py-6" lines={8} />
        ) : (
          <div className="space-y-4">
            <div className="border-b border-dashed border-smoke-300 pb-3 text-center">
              <img
                src="/bestie-bakery.jpg"
                alt="Bestie Bakery logo"
                className="mx-auto mb-2 max-h-24 max-w-40 object-contain"
              />
              <p className="text-lg font-bold">Bestie Bakery</p>
              <p className="text-xs font-medium text-smoke-600">{snap.receiptNumber}</p>
              <p className="text-xs text-smoke-500">
                Order {snap.orderNumber} · {snap.orderType}
              </p>
              <p className="text-xs text-smoke-500">
                {new Date(snap.issuedAt).toLocaleString()} · Cashier: {snap.cashierName}
              </p>
              {snap.customerName && (
                <p className="text-xs text-smoke-600">Customer: {snap.customerName}</p>
              )}
            </div>

            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-smoke-200 text-smoke-500">
                  <th className="py-1.5 text-left">Item</th>
                  <th className="py-1.5 text-center">Qty</th>
                  <th className="py-1.5 text-right">Price</th>
                  <th className="py-1.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-smoke-100">
                {snap.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5 font-medium">{item.name}</td>
                    <td className="py-1.5 text-center">{item.quantity}</td>
                    <td className="py-1.5 text-right">{formatCents(item.unitPriceCents)}</td>
                    <td className="py-1.5 text-right">{formatCents(item.lineTotalCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-1 border-t border-dashed border-smoke-300 pt-3 text-xs">
              <div className="flex justify-between text-smoke-600">
                <span>Subtotal</span>
                <span>{formatCents(snap.subtotalCents)}</span>
              </div>
              {snap.discountCents > 0 && (
                <div className="flex justify-between text-smoke-600">
                  <span>Discount</span>
                  <span>-{formatCents(snap.discountCents)}</span>
                </div>
              )}
              {snap.taxCents > 0 && (
                <div className="flex justify-between text-smoke-600">
                  <span>Tax</span>
                  <span>{formatCents(snap.taxCents)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-smoke-200 pt-1.5 text-sm font-bold">
                <span>Total</span>
                <span>{formatCents(snap.totalCents)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Paid ({snap.paymentMethod})</span>
                <span>{formatCents(snap.amountPaidCents)}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-smoke-300 px-3 py-2 text-xs font-medium hover:bg-smoke-50"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadReceiptFile(receipt.id, snap.receiptNumber, 'html')
                }
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-pink-600 px-3 py-2 text-xs font-medium text-white hover:bg-pink-700"
              >
                <Download className="h-3.5 w-3.5" />
                Download HTML
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadReceiptFile(receipt.id, snap.receiptNumber, 'txt')
                }
                className="flex items-center justify-center gap-1.5 rounded-lg border border-smoke-300 px-3 py-2 text-xs font-medium hover:bg-smoke-50"
              >
                <Download className="h-3.5 w-3.5" />
                TXT
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
