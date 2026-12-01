"use client"

import { useState } from "react"
import Link from "next/link"
import { Search, ChevronRight, FileText, RotateCcw, Clock, ClipboardList, Wrench, CheckCircle2, type LucideIcon } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FilterChip } from "@/components/ui/filter-chip"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { Field, FieldLabel } from "@/components/ui/field"
import { SpartaFilterSelect } from "@/components/ui/sparta-filter-select"
import { ChecklistStatusBadge } from "./checklist-status-badge"
import { SpartaStatusBadge } from "@/components/shared/sparta-status-badge"
import { EsNavigationShell } from "./es-navigation-shell"
import { CHECKLIST_STATUS_LABELS } from "@/lib/reports/checklist-status-labels"
import { wibDate, monthLabel } from "@/lib/tasks/preventive-metrics"
import type { EsReportRow } from "@/lib/reports/es-navigation-data"
import { ReportDecisionReason } from "./report-decision-reason"

const kinds = [{ value: "ALL", label: "Semua" }, { value: "ROUTINE", label: "Rutin PIC" }, { value: "INCIDENTAL", label: "Non-Rutin" }, { value: "GENERAL", label: "General Checklist" }]
const approvals = ["PENDING_COORD", "PENDING_MANAGER", "PENDING_REQUESTER"]
const waiting = ["WAITING_PJU", "WAITING_PB", "WAITING_PARTS"]
// Accent pass 2: tinted count tiles by meaning (DESIGN.md Tinted-Tile Rule).
const groups: { label: string; value: string; Icon: LucideIcon; tone: string; icon: string }[] = [
  { label: "Perlu Revisi", value: "NEEDS_REVISION", Icon: RotateCcw, tone: "bg-amber-50 text-amber-900", icon: "bg-white/70 text-amber-800" },
  { label: "Menunggu ACC", value: "APPROVAL", Icon: Clock, tone: "bg-muted text-foreground", icon: "bg-card text-muted-foreground" },
  { label: "Menunggu Tindak Lanjut", value: "WAITING", Icon: ClipboardList, tone: "bg-brand-soft text-foreground", icon: "bg-card text-brand-strong" },
  { label: "Sedang Dikerjakan", value: "IN_PROGRESS", Icon: Wrench, tone: "bg-brand text-ink", icon: "bg-white/40 text-ink" },
  { label: "Selesai", value: "COMPLETED", Icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-900", icon: "bg-white/70 text-emerald-700" },
]
const matchesStatus = (r: EsReportRow, status: string) => status === "ALL" || (status === "APPROVAL" ? approvals.includes(r.status) && !r.pendingFollowUp : status === "WAITING" ? waiting.includes(r.status) || r.pendingFollowUp : r.status === status)

export function EsReportsView({ reports, email, initialStatus = "ALL" }: { reports: EsReportRow[]; email: string; initialStatus?: string }) {
  const [status, setStatus] = useState(Object.prototype.hasOwnProperty.call(CHECKLIST_STATUS_LABELS, initialStatus) ? initialStatus : "ALL")
  const [query, setQuery] = useState("")
  const [kind, setKind] = useState("ALL")
  const [month, setMonth] = useState("ALL")
  const months = [...new Set(reports.map(r => wibDate(r.createdAt).slice(0, 7)))].sort().reverse()
  const base = reports.filter(r => (kind === "ALL" || r.kind === kind) && (month === "ALL" || wibDate(r.createdAt).startsWith(month)))
  const shown = base.filter(r => matchesStatus(r, status) && [r.code, r.target, r.area, r.form, r.period].some(v => v.toLowerCase().includes(query.trim().toLowerCase())))
  const options = [{ value: "ALL", label: "Semua status" }, { value: "APPROVAL", label: "Menunggu ACC" }, { value: "WAITING", label: "Menunggu Tindak Lanjut" }, ...Object.entries(CHECKLIST_STATUS_LABELS).map(([value,label]) => ({value,label}))]
  return <EsNavigationShell email={email} title="Laporan" description="Pantau status dan lanjutkan laporan pekerjaan Anda.">
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{groups.map(g => <button key={g.value} type="button" aria-pressed={status === g.value} onClick={() => setStatus(status === g.value ? "ALL" : g.value)} className={cn("flex min-h-28 flex-col items-start justify-between gap-3 rounded-xl p-3 text-left transition-[box-shadow,filter] hover:brightness-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", g.tone, status === g.value && "ring-2 ring-ink ring-offset-2 ring-offset-background")}><span className={cn("grid size-8 place-items-center rounded-lg", g.icon)}><g.Icon aria-hidden="true" className="size-4" /></span><span className="flex flex-col gap-0.5"><span className="text-xs font-medium">{g.label}</span><span className="text-2xl font-semibold tabular-nums">{base.filter(r => matchesStatus(r,g.value)).length}</span></span></button>)}</div>
    <Card><CardContent className="space-y-3"><div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input className="h-11 pl-9" aria-label="Cari laporan" placeholder="Cari nomor laporan, equipment, ruangan..." value={query} onChange={e => setQuery(e.target.value)} /></div><div className="flex flex-wrap gap-2">{kinds.map(k => <FilterChip key={k.value} selected={kind === k.value} onClick={() => setKind(k.value)}>{k.label}</FilterChip>)}</div><div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Field className="min-w-0 gap-2">
        <FieldLabel htmlFor="report-month-filter">
          Bulan pembuatan
        </FieldLabel>

        <SpartaFilterSelect
          id="report-month-filter"
          ariaLabel="Bulan pembuatan laporan"
          value={month}
          onValueChange={setMonth}
          options={[
            { value: "ALL", label: "Semua bulan" },
            ...months.map((m) => ({
              value: m,
              label: monthLabel(m),
            })),
          ]}
        />
      </Field>

      <Field className="min-w-0 gap-2">
        <FieldLabel htmlFor="report-status-filter">
          Status laporan
        </FieldLabel>

        <SpartaFilterSelect
          id="report-status-filter"
          ariaLabel="Filter status laporan"
          value={status}
          onValueChange={setStatus}
          options={options}
        />
      </Field>
    </div></CardContent></Card>
    <div className="flex items-center justify-between"><h2 className="font-semibold">Daftar Laporan</h2><span className="text-xs text-muted-foreground">{shown.length} dari {base.length}</span></div>
    {shown.length === 0 ? <Card><CardContent className="py-6 text-center text-sm text-muted-foreground">Tidak ada laporan sesuai filter.</CardContent></Card> : shown.map(r => <Link key={r.code} href={`/dashboard/reports/${encodeURIComponent(r.code)}`} className="group block rounded-card focus-visible:outline-2 focus-visible:outline-ring"><Card size="sm" className="transition-colors group-hover:border-brand-tint"><CardHeader><div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-strong"><FileText aria-hidden="true" className="size-5"/></span><div className="min-w-0 flex-1 space-y-1"><p className="break-all font-mono text-xs text-muted-foreground">{r.code}</p><CardTitle className="break-words">{r.target}</CardTitle><p className="text-xs text-muted-foreground">{r.area} · {kinds.find(k=>k.value===r.kind)?.label} · {r.form}</p><p className="text-xs text-muted-foreground">{r.period}</p><div className="pt-1">{r.pendingFollowUp ? <SpartaStatusBadge label="Lengkapi form tindak lanjut" tone="revision" /> : <ChecklistStatusBadge status={r.status}/>}</div>{r.revision && <><ReportDecisionReason kind="revision" info={r.revision} /><p className="text-xs font-semibold text-brand-strong">Buka untuk memperbaiki laporan</p></>}{r.rejection && <ReportDecisionReason kind="rejection" info={r.rejection} />}</div><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-brand-strong"/></div></CardHeader></Card></Link>)}
  </EsNavigationShell>
}
