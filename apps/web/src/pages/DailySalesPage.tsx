import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Banknote, ClipboardList, Download, Package, Wallet } from 'lucide-react';
import { formatCents } from '@bms/shared';
import { Skeleton } from '../components/Skeleton';
import { apiDownload, apiFetch } from '../lib/api';
import { useMinLoading } from '../lib/useMinLoading';

interface DailySalesRecord {
  id: string;
  dateKey: string;
  orderCount: number;
  cancelledCount: number;
  grossSalesCents: number;
  collectedCents: number;
  itemsSold: number;
}

function toInputDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const TODAY = toInputDate(new Date());
const DEFAULT_FROM = (() => {
  const start = new Date();
  start.setDate(start.getDate() - 29);
  return toInputDate(start);
})();

export function DailySalesPage() {
  const [from, setFrom] = useState(DEFAULT_FROM);
  const [to, setTo] = useState(TODAY);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const { data: records, isLoading } = useQuery({
    queryKey: ['daily-sales', from, to],
    queryFn: () => apiFetch<DailySalesRecord[]>(`/reports/daily-sales?from=${from}&to=${to}`),
  });

  const showSkeleton = useMinLoading(isLoading);

  const totals = (records ?? []).reduce(
    (acc, record) => ({
      orderCount: acc.orderCount + record.orderCount,
      grossSalesCents: acc.grossSalesCents + record.grossSalesCents,
      collectedCents: acc.collectedCents + record.collectedCents,
      itemsSold: acc.itemsSold + record.itemsSold,
    }),
    { orderCount: 0, grossSalesCents: 0, collectedCents: 0, itemsSold: 0 },
  );

  async function handleExport() {
    setIsExporting(true);
    setExportError(null);
    try {
      const blob = await apiDownload(`/reports/daily-sales/export?from=${from}&to=${to}`);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `bestie-bakery-daily-sales-${from}_to_${to}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Daily Sales</h1>
          <p className="mt-1 text-sm text-smoke-500">
            Stored per-day sales records · download as an Excel sheet
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={isExporting}
          className="inline-flex items-center gap-2 rounded-lg bg-pink-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-pink-700 disabled:opacity-60"
        >
          <Download className="h-4 w-4" />
          {isExporting ? 'Preparing…' : 'Download Excel'}
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-smoke-200 bg-white p-4">
        <label className="flex flex-col gap-1 text-xs font-medium text-smoke-500">
          From
          <input
            type="date"
            value={from}
            max={to}
            onChange={(event) => setFrom(event.target.value)}
            className="rounded-lg border border-smoke-200 px-3 py-1.5 text-sm text-smoke-900"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-smoke-500">
          To
          <input
            type="date"
            value={to}
            max={TODAY}
            onChange={(event) => setTo(event.target.value)}
            className="rounded-lg border border-smoke-200 px-3 py-1.5 text-sm text-smoke-900"
          />
        </label>
      </div>

      {exportError && <p className="text-sm text-rose-600">{exportError}</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-smoke-200 bg-white p-5">
          <div className="flex items-center justify-between text-smoke-500">
            <span className="text-xs font-medium uppercase">Gross Sales</span>
            <Banknote className="h-4 w-4 text-pink-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold">
            {showSkeleton ? (
              <Skeleton className="block h-7 w-28" />
            ) : (
              formatCents(totals.grossSalesCents)
            )}
          </p>
        </div>
        <div className="rounded-xl border border-smoke-200 bg-white p-5">
          <div className="flex items-center justify-between text-smoke-500">
            <span className="text-xs font-medium uppercase">Collected</span>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold">
            {showSkeleton ? (
              <Skeleton className="block h-7 w-28" />
            ) : (
              formatCents(totals.collectedCents)
            )}
          </p>
        </div>
        <div className="rounded-xl border border-smoke-200 bg-white p-5">
          <div className="flex items-center justify-between text-smoke-500">
            <span className="text-xs font-medium uppercase">Orders</span>
            <ClipboardList className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold">
            {showSkeleton ? <Skeleton className="block h-7 w-16" /> : totals.orderCount}
          </p>
        </div>
        <div className="rounded-xl border border-smoke-200 bg-white p-5">
          <div className="flex items-center justify-between text-smoke-500">
            <span className="text-xs font-medium uppercase">Items Sold</span>
            <Package className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold">
            {showSkeleton ? <Skeleton className="block h-7 w-16" /> : totals.itemsSold}
          </p>
        </div>
      </div>

      <div className="table-card">
        <table className="w-full text-sm">
          <thead className="bg-smoke-50 text-left text-xs uppercase text-smoke-500">
            <tr>
              <th className="px-4 py-2 font-medium">Date</th>
              <th className="px-4 py-2 font-medium">Orders</th>
              <th className="px-4 py-2 font-medium">Cancelled</th>
              <th className="px-4 py-2 text-right font-medium">Gross Sales</th>
              <th className="px-4 py-2 text-right font-medium">Collected</th>
              <th className="px-4 py-2 text-right font-medium">Items Sold</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-smoke-100">
            {showSkeleton ? (
              Array.from({ length: 6 }, (_, r) => (
                <tr key={r}>
                  {Array.from({ length: 6 }, (_, c) => (
                    <td key={c} className="px-4 py-3">
                      <Skeleton className="h-4 w-full" />
                    </td>
                  ))}
                </tr>
              ))
            ) : !records || records.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-smoke-500">
                  No sales recorded in this range.
                </td>
              </tr>
            ) : (
              records.map((record) => (
                <tr key={record.id}>
                  <td className="px-4 py-2 font-medium">{record.dateKey}</td>
                  <td className="px-4 py-2">{record.orderCount}</td>
                  <td className="px-4 py-2 text-smoke-500">{record.cancelledCount}</td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {formatCents(record.grossSalesCents)}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {formatCents(record.collectedCents)}
                  </td>
                  <td className="px-4 py-2 text-right">{record.itemsSold}</td>
                </tr>
              ))
            )}
          </tbody>
          {records && records.length > 0 && (
            <tfoot className="border-t border-smoke-200 bg-smoke-50 font-medium">
              <tr>
                <td className="px-4 py-2">Total</td>
                <td className="px-4 py-2">{totals.orderCount}</td>
                <td className="px-4 py-2" />
                <td className="px-4 py-2 text-right tabular-nums">
                  {formatCents(totals.grossSalesCents)}
                </td>
                <td className="px-4 py-2 text-right tabular-nums">
                  {formatCents(totals.collectedCents)}
                </td>
                <td className="px-4 py-2 text-right">{totals.itemsSold}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
