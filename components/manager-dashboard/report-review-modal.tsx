"use client"

import * as React from "react"
import Link from "next/link"
import {
  CheckCircle2,
  FileCheck2,
  History,
  Image as ImageIcon,
  RotateCcw,
  Wrench,
  X,
  XCircle,
} from "lucide-react"

import type { RealReportItem } from "@/lib/manager-dashboard-types"
import { reviewReportDecision } from "@/app/dashboard/reports/actions"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ChecklistStatusBadge } from "@/components/es-dashboard/checklist-status-badge"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertDialogTitle, AlertDialogDescription } from "@/components/ui/alert-dialog"
import { SpartaAlertDialog } from "@/components/shared/sparta-alert-dialog"
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { needsChecklistFollowUp } from "@/lib/reports/checklist-follow-up"
import { extractReportNotesSummary } from "@/lib/reports/report-notes"
import { ReportNotesPanel } from "@/components/reports/report-notes-panel"
import { RevisionFieldWorkOption } from "@/components/reports/revision-field-work-option"
import { REVIEW_DECISION_COPY } from "@/lib/reports/review-decision-copy"
import { startActionToast } from "@/lib/ui/action-toast"

interface ReportReviewModalProps {
  report: RealReportItem | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
  viewerRole?: string
}

type DialogMode = "NONE" | "APPROVE" | "REVISION" | "REJECT"

type ReviewChecklistItem = {
  id?: string
  label?: string
  condition?: string
  notes?: string
  photos?: unknown[]
  handler?: string
  repairFormName?: string
  repairForm?: string
}

export function ReportReviewModal(props: ReportReviewModalProps) {
  if (!props.isOpen || !props.report) return null
  return <ReportReviewSession key={props.report.id} {...props} report={props.report} />
}

