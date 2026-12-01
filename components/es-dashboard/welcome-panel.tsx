import Link from "next/link"
import { ShieldAlert, ShieldCheck } from "lucide-react"

import type { EsDashboardUserContext } from "@/lib/es-dashboard-types"
import { getTodoPreview } from "@/lib/tasks/todo-priority"
import type { UserTodoSummary } from "@/lib/tasks/todo-service"

type WelcomePanelProps = {
  user: EsDashboardUserContext | null
  todoData: UserTodoSummary
  hasActivePermit: boolean
}

/**
 * Accent pass: the BES dashboard hero (One-Hero Rule in DESIGN.md). Greeting, work-permit state and the
 * active-task progress in one ember surface; the To Do panel below keeps the counts and the task list.
 */
export function WelcomePanel({ user, todoData, hasActivePermit }: WelcomePanelProps) {
  const displayName = user?.name || "Engineering Support"
  const areaLabel = user?.location || user?.branchName || "Area operasional"
  const summary = getTodoPreview(todoData.tasks)
  const percent = summary.total ? Math.round((summary.completed / summary.total) * 100) : null
  const PermitIcon = hasActivePermit ? ShieldCheck : ShieldAlert

  return (
    <section aria-labelledby="welcome-heading" className="bg-hero flex flex-col gap-4 rounded-card p-5">
      <div className="flex flex-col gap-1">
        <p className="text-xs font-medium text-white">Engineering Support · {areaLabel}</p>
        <h2 id="welcome-heading" className="text-2xl font-semibold tracking-tight text-balance text-white">
          Selamat datang, {displayName}
        </h2>
      </div>

      <Link
        href="#work-permit-section"
        className="flex min-h-11 items-center gap-3 rounded-xl bg-ink/30 px-3 py-2 text-white transition-colors hover:bg-ink/40 focus-visible:outline-2 focus-visible:outline-white"
      >
        <PermitIcon aria-hidden="true" className="size-5 shrink-0" />
        <span className="flex min-w-0 flex-col">
          <span className="text-sm font-semibold">
            {hasActivePermit ? "Izin kerja MED/003 aktif" : "Izin kerja MED/003 belum aktif"}
          </span>
          <span className="text-xs text-white">
            {hasActivePermit ? "Tugas checklist bisa dikerjakan" : "Ajukan izin sebelum mengerjakan tugas"}
          </span>
        </span>
      </Link>

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2 text-white">
          <span className="text-xs">Progres tugas aktif</span>
          <span className="text-sm font-semibold tabular-nums">
            {percent === null ? "Belum ada target" : `${summary.completed}/${summary.total} selesai`}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div
            className="flex h-3 flex-1 overflow-hidden rounded-full border border-white/40"
            role="progressbar"
            aria-label="Progres tugas aktif"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent ?? undefined}
            aria-valuetext={percent === null ? "Belum ada target" : `${percent}%`}
          >
            <div className="h-full rounded-full bg-white" style={{ width: `${percent ?? 0}%` }} />
            <div className="h-full flex-1 bg-[repeating-linear-gradient(135deg,rgb(255_255_255/0.35)_0_2px,transparent_2px_8px)]" />
          </div>
          <span className="text-2xl font-semibold tracking-tight text-white tabular-nums">
            {percent === null ? "–" : `${percent}%`}
          </span>
        </div>
      </div>
    </section>
  )
}
