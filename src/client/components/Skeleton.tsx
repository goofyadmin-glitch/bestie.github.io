interface SkeletonProps {
  className?: string;
}

/** A single shimmering placeholder block. */
export function Skeleton({ className = '' }: SkeletonProps) {
  return <div aria-hidden="true" className={`skeleton rounded-md ${className}`} />;
}

interface TableSkeletonProps {
  columns?: number;
  rows?: number;
}

/** Shimmer placeholder that mirrors the shape of a data table card. */
export function TableSkeleton({ columns = 5, rows = 6 }: TableSkeletonProps) {
  return (
    <div className="table-card" aria-hidden="true">
      <div className="min-w-[45rem]">
        <div className="flex items-center gap-4 border-b border-smoke-200 bg-smoke-50 px-4 py-3.5">
          {Array.from({ length: columns }, (_, i) => (
            <Skeleton key={i} className="h-3 flex-1" />
          ))}
        </div>
        {Array.from({ length: rows }, (_, r) => (
          <div
            key={r}
            className="flex items-center gap-4 border-b border-smoke-100 px-4 py-4 last:border-b-0"
          >
            {Array.from({ length: columns }, (_, c) => (
              <Skeleton key={c} className="h-4 flex-1" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

interface StatCardsSkeletonProps {
  count?: number;
  className?: string;
}

/** Shimmer placeholder for a row of KPI tiles. */
export function StatCardsSkeleton({
  count = 4,
  className = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-4',
}: StatCardsSkeletonProps) {
  return (
    <div className={className} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-xl border border-smoke-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-4 rounded-full" />
          </div>
          <Skeleton className="mt-3 h-7 w-28" />
          <Skeleton className="mt-2 h-3 w-20" />
        </div>
      ))}
    </div>
  );
}

interface TextLinesSkeletonProps {
  lines?: number;
  className?: string;
}

/** Shimmer placeholder for a block of text lines (e.g. inside a modal). */
export function TextLinesSkeleton({ lines = 6, className = '' }: TextLinesSkeletonProps) {
  return (
    <div className={`space-y-3 ${className}`} aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className="h-4 w-full" />
      ))}
    </div>
  );
}

/** Full-viewport skeleton of the app shell, shown while the session loads. */
export function AppShellSkeleton() {
  return (
    <div className="flex h-screen overflow-hidden bg-smoke-50" aria-hidden="true">
      <div className="hidden w-64 shrink-0 flex-col gap-3 border-r border-smoke-200 bg-white p-5 lg:flex">
        <Skeleton className="mb-2 h-12 w-full" />
        {Array.from({ length: 9 }, (_, i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
      <div className="flex flex-1 flex-col">
        <div className="flex items-center gap-3 border-b border-smoke-200 bg-white px-4 py-4 lg:px-8">
          <Skeleton className="h-9 w-9 rounded-lg lg:hidden" />
          <Skeleton className="h-6 w-40" />
        </div>
        <div className="flex-1 space-y-6 overflow-hidden p-4 sm:p-6 lg:p-8">
          <div>
            <Skeleton className="h-7 w-64" />
            <Skeleton className="mt-2 h-4 w-80 max-w-full" />
          </div>
          <StatCardsSkeleton />
          <TableSkeleton />
        </div>
      </div>
    </div>
  );
}
