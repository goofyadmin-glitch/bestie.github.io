import { getAuthToken } from './api';

export interface ReceiptSnapshot {
  receiptNumber: string;
  orderNumber: string;
  orderType: string;
  issuedAt: string;
  cashierName: string;
  customerName?: string | null;
  customerPhone?: string | null;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  amountPaidCents: number;
  paymentMethod: string;
  items: Array<{
    name: string;
    quantity: number;
    unitPriceCents: number;
    lineTotalCents: number;
  }>;
}

export interface PaymentReceiptRecord {
  id: string;
  receiptNumber: string;
  orderId: string;
  amountPaidCents: number;
  paymentMethod: string;
  issuedAt: string;
  receiptSnapshot: ReceiptSnapshot;
  order?: {
    id: string;
    orderNumber: string;
    type: string;
    customerName?: string | null;
  };
  issuedBy?: {
    id: string;
    name: string;
    role?: string;
  };
}

export async function downloadReceiptFile(
  receiptId: string,
  receiptNumber: string,
  format: 'html' | 'txt' = 'html',
) {
  const token = getAuthToken();
  const res = await fetch(`/api/receipts/${receiptId}/download?format=${format}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) {
    throw new Error('Failed to download receipt');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `receipt-${receiptNumber}.${format}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
