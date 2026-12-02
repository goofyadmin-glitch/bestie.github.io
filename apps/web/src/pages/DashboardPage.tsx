import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ChefHat, ClipboardList, Banknote } from 'lucide-react';
import { formatBaseQuantity, formatCents, type BaseUnit } from '@bms/shared';
import { StockTrendChart, type TrendPoint } from '../components/StockTrendChart';
import { Skeleton, StatCardsSkeleton } from '../components/Skeleton';
import { apiFetch } from '../lib/api';
import { useMinLoading } from '../lib/useMinLoading';

interface DashboardSummary {
  todayOrdersCount: number;
  todaySalesCents: number;
  activePreOrders: number;
  activeProductionBatches: number;
  lowStockCount: number;
  expiringLotsCount: number;
  topItems: Array<{ name: string; quantity: number; revenueCents: number }>;
}

interface AlertsResponse {
  lowStock: Array<{
    id: string;
    name: string;
    currentStock: string;
    reorderLevel: string;
    baseUnit: BaseUnit;
  }>;
  expiringLots: Array<{
    id: string;
    lotCode: string | null;
    quantityRemaining: string;
    expiresAt: string;
    ingredient: { name: string; baseUnit: BaseUnit };
  }>;
}

export function DashboardPage() {
  const { data: summary, isLoading } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: () => apiFetch<DashboardSummary>('/reports/dashboard'),
  });

  const { data: alerts } = useQuery({
    queryKey: ['ingredient-alerts'],
    queryFn: () => apiFetch<AlertsResponse>('/ingredients/alerts'),
  });

  const { data: trend } = useQuery({
    queryKey: ['inventory-trend', 14],
    queryFn: () => apiFetch<{ points: TrendPoint[] }>('/reports/inventory-trend?days=14'),
  });

  const showSkeleton = useMinLoading(isLoading);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Operations Dashboard</h1>
        <p className="mt-1 text-sm text-smoke-500">
          Daily sales, production queue, and ingredient alerts
        </p>
      </div>

      {showSkeleton || !summary ? (
        <>
          <StatCardsSkeleton />
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-smoke-200 bg-white p-5">
              <Skeleton className="h-5 w-52" />
              <div className="mt-5 space-y-4">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-4 w-full" />
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-smoke-200 bg-white p-5">
              <Skeleton className="h-5 w-52" />
              <Skeleton className="mt-4 h-32 w-full rounded-lg" />
              <div className="mt-4 space-y-2">
                {Array.from({ length: 3 }, (_, i) => (
                  <Skeleton key={i} className="h-9 w-full rounded-lg" />
                ))}
              </div>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-smoke-200 bg-white p-5">
              <div className="flex items-center justify-between text-smoke-500">
                <span className="text-xs font-medium uppercase">Today&apos;s Sales</span>
                <Banknote className="h-4 w-4 text-pink-600" />
              </div>
              <p className="mt-2 text-2xl font-semibold">
                {formatCents(summary.todaySalesCents)}
              </p>
              <p className="mt-1 text-xs text-smoke-500">
                {summary.todayOrdersCount} order(s) today
              </p>
            </div>

            <div className="rounded-xl border border-smoke-200 bg-white p-5">
              <div className="flex items-center justify-between text-smoke-500">
                <span className="text-xs font-medium uppercase">Active Pre-Orders</span>
                <ClipboardList className="h-4 w-4 text-blue-600" />
              </div>
              <p className="mt-2 text-2xl font-semibold">{summary.activePreOrders}</p>
              <p className="mt-1 text-xs text-smoke-500">Pending / in kitchen / ready</p>
            </div>

            <div className="rounded-xl border border-smoke-200 bg-white p-5">
              <div className="flex items-center justify-between text-smoke-500">
                <span className="text-xs font-medium uppercase">Active Batches</span>
                <ChefHat className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-semibold">{summary.activeProductionBatches}</p>
              <p className="mt-1 text-xs text-smoke-500">Planned or in oven</p>
            </div>

            <div className="rounded-xl border border-smoke-200 bg-white p-5">
              <div className="flex items-center justify-between text-smoke-500">
                <span className="text-xs font-medium uppercase">Inventory Alerts</span>
                <AlertTriangle className="h-4 w-4 text-rose-600" />
              </div>
              <p className="mt-2 text-2xl font-semibold">
                {summary.lowStockCount + summary.expiringLotsCount}
              </p>
              <p className="mt-1 text-xs text-smoke-500">
                {summary.lowStockCount} low stock · {summary.expiringLotsCount} expiring soon
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-smoke-200 bg-white p-5">
              <h2 className="text-base font-semibold">Top Selling Items Today</h2>
              {summary.topItems.length === 0 ? (
                <p className="mt-3 text-sm text-smoke-500">No sales recorded yet today.</p>
              ) : (
                <ul className="mt-3 divide-y divide-smoke-100">
                  {summary.topItems.map((item) => (
                    <li
                      key={item.name}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <span>
                        {item.name}{' '}
                        <span className="text-xs text-smoke-500">×{item.quantity}</span>
                      </span>
                      <span className="font-medium">{formatCents(item.revenueCents)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-smoke-200 bg-white p-5">
              <h2 className="text-base font-semibold">Stock & Expiry Alerts</h2>

              <div className="mt-4">
                <div className="mb-1.5 flex items-baseline justify-between">
                  <span className="text-xs font-medium uppercase tracking-wide text-smoke-500">
                    Ingredient stock · last 14 days
                  </span>
                  {trend && trend.points.length > 0 && (
                    <span className="text-sm font-semibold tabular-nums text-smoke-800">
                      {trend.points[trend.points.length - 1].total.toLocaleString()}
                    </span>
                  )}
                </div>
                <StockTrendChart points={trend?.points ?? []} />
              </div>

              {!alerts ||
              (alerts.lowStock.length === 0 && alerts.expiringLots.length === 0) ? (
                <p className="mt-3 text-sm text-emerald-700">
                  All ingredient levels and lot expiry dates look healthy.
                </p>
              ) : (
                <div className="mt-3 space-y-2 text-sm">
                  {alerts.lowStock.map((ing) => (
                    <div
                      key={ing.id}
                      className="flex items-center justify-between rounded-lg bg-pink-50 px-3 py-2 text-pink-900"
                    >
                      <span>Low Stock: {ing.name}</span>
                      <span className="text-xs font-medium">
                        {formatBaseQuantity(Number(ing.currentStock), ing.baseUnit)} / min{' '}
                        {formatBaseQuantity(Number(ing.reorderLevel), ing.baseUnit)}
                      </span>
                    </div>
                  ))}
                  {alerts.expiringLots.map((lot) => (
                    <div
                      key={lot.id}
                      className="flex items-center justify-between rounded-lg bg-rose-50 px-3 py-2 text-rose-900"
                    >
                      <span>
                        Expiring: {lot.ingredient.name}{' '}
                        {lot.lotCode ? `(${lot.lotCode})` : ''}
                      </span>
                      <span className="text-xs font-medium">
                        {new Date(lot.expiresAt).toLocaleDateString()} ·{' '}
                        {formatBaseQuantity(
                          Number(lot.quantityRemaining),
                          lot.ingredient.baseUnit,
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
