import { Skeleton } from '@/components/ui/skeleton';

type DashboardSkeletonVariant = 'overview' | 'table' | 'detail' | 'devices' | 'analytics' | 'subscription';

export function DashboardSkeleton({ variant = 'table' }: { variant?: DashboardSkeletonVariant }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className="min-w-0 space-y-6">
      <span className="sr-only">Memuat konten halaman...</span>
      <div aria-hidden="true" className="space-y-6">
        {variant === 'overview' && <Skeleton className="h-56 w-full" />}
        {variant === 'detail' && <Skeleton className="h-10 w-1/3" />}
        {(variant === 'overview' || variant === 'detail' || variant === 'analytics') && (
          <div className={`grid grid-cols-1 gap-4 min-[380px]:grid-cols-2 ${variant === 'overview' ? 'xl:grid-cols-5' : variant === 'analytics' ? 'xl:grid-cols-3' : 'lg:grid-cols-4'}`}>
            {Array.from({ length: variant === 'overview' ? 5 : variant === 'analytics' ? 6 : 4 }, (_, i) => <Skeleton key={i} className="h-28 w-full" />)}
          </div>
        )}
        {variant === 'devices' ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-56 w-full" />)}
          </div>
        ) : variant === 'table' ? (
          <div className="overflow-hidden rounded-2xl border border-border bg-surface">
            <Skeleton className="h-12 w-full rounded-none" />
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="grid grid-cols-3 items-center gap-4 border-t border-border p-5 sm:grid-cols-5">
                <Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-3/4" /><Skeleton className="h-6 w-16" />
                <Skeleton className="hidden h-4 w-full sm:block" /><Skeleton className="hidden h-4 w-3/4 sm:block" />
              </div>
            ))}
          </div>
        ) : variant === 'subscription' ? (
          <><Skeleton className="h-32 w-full" /><Skeleton className="h-48 w-full" /><div className="grid gap-4 md:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-64 w-full" />)}</div></>
        ) : (
          <><div className="grid gap-6 lg:grid-cols-2"><Skeleton className="h-64 w-full" /><Skeleton className="h-64 w-full" /></div><Skeleton className="h-40 w-full" /></>
        )}
      </div>
    </div>
  );
}
