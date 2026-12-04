"use client"

import Link from "next/link"
import { ArrowUpRight, ClipboardCheck, FileText, type LucideIcon } from "lucide-react"

import type { ManagerDashboardData, PeriodFilter } from "./mock-data"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface ManagerKpiSummaryProps {
  data: ManagerDashboardData
  selectedPeriod: PeriodFilter
  onPeriodChange: (period: PeriodFilter) => void
  /** True while the server recomputes the summary for a new area or period. */
  pending?: boolean
}

const PERIODS: { value: PeriodFilter; label: string }[] = [
  { value: "MONTHLY", label: "Bulan" },
  { value: "QUARTERLY", label: "Kuartal" },
  { value: "YTD", label: "Tahun" },
]

const formatNumber = (value: number) => value.toLocaleString("id-ID")
const share = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0)

/** Accent pass: one ember hero (completion) + two white cards; tokens only, no shadows (DESIGN.md One-Hero Rule). */
export function ManagerKpiSummary({ data, selectedPeriod, onPeriodChange, pending = false }: ManagerKpiSummaryProps) {
  const { overview } = data
  const approval = overview.approvalSubMetrics
  const approvalTotal = approval.pendingCoord + approval.pendingManager + approval.pendingRequester
  const reportTypeTotal = overview.equipmentReports + overview.roomReports
  const percent = Math.min(100, Math.max(0, overview.completionPercentage))

  return (
    <section aria-labelledby="manager-summary-heading" aria-busy={pending} className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 id="manager-summary-heading" className="text-2xl font-semibold tracking-tight text-balance text-foreground">
            Ringkasan Operasional Engineering
          </h1>
          <p className="mt-1 max-w-prose text-sm text-muted-foreground">
            Status checklist rutin, temuan perbaikan, dan antrean approval.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Periode ringkasan" className="inline-flex rounded-full border border-border bg-card p-0.5">
            {PERIODS.map((period) => {
              const active = selectedPeriod === period.value
              return (
                <button
                  key={period.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onPeriodChange(period.value)}
                  className={cn(
                    "min-h-9 rounded-full px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                    active ? "bg-ink text-white" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {period.label}
                </button>
              )
            })}
          </div>
          <Link href="/dashboard/reports" className={buttonVariants({ className: "rounded-full" })}>
            <FileText data-icon="inline-start" aria-hidden="true" />
            Semua Laporan
          </Link>
        </div>
      </div>

      <div className={cn("grid grid-cols-1 gap-4 transition-opacity md:grid-cols-2 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]", pending && "opacity-60")}>
        {/* Hero: the one figure the Manager watches. */}
        <article className="bg-hero relative flex flex-col gap-4 overflow-hidden rounded-card p-5 md:col-span-2 xl:col-span-1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-medium text-ink">Laporan Selesai</h2>
              <p className="mt-1 text-xs text-ink">{overview.completionSubDescription}</p>
            </div>
            <span className="shrink-0 rounded-full bg-white/35 px-2.5 py-1 text-xs font-medium text-ink">
              {formatNumber(overview.reportsSubMetrics.completed)} dari {formatNumber(overview.totalReports)}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div
              className="flex h-3 flex-1 overflow-hidden rounded-full border border-ink/25"
              role="progressbar"
              aria-label="Persentase laporan selesai"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <div className="h-full rounded-full bg-ink" style={{ width: `${percent}%` }} />
              <div className="h-full flex-1 bg-[repeating-linear-gradient(135deg,rgb(17_17_17/0.18)_0_2px,transparent_2px_8px)]" />
            </div>
            <span className="text-3xl font-semibold tracking-tight tabular-nums">{percent}%</span>
          </div>
          <dl className="grid grid-cols-3 gap-3 border-t border-ink/15 pt-3">
            <HeroMetric label="Checklist" value={overview.completionSubMetrics.checklistCompleted} />
            <HeroMetric label="Perbaikan" value={overview.completionSubMetrics.repairCompleted} />
            <HeroMetric label="Menunggu kerja" value={overview.completionSubMetrics.awaitingWork} />
          </dl>
        </article>

        <KpiCard icon={ClipboardCheck} title="Antrean Approval" href="/dashboard/reports">
          <p className="text-3xl font-semibold tracking-tight tabular-nums">
            {formatNumber(overview.approvalCount)} <span className="text-sm font-medium tracking-normal text-muted-foreground">laporan</span>
          </p>
          <StackBar
            label="Komposisi antrean approval"
            parts={[
              { value: approval.pendingCoord, className: "bg-brand" },
              { value: approval.pendingManager, className: "bg-brand-tint" },
              { value: approval.pendingRequester, className: "bg-ink" },
            ]}
            total={approvalTotal}
          />
          <dl className="flex flex-col gap-1.5 text-sm">
            <LegendRow dot="bg-brand" label="Tunggu Coord" value={approval.pendingCoord} />
            <LegendRow dot="bg-brand-tint" label="Tunggu Manager" value={approval.pendingManager} />
            <LegendRow dot="bg-ink" label="Tunggu Requester" value={approval.pendingRequester} />
          </dl>
        </KpiCard>

        <KpiCard icon={FileText} title="Laporan & Checklist">
          <div>
            <p className="text-3xl font-semibold tracking-tight tabular-nums">{formatNumber(overview.totalReports)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{overview.reportSubDescription}</p>
          </div>
          <StackBar
            label="Laporan equipment dibanding ruangan"
            parts={[
              { value: overview.equipmentReports, className: "bg-brand" },
              { value: overview.roomReports, className: "bg-brand-tint" },
            ]}
            total={reportTypeTotal}
          />
          <dl className="flex flex-col gap-1.5 text-sm">
            <LegendRow dot="bg-brand" label="Equipment" value={overview.equipmentReports} suffix={`${share(overview.equipmentReports, reportTypeTotal)}%`} />
            <LegendRow dot="bg-brand-tint" label="Ruangan" value={overview.roomReports} suffix={`${share(overview.roomReports, reportTypeTotal)}%`} />
          </dl>
          <div className="flex flex-wrap gap-2 border-t border-border pt-3">
            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-800">
              {formatNumber(overview.reportsSubMetrics.rejected)} ditolak
            </span>
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
              {formatNumber(overview.reportsSubMetrics.activeUsers)} teknisi aktif
            </span>
          </div>
        </KpiCard>
      </div>
    </section>
  )
}

function HeroMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-xs text-ink">{label}</dt>
      <dd className="text-base font-semibold tabular-nums">{formatNumber(value)}</dd>
    </div>
  )
}

function KpiCard({ icon: Icon, title, href, children }: { icon: LucideIcon; title: string; href?: string; children: React.ReactNode }) {
  return (
    <article className="flex flex-col gap-3 rounded-card border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-lg bg-brand-soft text-brand-strong">
            <Icon aria-hidden="true" className="size-4" />
          </span>
          <h2 className="text-sm font-semibold">{title}</h2>
        </div>
        {href && (
          <Link
            href={href}
            aria-label={`Buka ${title}`}
            className="grid size-8 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
        )}
      </div>
      {children}
    </article>
  )
}

function StackBar({ label, parts, total }: { label: string; parts: { value: number; className: string }[]; total: number }) {
  return (
    <div role="img" aria-label={label} className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted">
      {total > 0 &&
        parts.map((part, index) =>
          part.value > 0 ? (
            <div key={index} className={cn("h-full rounded-full", part.className)} style={{ width: `${(part.value / total) * 100}%` }} />
          ) : null,
        )}
    </div>
  )
}

function LegendRow({ dot, label, value, suffix }: { dot: string; label: string; value: number; suffix?: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="flex items-center gap-2 text-muted-foreground">
        <span aria-hidden="true" className={cn("size-2 rounded-full", dot)} />
        {label}
      </dt>
      <dd className="font-medium tabular-nums">
        {formatNumber(value)}
        {suffix && <span className="ml-1.5 text-xs font-normal text-muted-foreground">{suffix}</span>}
      </dd>
    </div>
  )
}
