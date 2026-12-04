import { Skeleton } from "@/components/ui/skeleton"

type Variant = "overview" | "list" | "detail"

/**
 * ADR-0001: static loading skeleton for /dashboard, /dashboard/reports and report detail. It mirrors the
 * reviewer shell (16rem sidebar from md, 56px header) so the frame does not jump for Coord/Manager;
 * ES pages have no sidebar but are mostly opened on phones, where the sidebar column is hidden.
 */
export function DashboardRouteLoading({ variant }: { variant: Variant }) {
  return (
    <div className="flex min-h-svh bg-canvas" role="status" aria-label="Memuat halaman">
      <div aria-hidden="true" className="hidden w-64 shrink-0 bg-sidebar md:block" />
      <div className="min-w-0 flex-1">
        <div className="flex h-14 items-center gap-3 border-b border-border bg-card px-4">
          <Skeleton className="size-7" />
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
          {variant === "overview" && <OverviewSkeleton />}
          {variant === "list" && <ListSkeleton />}
          {variant === "detail" && <DetailSkeleton />}
        </div>
      </div>
    </div>
  )
}

function OverviewSkeleton() {
  return (
    <>
      <Skeleton className="h-40 w-full rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <Skeleton className="h-72 rounded-xl lg:col-span-8" />
        <Skeleton className="h-72 rounded-xl lg:col-span-4" />
      </div>
    </>
  )
}

function ListSkeleton() {
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-9 w-28 rounded-lg" />)}
      </div>
      <div className="space-y-2 rounded-xl border border-border bg-card p-4">
        <Skeleton className="h-9 w-full max-w-sm" />
        {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-12 w-full" />)}
      </div>
    </>
  )
}

function DetailSkeleton() {
  return (
    <>
      <div className="space-y-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-80 max-w-full" />
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 rounded-xl" />)}
        </div>
        <Skeleton className="h-80 rounded-xl lg:col-span-4" />
      </div>
    </>
  )
}
