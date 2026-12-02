import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Eye, FileText } from 'lucide-react';
import { formatCents } from '@bms/shared';
import { TableSkeleton } from '../components/Skeleton';
import { ReceiptModal } from '../components/ReceiptModal';
import { apiFetch } from '../lib/api';
import { downloadReceiptFile, type PaymentReceiptRecord } from '../lib/receipts';
import { useMinLoading } from '../lib/useMinLoading';

interface ActivityLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  createdAt: string;
  actor: { id: string; name: string; role: string } | null;
}

interface ActivityResponse {
  logs: ActivityLogItem[];
  receipts: PaymentReceiptRecord[];
}

export function ActivityPage() {
  const [activeTab, setActiveTab] = useState<'receipts' | 'logs'>('receipts');
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-activity'],
    queryFn: () => apiFetch<ActivityResponse>('/activity'),
  });

  const showSkeleton = useMinLoading(isLoading);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Admin Activity & Receipts</h1>
          <p className="mt-1 text-sm text-smoke-500">
            Saved payment receipts and operational audit log across the bakery
          </p>
        </div>

        <div className="flex rounded-lg bg-smoke-200/70 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('receipts')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              activeTab === 'receipts' ? 'bg-white text-smoke-900 shadow-sm' : 'text-smoke-600'
            }`}
          >
            Saved Receipts ({data?.receipts.length ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              activeTab === 'logs' ? 'bg-white text-smoke-900 shadow-sm' : 'text-smoke-600'
            }`}
          >
            Activity Log ({data?.logs.length ?? 0})
          </button>
        </div>
      </div>

      {showSkeleton || !data ? (
        <TableSkeleton columns={activeTab === 'receipts' ? 7 : 4} />
      ) : activeTab === 'receipts' ? (
        <div className="table-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-smoke-200 bg-smoke-50 text-xs uppercase text-smoke-500">
              <tr>
                <th className="px-4 py-3">Receipt #</th>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Issued By</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Paid</th>
                <th className="px-4 py-3">Issued At</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-smoke-100">
              {data.receipts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-smoke-400">
                    No receipts saved yet. Complete a POS sale or pre-order payment to generate one.
                  </td>
                </tr>
              ) : (
                data.receipts.map((rcp) => (
                  <tr key={rcp.id}>
                    <td className="px-4 py-3 font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5 text-pink-600" />
                        {rcp.receiptNumber}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-smoke-600">
                      {rcp.order?.orderNumber ?? rcp.receiptSnapshot.orderNumber}
                      {rcp.order?.customerName && ` · ${rcp.order.customerName}`}
                    </td>
                    <td className="px-4 py-3 text-xs text-smoke-600">
                      {rcp.issuedBy?.name ?? rcp.receiptSnapshot.cashierName}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">{rcp.paymentMethod}</td>
                    <td className="px-4 py-3 font-semibold">
                      {formatCents(rcp.amountPaidCents)}
                    </td>
                    <td className="px-4 py-3 text-xs text-smoke-500">
                      {new Date(rcp.issuedAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => setSelectedReceiptId(rcp.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-smoke-200 px-2.5 py-1 text-xs font-medium hover:bg-smoke-100"
                      >
                        <Eye className="h-3 w-3" />
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadReceiptFile(rcp.id, rcp.receiptNumber, 'html')
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-pink-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-pink-700"
                      >
                        <Download className="h-3 w-3" />
                        Download
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="table-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-smoke-200 bg-smoke-50 text-xs uppercase text-smoke-500">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Summary</th>
                <th className="px-4 py-3">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-smoke-100">
              {data.logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 text-xs text-smoke-500 whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-smoke-100 px-2 py-0.5 text-xs font-medium text-smoke-700">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-smoke-800">{log.summary}</td>
                  <td className="px-4 py-3 text-xs text-smoke-500">
                    {log.actor ? `${log.actor.name} (${log.actor.role})` : 'System'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedReceiptId && (
        <ReceiptModal
          receiptId={selectedReceiptId}
          onClose={() => setSelectedReceiptId(null)}
        />
      )}
    </div>
  );
}
