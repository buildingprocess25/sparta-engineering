import { ShieldCheck } from "lucide-react"

import { SectionHeading } from "@/components/es-dashboard/section-heading"
import { getPreventiveProgressSummary } from "@/lib/es-dashboard-data"

type ProgressSummaryProps = {
  total?: number
  completed?: number
  percentage?: number
}

export async function ProgressSummary(props: ProgressSummaryProps) {
  const fallback = await getPreventiveProgressSummary()
  const total = props.total ?? fallback.total
  const completed = props.completed ?? fallback.completed
  const percentage = props.percentage ?? fallback.percentage
  
  return (
    <section className="mt-8">
      <SectionHeading kicker="Rekap" title="Tugas Preventif Anda" />
      <div className="mt-3 rounded-lg border border-border bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <ShieldCheck className="text-brand-strong" aria-hidden="true" />
            CHECKLIST RUTIN
          </div>
          <span className="text-sm text-muted-foreground">{completed} / {total} selesai</span>
        </div>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Periode ini, Anda telah menyelesaikan {percentage}% dari total area yang diwajibkan.
        </p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-border">
          <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${percentage}%` }} />
        </div>
      </div>
    </section>
  )
}
