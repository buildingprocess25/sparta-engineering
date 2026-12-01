import Link from "next/link"
import { Building2, CheckCircle2, ChevronRight, LockKeyhole, Wrench } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { getTodoPreview } from "@/lib/tasks/todo-priority"
import type { UserTodoSummary } from "@/lib/tasks/todo-service"
import { cn } from "@/lib/utils"

const dateFormat = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric" })
const periodLabels: Record<string, string> = { WEEKLY: "Mingguan", MONTHLY: "Bulanan", QUARTERLY: "3 Bulanan", SEMESTER: "6 Bulanan" }

/** U3: flat section — tonal count tiles and divided task rows, no card wrapper. */
export function TodoSummaryPanel({ todoData, hasActivePermit }: { todoData: UserTodoSummary; hasActivePermit: boolean }) {
  const summary = getTodoPreview(todoData.tasks)
  const percent = summary.total ? Math.round((summary.completed / summary.total) * 100) : null
  const counts = [
    { label: "Total", count: summary.total, status: "ALL", tone: "bg-muted text-foreground" },
    { label: "Belum Preventif", count: summary.pending, status: "PENDING", tone: "bg-brand-soft text-brand-strong" },
    { label: "Sudah Preventif", count: summary.completed, status: "COMPLETED", tone: "bg-emerald-50 text-emerald-800" },
    { label: "Terlewat", count: summary.overdue, status: "OVERDUE", tone: "bg-red-50 text-red-800" },
  ]

  return (
    <section aria-labelledby="todo-heading" className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 id="todo-heading" className="text-lg font-semibold tracking-tight">To Do List PIC</h2>
          <p className="text-sm text-muted-foreground">Ringkasan tugas aktif dan prioritas Anda.</p>
        </div>
        <Link className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-medium text-brand-strong hover:underline" href="/dashboard/checklists">
          Lihat semua <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
        {counts.map((item) => (
          <Link
            key={item.status}
            href={`/dashboard/checklists${item.status === "ALL" ? "" : `?status=${item.status}`}`}
            className={cn("rounded-lg p-3 transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-ring", item.tone)}
          >
            <p className="text-xs font-medium">{item.label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{item.count}</p>
          </Link>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex justify-between gap-2 text-xs">
          <span className="text-muted-foreground">Progres tugas aktif</span>
          <span className="font-semibold tabular-nums">
            {percent === null ? "Belum ada target" : `${percent}% · ${summary.completed}/${summary.total}`}
          </span>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Progres tugas aktif"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent ?? undefined}
          aria-valuetext={percent === null ? "Belum ada target" : `${percent}%`}
        >
          <div className="h-full rounded-full bg-brand" style={{ width: `${percent ?? 0}%` }} />
        </div>
        <Link className="inline-flex min-h-11 w-fit items-center gap-1 text-xs font-medium text-brand-strong hover:underline" href="/dashboard/preventive">
          Lihat analisis preventif <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      </div>

      <div className="flex items-baseline justify-between gap-2 border-t border-border pt-4">
        <h3 className="text-sm font-semibold">Tugas prioritas</h3>
        <span className="text-xs text-muted-foreground tabular-nums">
          {summary.preview.length} dari {summary.remaining} tugas
        </span>
      </div>

      {!hasActivePermit && summary.preview.length > 0 && (
        <div className="flex gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
          <LockKeyhole aria-hidden="true" className="size-4 shrink-0" />
          <p>
            Aktifkan izin kerja MED/003 sebelum mengerjakan tugas.{" "}
            <Link href="#work-permit-section" className="font-semibold underline">Lihat izin kerja</Link>.
          </p>
        </div>
      )}

      {!summary.preview.length && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CheckCircle2 aria-hidden="true" className="size-5 text-emerald-700" />
          {summary.total ? "Tidak ada tugas yang perlu dikerjakan saat ini." : "Belum ada tugas PIC yang tercatat."}
        </p>
      )}

      {summary.preview.length > 0 && (
        <ul className="flex flex-col divide-y divide-border">
          {summary.preview.map((task) => {
            const Icon = task.objectType === "EQUIPMENT" ? Wrench : Building2
            const href = hasActivePermit && task.formSlug
              ? `/dashboard/reports/new/checklist/${task.formSlug}?taskId=${encodeURIComponent(task.id)}`
              : null
            const overdue = task.status === "OVERDUE"
            return (
              <li key={task.id} className="flex flex-col gap-2 py-3 first:pt-0">
                <div className="flex items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold break-words">{task.objectName}</p>
                    <p className="mt-0.5 text-xs break-words text-muted-foreground">
                      {task.formCode} · {periodLabels[task.period] ?? task.period}
                      {task.areaName ? ` · ${task.areaName}` : ""}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">Batas: {dateFormat.format(new Date(task.targetDate))}</p>
                  </div>
                  <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-medium", overdue ? "bg-red-50 text-red-800" : "bg-brand-soft text-brand-strong")}>
                    {overdue ? "Terlewat" : "Belum Preventif"}
                  </span>
                </div>
                {href ? (
                  <Link href={href} className={buttonVariants({ size: "sm", className: "min-h-11 self-start sm:min-h-9" })}>
                    Kerjakan Checklist <ChevronRight aria-hidden="true" data-icon="inline-end" />
                  </Link>
                ) : (
                  <p className="text-xs text-muted-foreground">{!hasActivePermit ? "Menunggu izin kerja MED/003" : "Form belum tersedia. Hubungi BEC."}</p>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {summary.remaining > 3 && (
        <Link href="/dashboard/checklists" className={buttonVariants({ variant: "outline", className: "w-full" })}>
          Lihat seluruh tugas ({summary.remaining})
        </Link>
      )}
    </section>
  )
}