function ReportReviewSession({
  report,
  onClose,
  onSuccess,
  viewerRole = "MANAGER",
}: Omit<ReportReviewModalProps, "isOpen" | "report"> & { report: RealReportItem }) {
  const [activeTab, setActiveTab] = React.useState<"checklist" | "defect" | "history">("checklist")
  const [activeDialog, setActiveDialog] = React.useState<DialogMode>("NONE")
  const [decisionNotes, setDecisionNotes] = React.useState("")
  const [requiresFieldWork, setRequiresFieldWork] = React.useState(false)
  const [notesError, setNotesError] = React.useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [decisionFinished, setDecisionFinished] = React.useState(false)
  const decisionLock = React.useRef(false)
  const [feedbackToast, setFeedbackToast] = React.useState<{ text: string; error?: boolean } | null>(null)

  const closeTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  React.useEffect(() => () => {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current)
  }, [])

  const payload: unknown = report.checklistPayload
  let itemsList: ReviewChecklistItem[] = []
  if (payload && typeof payload === "object" && "items" in payload && Array.isArray(payload.items)) {
    itemsList = payload.items as ReviewChecklistItem[]
  }
  const notesSummary = extractReportNotesSummary(report)

  const defectiveItems = itemsList.filter(
    (i) => i.condition === "RUSAK" || i.condition === "REPAIR"
  )

  const isPendingCoord = report.status === "PENDING_COORD"
  const isPendingManager = report.status === "PENDING_MANAGER"
  const isCompleted = report.status === "COMPLETED"
  const isDraft = report.status === "DRAFT"
  const isRejected = report.status === "REJECTED"

  const canApprove = !needsChecklistFollowUp(report.checklistPayload) && (
    (viewerRole === "COORD" && isPendingCoord) || (viewerRole === "MANAGER" && isPendingManager)
  )

  const handleConfirmDecision = async () => {
    if (!canApprove || activeDialog === "NONE" || decisionLock.current) return
    if (activeDialog === "REVISION" && !decisionNotes.trim()) {
      setNotesError(REVIEW_DECISION_COPY.reject_revision.notesRequired)
      return
    }

    if (activeDialog === "REJECT" && !decisionNotes.trim()) {
      setNotesError(REVIEW_DECISION_COPY.reject.notesRequired)
      return
    }

    decisionLock.current = true
    setIsSubmitting(true)
    setFeedbackToast(null)
    let decision: "approve" | "reject_revision" | "reject" = "approve"
    if (activeDialog === "REVISION") decision = "reject_revision"
    if (activeDialog === "REJECT") decision = "reject"

    // V14.6K: progress notification while the server records the decision; the modal shows the result.
    const notice = startActionToast(
      decision === "approve" ? "Memproses persetujuan laporan…" : decision === "reject_revision" ? "Mengirim permintaan revisi…" : "Memproses penolakan permanen…",
    )
    let res
    try {
      res = await reviewReportDecision(report.id, decision, decisionNotes.trim(), new Date(report.updatedAt).toISOString(), {
        requiresFieldWork: decision === "reject_revision" && requiresFieldWork,
      })
    } catch {
      notice.dismiss()
      decisionLock.current = false
      setIsSubmitting(false)
      setFeedbackToast({ text: "Keputusan belum dapat dikonfirmasi. Muat ulang laporan sebelum mencoba kembali.", error: true })
      return
    }
    notice.dismiss()
    setIsSubmitting(false)

    if (res.error) {
      decisionLock.current = false
      setFeedbackToast({ text: res.error, error: true })
    } else {
      setDecisionFinished(true)
      setFeedbackToast({ text: res.message || "Berhasil memproses keputusan." })
      setActiveDialog("NONE")
      if (onSuccess) onSuccess()
      closeTimer.current = setTimeout(() => {
        setFeedbackToast(null)
        onClose()
      }, 1500)
    }
  }

  return (
    <Dialog
      open={true}
      onOpenChange={(open) => {
        if (
          !open &&
          !isSubmitting &&
          !decisionLock.current &&
          activeDialog === "NONE"
        ) {
          onClose()
        }
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] w-full flex-col gap-0 overflow-hidden rounded-lg border border-border bg-white p-0 sm:max-w-4xl"
      >
        <DialogDescription className="sr-only">
          Pemeriksaan hasil checklist, temuan dan riwayat persetujuan laporan.
        </DialogDescription>
        {/* Feedback */}
        {feedbackToast && activeDialog === "NONE" && (
          <Alert role={feedbackToast.error ? "alert" : "status"}
            className={cn(
              "px-5 py-3 text-xs font-bold border-b flex items-center justify-between",
              feedbackToast.error
                ? "bg-red-50 border-red-200 text-red-800"
                : "bg-emerald-50 border-emerald-200 text-emerald-800"
            )}
          >
            <AlertDescription className="text-current">{feedbackToast.text}</AlertDescription>
            <Button variant="ghost"
              type="button"
              onClick={() => setFeedbackToast(null)}
              aria-label="Tutup notifikasi"
              className="text-muted-foreground hover:text-foreground"
            >
              ✕
            </Button>
          </Alert>
        )}

        {/* Top Header Bar */}
        <div className="border-b border-border bg-card px-5 py-4 text-foreground">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="rounded-md bg-brand-soft px-2 py-0.5 font-mono text-xs font-semibold text-brand-strong">
                  {report.reportCode || "Laporan Tanpa Kode"}
                </span>
                <span className="text-muted-foreground">•</span>
                <span className="text-xs text-muted-foreground">
                  Form: {report.formCode || "FRM_TSM_005"}
                </span>
                <span className="text-muted-foreground">•</span>
                <span className="text-xs text-muted-foreground">
                  {report.area.name} ({report.area.type})
                </span>
                <ChecklistStatusBadge status={report.status} payload={report.checklistPayload} />
              </div>

              <DialogTitle className="mt-2 text-base sm:text-lg font-semibold text-foreground leading-tight">
                {(payload !== null && typeof payload === "object" && "formName" in payload &&
                  typeof payload.formName === "string" && payload.formName) ||
                  `Laporan Pemeliharaan Area ${report.area.name}`}
              </DialogTitle>
              {/* Audit 2026-12-02: this quick view lists photo counts only; reviewers open the full detail
                  to see the photos before deciding. */}
              {report.reportCode && (
                <div className="mt-3">
                  <Button
                    nativeButton={false}
                    variant="outline"
                    render={<Link href={`/dashboard/reports/${encodeURIComponent(report.reportCode)}`} />}
                  >
                    <ImageIcon aria-hidden="true" data-icon="inline-start" />
                    Buka detail lengkap & foto
                  </Button>
                </div>
              )}
            </div>

            <Button variant="ghost"
              type="button"
              disabled={isSubmitting || activeDialog !== "NONE"}
              onClick={onClose}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              aria-label="Tutup jendela review"
            >
              <X className="size-5" />
            </Button>
          </div>
        </div>

        {/* Workbench Tab Navigation */}
        <div className="flex border-b border-border bg-muted px-5 overflow-x-auto scrollbar-none">
          <Button variant="ghost"
            type="button"
            onClick={() => setActiveTab("checklist")}
            className={cn(
              "flex items-center gap-2 border-b-2 py-3 px-3.5 text-xs font-bold whitespace-nowrap transition-colors",
              activeTab === "checklist"
                ? "border-brand text-foreground bg-white"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <FileCheck2 className="size-4 text-emerald-600" />
            <span>1. Hasil Checklist ({itemsList.length})</span>
          </Button>

          <Button variant="ghost"
            type="button"
            onClick={() => setActiveTab("defect")}
            className={cn(
              "flex items-center gap-2 border-b-2 py-3 px-3.5 text-xs font-bold whitespace-nowrap transition-colors",
              activeTab === "defect"
                ? "border-brand text-foreground bg-white"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <Wrench className="size-4 text-red-600" />
            <span>2. Temuan Rusak & Estimasi ({defectiveItems.length})</span>
          </Button>

          <Button variant="ghost"
            type="button"
            onClick={() => setActiveTab("history")}
            className={cn(
              "flex items-center gap-2 border-b-2 py-3 px-3.5 text-xs font-bold whitespace-nowrap transition-colors",
              activeTab === "history"
                ? "border-brand text-foreground bg-white"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <History className="size-4 text-muted-foreground" />
            <span>3. Audit Log Approval</span>
          </Button>
        </div>

        {/* Tab Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* TAB 1: HASIL CHECKLIST */}
          {activeTab === "checklist" && (
            <div className="space-y-4">
              {/* Meta row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-lg border border-border p-3 bg-muted/50">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Teknisi ES (Author)</p>
                  <p className="text-xs font-bold text-foreground mt-1">{report.author.name}</p>
                  <p className="text-xs text-muted-foreground">NIK: {report.author.NIK} • {report.author.branchName}</p>
                </div>

                <div className="rounded-lg border border-border p-3 bg-muted/50">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Lokasi / Fasilitas</p>
                  <p className="text-xs font-bold text-foreground mt-1">Area {report.area.name}</p>
                  <p className="text-xs text-muted-foreground">Ruangan: {report.room?.name || "Semua Ruangan Area"}</p>
                </div>

                <div className="rounded-lg border border-border p-3 bg-muted/50">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Tanggal Inspeksi</p>
                  <p className="text-xs font-bold text-foreground mt-1">
                    {new Date(report.createdAt).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </p>
                  <p className="text-xs text-muted-foreground">Periode: {report.period || "MONTHLY"} ({report.periodKey || "-"})</p>
                </div>
              </div>

              {/* Catatan BES dan reviewer sebelumnya (V14.6A) */}
              <ReportNotesPanel
                {...notesSummary}
                showItemNotes={itemsList.length === 0}
                description="Catatan pengajuan BES dan catatan reviewer sebelumnya. Catatan per item tampil di tabel di bawah."
              />

              {/* Checklist Parameters Table */}
              <div className="rounded-lg border border-border overflow-hidden bg-white">
                <Table className="w-full text-left text-xs">
                  <TableHeader className="border-b border-border bg-muted text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <TableRow>
                      <TableHead className="whitespace-normal py-2.5 px-3">Parameter Cek</TableHead>
                      <TableHead className="whitespace-normal py-2.5 px-3">Kondisi</TableHead>
                      <TableHead className="whitespace-normal py-2.5 px-3">Catatan Temuan</TableHead>
                      <TableHead className="whitespace-normal py-2.5 px-3 text-right">Foto Bukti</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-border">
                    {itemsList.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="whitespace-normal py-6 text-center text-muted-foreground">
                          Data checklist belum diisi atau masih draft awal.
                        </TableCell>
                      </TableRow>
                    ) : (
                      itemsList.map((item, idx) => (
                        <TableRow key={idx} className="hover:bg-muted/50">
                          <TableCell className="whitespace-normal py-2.5 px-3 font-semibold text-foreground">
                            {item.label || item.id}
                          </TableCell>
                          <TableCell className="whitespace-normal py-2.5 px-3">
                            <span
                              className={cn(
                                "rounded px-2 py-0.5 text-xs font-bold uppercase",
                                item.condition === "BAIK" && "bg-emerald-100 text-emerald-800",
                                item.condition === "RUSAK" && "bg-red-100 text-red-800",
                                item.condition === "REPAIR" && "bg-amber-100 text-amber-800",
                                !item.condition && "bg-muted text-muted-foreground"
                              )}
                            >
                              {item.condition || "BAIK"}
                            </span>
                          </TableCell>
                          <TableCell className="whitespace-normal py-2.5 px-3 text-muted-foreground">
                            {item.notes || "-"}
                          </TableCell>
                          <TableCell className="whitespace-normal py-2.5 px-3 text-right">
                            {item.photos && item.photos.length > 0 ? (
                              <span className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground border border-border">
                                <ImageIcon className="size-3" />
                                {item.photos.length} Foto
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">-</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* TAB 2: TEMUAN RUSAK & ESTIMASI */}
          {activeTab === "defect" && (
            <div className="space-y-4">
              {defectiveItems.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-8 text-center bg-muted">
                  <CheckCircle2 className="mx-auto size-8 text-emerald-500" />
                  <p className="mt-2 text-xs font-bold text-foreground">
                    Tidak Ditemukan Kerusakan Fisik
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Seluruh item checklist berstatus BAIK. Tidak memerlukan form estimasi biaya perbaikan.
                  </p>
                </div>
              ) : (
                defectiveItems.map((item, idx) => (
                  <div key={idx} className="rounded-lg border border-red-200 bg-red-50/20 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-bold text-red-800">
                          {item.condition}
                        </span>
                        <h4 className="text-xs font-black text-foreground">{item.label}</h4>
                      </div>
                      {item.handler && (
                        <span className="text-xs text-muted-foreground font-medium">
                          Pelaksana: <span className="font-bold text-foreground">{item.handler}</span>
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-white rounded-lg p-3 border border-border">
                      <div>
                        <p className="text-xs font-bold text-muted-foreground uppercase">Catatan Masalah</p>
                        <p className="font-semibold text-foreground mt-0.5">{item.notes || "Perlu perbaikan"}</p>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-muted-foreground uppercase">Form Tindak Lanjut</p>
                        <p className="font-semibold text-brand-strong mt-0.5">{item.repairFormName || item.repairForm || "-"}</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: AUDIT LOG APPROVAL */}
          {activeTab === "history" && (
            <div className="space-y-4">
              <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
                <div className="relative">
                  <span className="absolute -left-6 top-0.5 size-3 rounded-full bg-emerald-500 ring-4 ring-white" />
                  <p className="text-xs font-bold text-foreground">1. Laporan Disubmit oleh Teknisi ES</p>
                  <p className="text-xs text-muted-foreground">
                    Oleh: {report.author.name} ({report.author.NIK}) • {new Date(report.createdAt).toLocaleString("id-ID")}
                  </p>
                </div>

                <div className="relative">
                  <span
                    className={cn(
                      "absolute -left-6 top-0.5 size-3 rounded-full ring-4 ring-white",
                      isPendingCoord ? "bg-amber-500" : isDraft ? "bg-input" : "bg-emerald-500"
                    )}
                  />
                  <p className="text-xs font-bold text-foreground">2. Review Coordinator ES (Level BMC)</p>
                  <p className="text-xs text-muted-foreground">
                    {isPendingCoord
                      ? "Menunggu validasi Coordinator."
                      : isDraft
                      ? "Masih dalam draft revisi teknisi."
                      : "Telah divalidasi Coordinator."}
                  </p>
                </div>

                <div className="relative">
                  <span
                    className={cn(
                      "absolute -left-6 top-0.5 size-3 rounded-full ring-4 ring-white",
                      isCompleted ? "bg-emerald-500" : isRejected ? "bg-red-500" : "bg-input"
                    )}
                  />
                  <p className="text-xs font-bold text-foreground">3. Approval Final Manager (Level BNM)</p>
                  <p className="text-xs text-muted-foreground">
                    {isCompleted
                      ? "Telah disetujui final dan diarsipkan."
                      : isRejected
                      ? "Laporan ditolak."
                      : "Menunggu persetujuan Manager setelah Coordinator."}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Action Decision Footer Bar (BMC/BNM Pattern) */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-t border-border bg-muted px-5 py-3.5 gap-3">
          <div className="text-xs text-muted-foreground">
            {isCompleted ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 font-bold">
                <CheckCircle2 className="size-4" />
                Laporan telah resmi disetujui final (Selesai).
              </span>
            ) : isRejected ? (
              <span className="inline-flex items-center gap-1.5 text-red-700 font-bold">
                <XCircle className="size-4" />
                Laporan ini ditolak permanen dan tidak dapat dikirim ulang.
              </span>
            ) : (
              <span>Pemeriksaan laporan pemeliharaan oleh pimpinan operasional.</span>
            )}
          </div>

          {canApprove && (
            <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
              {/* Reject */}
              <Button variant="ghost"
                type="button"
                disabled={isSubmitting || decisionFinished}
                onClick={() => { setFeedbackToast(null); setActiveDialog("REJECT") }}
                className="flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-50 transition-colors"
              >
                <XCircle className="size-3.5" />
                <span>Tolak Permanen</span>
              </Button>

              {/* Revision */}
              <Button variant="ghost"
                type="button"
                disabled={isSubmitting || decisionFinished}
                onClick={() => { setFeedbackToast(null); setRequiresFieldWork(false); setActiveDialog("REVISION") }}
                className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-50 transition-colors"
              >
                <RotateCcw className="size-3.5" />
                <span>Minta Revisi</span>
              </Button>

              {/* Approve */}
              <Button variant="ghost"
                type="button"
                disabled={isSubmitting || decisionFinished}
                onClick={() => { setFeedbackToast(null); setActiveDialog("APPROVE") }}
                className="flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-black text-foreground hover:bg-brand-hover transition-colors"
              >
                <CheckCircle2 className="size-4" />
                <span>
                  {viewerRole === "COORD" ? "Validasi & Teruskan ke Manager" : "Setujui Final"}
                </span>
              </Button>
            </div>
          )}
        </div>

      {/* Decision Dialogs */}
      <SpartaAlertDialog
        open={activeDialog !== "NONE"}
        onOpenChange={(open) => { if (!open && !isSubmitting) setActiveDialog("NONE") }}
        busy={isSubmitting}
        tone={activeDialog === "REJECT" ? "error" : activeDialog === "REVISION" ? "warning" : "confirm"}
      >
        {feedbackToast?.error && (
          <Alert variant="destructive">
            <AlertDescription>{feedbackToast.text}</AlertDescription>
          </Alert>
        )}
        <div>
            {activeDialog === "APPROVE" && (
              <>
                <AlertDialogTitle className="text-center text-base font-bold text-foreground">
                  {viewerRole === "COORD" ? "Validasi Laporan Ini?" : "Setujui Final Laporan Ini?"}
                </AlertDialogTitle>
                <AlertDialogDescription className="mt-1 text-center text-xs leading-relaxed text-muted-foreground">
                  {viewerRole === "COORD"
                    ? "Laporan checklist teknisi akan divalidasi dan diteruskan ke antrean review Manager."
                    : "Laporan akan berstatus selesai dan diarsipkan ke riwayat pemeliharaan engineering."}
                </AlertDialogDescription>

                <Label className="mt-3 block text-xs font-bold text-muted-foreground">
                  Catatan persetujuan (opsional)
                  <Textarea
                    rows={3}
                    value={decisionNotes}
                    disabled={isSubmitting}
                    onChange={(e) => {
                      setDecisionNotes(e.target.value)
                      if (notesError) setNotesError(null)
                    }}
                    placeholder="Tambahkan catatan persetujuan jika diperlukan..."
                    className="mt-1.5 w-full rounded-lg border border-border p-2.5 text-xs font-normal text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                  />
                </Label>

                <div className="mt-4 flex items-center justify-end gap-2">
                  <Button variant="ghost"
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setActiveDialog("NONE")}
                    className="rounded-lg border border-border px-3.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
                  >
                    Batal
                  </Button>
                  <Button variant="ghost"
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleConfirmDecision}
                    className="rounded-lg bg-brand px-4 py-1.5 text-xs font-black text-foreground hover:bg-brand-hover disabled:opacity-50"
                  >
                    {isSubmitting ? "Memproses..." : "Ya, Setujui"}
                  </Button>
                </div>
              </>
            )}

            {activeDialog === "REVISION" && (
              <>
                <AlertDialogTitle className="text-center text-base font-bold text-foreground">
                  Kembalikan Laporan untuk Revisi
                </AlertDialogTitle>
                <AlertDialogDescription className="mt-1 text-center text-xs leading-relaxed text-muted-foreground">
                  {REVIEW_DECISION_COPY.reject_revision.consequence}
                </AlertDialogDescription>

                <div className="mt-3">
                  <Label htmlFor="review-revision-notes" className="block text-xs font-bold text-muted-foreground mb-1">
                    Catatan Revisi <span className="text-red-500">* Wajib</span>
                  </Label>
                  <Textarea
                    id="review-revision-notes"
                    aria-invalid={!!notesError}
                    rows={3}
                    value={decisionNotes}
                    disabled={isSubmitting}
                    onChange={(e) => {
                      setDecisionNotes(e.target.value)
                      if (notesError) setNotesError(null)
                    }}
                    placeholder="Tuliskan bagian parameter atau temuan yang wajib diperbaiki teknisi..."
                    className="w-full rounded-lg border border-border p-2.5 text-xs text-foreground focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                  {notesError && (
                    <p role="alert" className="mt-1 text-xs text-red-600 font-medium">{notesError}</p>
                  )}
                </div>

                <div className="mt-3">
                  <RevisionFieldWorkOption
                    id="modal-review-field-work"
                    checked={requiresFieldWork}
                    onCheckedChange={setRequiresFieldWork}
                    disabled={isSubmitting}
                  />
                </div>

                <div className="mt-4 flex items-center justify-end gap-2">
                  <Button variant="ghost"
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setActiveDialog("NONE")}
                    className="rounded-lg border border-border px-3.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
                  >
                    Batal
                  </Button>
                  <Button variant="ghost"
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleConfirmDecision}
                    className="rounded-lg bg-amber-700 px-4 py-1.5 text-xs font-bold text-white hover:bg-amber-800 disabled:opacity-50"
                  >
                    {isSubmitting ? "Mengirim..." : "Kirim Catatan Revisi"}
                  </Button>
                </div>
              </>
            )}

            {activeDialog === "REJECT" && (
              <>
                <AlertDialogTitle className="text-center text-base font-bold text-foreground">
                  Tolak Laporan Permanen
                </AlertDialogTitle>
                <AlertDialogDescription className="mt-1 text-center text-xs leading-relaxed text-muted-foreground">
                  {REVIEW_DECISION_COPY.reject.consequence}
                </AlertDialogDescription>

                <div className="mt-3">
                  <Label htmlFor="review-rejection-notes" className="block text-xs font-bold text-muted-foreground mb-1">
                    Alasan Penolakan <span className="text-red-500">* Wajib</span>
                  </Label>
                  <Textarea
                    id="review-rejection-notes"
                    aria-invalid={!!notesError}
                    rows={3}
                    value={decisionNotes}
                    disabled={isSubmitting}
                    onChange={(e) => {
                      setDecisionNotes(e.target.value)
                      if (notesError) setNotesError(null)
                    }}
                    placeholder="Tulis alasan resmi penolakan laporan..."
                    className="w-full rounded-lg border border-border p-2.5 text-xs text-foreground focus:border-red-500 focus:ring-1 focus:ring-red-500 outline-none"
                  />
                  {notesError && (
                    <p role="alert" className="mt-1 text-xs text-red-600 font-medium">{notesError}</p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-end gap-2">
                  <Button variant="ghost"
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setActiveDialog("NONE")}
                    className="rounded-lg border border-border px-3.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
                  >
                    Batal
                  </Button>
                  <Button variant="ghost"
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleConfirmDecision}
                    className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {isSubmitting ? "Menolak..." : "Tolak Permanen"}
                  </Button>
                </div>
              </>
            )}
        </div>
      </SpartaAlertDialog>
      </DialogContent>
    </Dialog>
  )
}
