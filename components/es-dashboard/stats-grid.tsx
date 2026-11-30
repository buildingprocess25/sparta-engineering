import { FileText, TimerReset } from "lucide-react"

import { SectionHeading } from "@/components/es-dashboard/section-heading"
import type { EsDashboardStat } from "@/lib/es-dashboard-types"
import { cn } from "@/lib/utils"
import {
  Card,
  CardHeader,
  CardTitle,
  CardAction,
  CardContent,
  CardDescription,
} from "@/components/ui/card"

type StatsGridProps = {
  stats: EsDashboardStat[]
}

const statIcons = {
  silver: FileText,
  orange: TimerReset,
}

export function StatsGrid({ stats }: StatsGridProps) {
  return (
    <section className="mt-8">
      <SectionHeading kicker="Stats Laporan" title="Ringkasan" />
      <div className="mt-3 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        {stats.map((item) => (
          <StatCard key={item.title} {...item} />
        ))}
      </div>
    </section>
  )
}

function StatCard({ value, title, description, tone }: EsDashboardStat) {
  const Icon = statIcons[tone]

  return (
    <Card className="min-w-0 gap-3">
      <CardHeader className="items-center">
        <CardTitle className="text-sm font-medium">
          {title}
        </CardTitle>

        <CardAction>
          <div
            className={cn(
              "flex size-9 items-center justify-center rounded-lg",
              tone === "orange"
                ? "bg-accent text-accent-foreground"
                : "bg-muted text-muted-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
          </div>
        </CardAction>
      </CardHeader>

      <CardContent className="space-y-1">
        <p className="break-words text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
          {value}
        </p>

        <CardDescription className="text-xs leading-relaxed">
          {description}
        </CardDescription>
      </CardContent>
    </Card>
  )
}
