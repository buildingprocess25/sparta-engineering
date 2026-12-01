import { FileText, TimerReset } from "lucide-react"

import type { EsDashboardStat } from "@/lib/es-dashboard-types"
import { cn } from "@/lib/utils"

type StatsGridProps = {
  stats: EsDashboardStat[]
}

const statIcons = {
  silver: FileText,
  orange: TimerReset,
}

/** U3: flat summary — divided rows instead of one card per number. */
export function StatsGrid({ stats }: StatsGridProps) {
  return (
    <section aria-labelledby="stats-heading" className="flex flex-col gap-3">
      <h2 id="stats-heading" className="text-lg font-semibold tracking-tight">Ringkasan Laporan</h2>
      <dl className="flex flex-col divide-y divide-border border-y border-border">
        {stats.map(({ title, value, description, tone }) => {
          const Icon = statIcons[tone]
          return (
            <div key={title} className="flex items-start gap-3 py-3">
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-lg",
                  tone === "orange" ? "bg-brand-soft text-brand-strong" : "bg-muted text-muted-foreground",
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <dt className="text-sm font-medium">{title}</dt>
                <dd className="text-xs leading-relaxed text-muted-foreground">{description}</dd>
              </div>
              <dd className="text-2xl font-semibold tracking-tight tabular-nums">{value}</dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}
