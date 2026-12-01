"use client"

import { isInReviewQueue } from "@/lib/reports/report-status-groups"
import * as React from "react"
import Link from "next/link"
import { ArrowUpRight, CheckCircle2, FileText } from "lucide-react"

import type { RealReportItem } from "@/lib/manager-dashboard-types"
import { ReportReviewModal } from "./report-review-modal"
import { ChecklistStatusBadge } from "@/components/es-dashboard/checklist-status-badge"
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table"

interface ManagerPendingReviewCardProps {
  reports: RealReportItem[]
  viewerRole?: string
}

function calculateAgeInDays(date: Date | string, now: number): number {
  const created = new Date(date).getTime()
  const diffDays = Math.max(1, Math.floor((now - created) / (1000 * 60 * 60 * 24)))
  return diffDays
}

function formatDateIndo(date: Date | string): string {
  try {
    const d = new Date(date)
    return d.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
  } catch {
    return "-"
  }
}

export function ManagerPendingReviewCard({
  reports,
  viewerRole = "ADMIN HO",
}: ManagerPendingReviewCardProps) {
  const [selectedReport, setSelectedReport] = React.useState<RealReportItem | null>(null)
  const [isModalOpen, setIsModalOpen] = React.useState(false)
  const [now, setNow] = React.useState(() => Date.now())

  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  // V14.6H: only reports waiting at this viewer's own stage (all stages for HO/admin), never a
  // fallback to non-pending reports, and never reports whose Form 014/065 is still incomplete.
  const queue = reports.filter((r) => isInReviewQueue(r, viewerRole))
  const pendingReports = queue.slice(0, 5)

  const handleOpenReview = (report: RealReportItem) => {
    setSelectedReport(report)
    setIsModalOpen(true)
  }

  return (
    <>
      <div className="flex h-full flex-col justify-between rounded-card border border-border bg-card p-5 sm:p-6">
        <div>
          {/* Card Header matching BMC Dashboard screenshot */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-border">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
                  Laporan Menunggu Review
                </h2>
                <span className="inline-flex items-center rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-strong">
                  {queue.length} Antrean
                </span>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Estimasi dan penyelesaian pekerjaan yang perlu segera ditinjau.
              </p>
            </div>

            <Link
              href="/dashboard/reports"
              className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              Buka tabel
              <ArrowUpRight className="size-3.5 text-muted-foreground" />
            </Link>
          </div>

          {/* Table Container */}
          <div className="mt-4 overflow-x-auto">
            {pendingReports.length === 0 ? (
              <div className="py-12 text-center">
                <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <CheckCircle2 className="size-5 text-emerald-600" />
                </div>
                <p className="mt-2 text-xs font-bold text-muted-foreground">
                  Semua Laporan Sudah Direview
                </p>
                <p className="text-xs text-muted-foreground">
                  Tidak ada antrean laporan pending untuk saat ini.
                </p>
              </div>
            ) : (
              <Table className="w-full text-left border-collapse text-xs">
                <TableHeader>
                  <TableRow className="border-b border-border text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <TableHead className="h-auto whitespace-normal pb-3 pr-4 font-bold">Laporan</TableHead>
                    <TableHead className="h-auto whitespace-normal pb-3 px-4 font-bold">Lokasi & Target</TableHead>
                    <TableHead className="h-auto whitespace-normal pb-3 px-3 font-bold text-center">Status</TableHead>
                    <TableHead className="h-auto whitespace-normal pb-3 pl-3 font-bold text-right">Umur</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-border">
                  {pendingReports.map((report) => {
                    const ageDays = calculateAgeInDays(report.createdAt, now)

                    return (
                      <TableRow
                        key={report.id}
                        onClick={() => handleOpenReview(report)}
                        className="group cursor-pointer transition-colors hover:bg-muted/80"
                      >
                        {/* Laporan Col */}
                        <TableCell className="whitespace-normal py-3.5 pr-4 align-top">
                          <div className="flex items-center gap-1 font-bold text-brand-strong group-hover:underline">
                            <span>{report.reportCode || `ENG-${report.id.slice(0, 8).toUpperCase()}`}</span>
                            <ArrowUpRight className="size-3 text-brand-strong transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {formatDateIndo(report.createdAt)}
                          </p>
                        </TableCell>

                        {/* Lokasi & Target Col */}
                        <TableCell className="whitespace-normal py-3.5 px-4 align-top">
                          <p className="font-bold text-foreground line-clamp-1">
                            {report.area.name} {report.room ? `: ${report.room.name}` : report.equipment ? `: ${report.equipment.name}` : ""}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Teknisi: {report.author.name} ({report.author.role || "ES"})
                          </p>
                        </TableCell>

                        {/* Status Col */}
                        <TableCell className="whitespace-normal py-3.5 px-3 align-top text-center">
                          <ChecklistStatusBadge status={report.status} />
                        </TableCell>

                        {/* Umur Col */}
                        <TableCell className="whitespace-normal py-3.5 pl-3 align-top text-right">
                          <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground border border-border">
                            {ageDays} hari
                          </span>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </div>
        </div>

        {/* Footer Hint */}
        <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
          <span>Menampilkan 5 laporan teratas dari database riil</span>
          <Link
            href="/dashboard/reports"
            className="font-semibold text-brand-strong hover:underline"
          >
            Lihat semua laporan &rarr;
          </Link>
        </div>
      </div>

      {/* Review Modal Dialog */}
      <ReportReviewModal
        report={selectedReport}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        viewerRole={viewerRole}
      />
    </>
  )
}
