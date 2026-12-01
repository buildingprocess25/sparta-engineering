"use client"

import { DashboardNotifications } from "@/components/dashboard-notifications"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  History,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  User,
  Wrench,
  X,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { triggerReportPdfUploadAction } from "@/lib/actions/checklist"
import { executeReportSparePartAction, reviewReportDecision } from "@/app/dashboard/reports/actions"
import type { ChecklistPayload, ChecklistPayloadItem } from "@/lib/checklists/payload"
import { getChecklistConditionDisplay } from "@/lib/checklists/condition-display"
import { PALLET_MOVER_CATEGORIES } from "@/lib/checklists/frm-ts-016"
import { FORKLIFT_MONTHLY_CATEGORIES } from "@/lib/checklists/frm-ts-029"
import { GENSET_CATEGORIES } from "@/lib/checklists/frm-ts-022"
import { getChecklistConfig } from "@/lib/checklists/registry"
import {
  FORM_065_LABEL,
  getReportItems,
  hasCostEstimateFollowUp,
  hasForm065FollowUp,
  needsChecklistFollowUp,
  REPAIR_TANPA_BIAYA,
  REPAIR_TANPA_BIAYA_LABEL,
  requiresRequesterReview,
  needsStockPickup,
} from "@/lib/reports/checklist-follow-up"
import {
  COMPLETION_EVIDENCE_LABELS,
  readStoredCompletionEvidence,
} from "@/lib/reports/completion-evidence"
import { ReportPhotoPreview } from "@/components/reports/report-photo-preview"
import { getReviewSubmittedAt, getReportCompletedAt, mergeReportHistory } from "@/lib/reports/report-timestamps"
import {
  formatChecklistPeriodLabel,
  getReportCompletenessSummary,
  hasExecutionAction,
  getEffectiveStageDecisions,
  normalizeApprovalHistory,
  normalizeExecutionHistory,
} from "@/lib/reports/report-display"
import type { ChecklistRevisionHistory } from "@/lib/reports/checklist-revision-history"
import { extractReportNotesSummary } from "@/lib/reports/report-notes"
import { ReportNotesPanel } from "@/components/reports/report-notes-panel"
import { RevisionFieldWorkOption } from "@/components/reports/revision-field-work-option"
import { REVIEW_DECISION_COPY } from "@/lib/reports/review-decision-copy"
import { CompletionEvidencePanel } from "@/components/es-dashboard/completion-evidence-panel"
import { Badge } from "@/components/ui/badge"
import { ChecklistStatusBadge } from "@/components/es-dashboard/checklist-status-badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { SpartaAlertDialog } from "@/components/shared/sparta-alert-dialog"
import {
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { RevisionHistory } from "@/components/reports/checklist-revision-history"
import { startActionToast } from "@/lib/ui/action-toast"

export interface ReportDetailViewProps {
  report: {
    id: string
    reportCode: string
    status: string
    category: string
    period: string | null
    periodKey: string | null
    formCode: string | null
    isSafe: boolean
    createdAt: string
    updatedAt: string
    finalPdfDriveUrl: string | null
    finalPdfFolderUrl: string | null
    area: {
      id: string
      name: string
      code: string
      type: string
    }
    room?: {
      id: string
      name: string
      code: string
    } | null
    equipment?: {
      id: string
      name: string
      code: string
      unitNo?: number
      branchName?: string | null
    } | null
    author: {
      NIK: string
      name: string
      role: string
      branchName: string | null
    }
    checklistPayload: unknown
    approvalHistory?: unknown
    executionHistory?: unknown
    revisions: ChecklistRevisionHistory[]
    workPermit?: {
      id: string
      permitCode: string
      status: string
    } | null
  }
  userRole?: string
  currentUser?: {
    name: string
    NIK: string
    role: string
    email: string
  }
}

type TabKey = "checklist" | "pekerjaan" | "dokumentasi" | "riwayat" | "aksi"
type ChecklistFilter = "semua" | "bermasalah" | "ada_foto"
type ReviewDecision = Parameters<typeof reviewReportDecision>[1]

type FollowUp065 = {
  jenis?: string
  namaUnit?: string
  merk?: string
  nomorUnit?: string
  nomorTiketProblem?: string
  analisa?: string
  tindakan?: string
  parts?: {
    id?: string
    namaPart?: string
    nomorPart?: string
    asalPart?: string
    jumlahPart?: number
  }[]
}

type Material014 = {
  id?: string
  namaBarang?: string
  jumlah?: number | string
  satuan?: string
  hargaUnit?: number | string
  total?: number | string
}

type FollowUp014 = {
  totalCost?: number | string
  materials?: Material014[]
  catatan?: string
}

type ReportItem = ChecklistPayloadItem & {
  followUp065?: FollowUp065
  followUp014?: FollowUp014
  followUpData?: FollowUp065 & FollowUp014
}

function getFollowUp065(item: ReportItem): FollowUp065 | undefined {
  return item.followUp065 ??
    (item.repairForm === "SAT/FRM/TS/065_REV:00_161020" ? item.followUpData : undefined)
}

function getFollowUp014(item: ReportItem): FollowUp014 | undefined {
  return item.followUp014 ??
    (item.repairForm === "SAT/FRM/TSM/014_REV:000_060423" ? item.followUpData : undefined)
}

function getMaterials014(followUp?: FollowUp014): Material014[] {
  return Array.isArray(followUp?.materials)
    ? followUp.materials.filter((material) => material && typeof material === "object")
    : []
}

function readMaterialNumber(value: unknown): number | null {
  if (typeof value === "string") {
    const text = value.trim()
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) return null
    value = Number(text)
  }

  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null
}

function getMaterialSubtotal(material: Material014): number | null {
  const savedSubtotal = readMaterialNumber(material.total)
  if (savedSubtotal !== null) return savedSubtotal

  const quantity = readMaterialNumber(material.jumlah)
  const unitPrice = readMaterialNumber(material.hargaUnit)
  if (quantity === null || unitPrice === null) return null

  return readMaterialNumber(quantity * unitPrice)
}

function getItemEstimate(item: ReportItem): number | null {
  const followUp = getFollowUp014(item)
  if (!followUp) return null

  const totals = getMaterials014(followUp).map(getMaterialSubtotal)
  if (totals.length > 0 && totals.every((total) => total !== null)) {
    return totals.reduce((sum, total) => sum + total, 0)
  }

  return readMaterialNumber(followUp.totalCost)
}

function formatIndoDateTime(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    if (!Number.isFinite(d.getTime())) return "-"
    const datePart = d.toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    const timePart = d.toLocaleTimeString("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
    return `${datePart}, ${timePart.replace(":", ".")} WIB`
  } catch {
    return "-"
  }
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount)
}

function getDefaultItemsForForm(formCode: string): ChecklistPayloadItem[] {
  const code = (formCode || "").toUpperCase()
  if (code.includes("FRM_TS_016")) {
    return PALLET_MOVER_CATEGORIES.flatMap((cat) =>
      cat.items.map((item) => ({
        id: item.id,
        label: item.label,
        condition: "BAIK" as const,
        photos: [],
      }))
    )
  }
  if (code.includes("FRM_TS_029")) {
    return FORKLIFT_MONTHLY_CATEGORIES.flatMap((cat) =>
      cat.items.map((item) => ({
        id: item.id,
        label: item.label,
        condition: "BAIK" as const,
        photos: [],
      }))
    )
  }
  if (code.includes("FRM_TS_022")) {
    return GENSET_CATEGORIES.flatMap((cat) =>
      cat.items.map((item) => ({
        id: item.id,
        label: item.label,
        condition: "BAIK" as const,
        photos: [],
      }))
    )
  }
  const config = getChecklistConfig(formCode)
  if (config?.items) {
    return config.items.map((item, idx) => ({
      id: item.id || `A${idx + 1}`,
      label: item.label,
      condition: "BAIK" as const,
      photos: [],
    }))
  }
  return []
}

export function ReportDetailView({
  report,
  userRole = "MANAGER",
  currentUser,
}: ReportDetailViewProps) {
  const router = useRouter()
  const [reviewDecision, setReviewDecision] = React.useState<ReviewDecision | null>(null)
  const [reviewNotes, setReviewNotes] = React.useState("")
  const [reviewRequiresFieldWork, setReviewRequiresFieldWork] = React.useState(false)
  const [reviewFeedback, setReviewFeedback] = React.useState<{
    message: string
    isError: boolean
  } | null>(null)
  const [isReviewPending, startReview] = React.useTransition()
  const [activeTab, setActiveTab] = React.useState<TabKey>("checklist")
  const [checklistFilter, setChecklistFilter] = React.useState<ChecklistFilter>("semua")
  const [searchItem, setSearchItem] = React.useState("")
  const [isGeneratingPdf, setIsGeneratingPdf] = React.useState(false)
  const [pdfSuccessMessage, setPdfSuccessMessage] = React.useState<string | null>(null)
  const [pdfErrorMessage, setPdfErrorMessage] = React.useState<string | null>(null)
  const [currentPdfUrl, setCurrentPdfUrl] = React.useState<string | null>(report.finalPdfDriveUrl)
  const [selectedPhoto, setSelectedPhoto] = React.useState<{ url: string; title: string } | null>(null)
  const [isExecutionPending, startExecution] = React.useTransition()
  const [executionFeedback, setExecutionFeedback] = React.useState<{ message: string; isError: boolean } | null>(null)
  const [execReferenceNo, setExecReferenceNo] = React.useState("")
  const [execNotes, setExecNotes] = React.useState("")
  const [syncedVersion, setSyncedVersion] = React.useState<{ base: string; latest: string } | null>(null)
  const currentReportVersion =
    syncedVersion && syncedVersion.base === report.updatedAt ? syncedVersion.latest : report.updatedAt
  const setCurrentReportVersion = React.useCallback(
    (nextVersion: string) => {
      setSyncedVersion({ base: report.updatedAt, latest: nextVersion })
    },
    [report.updatedAt],
  )

  // V14.6K: progress notification text per action.
  const REVIEW_EXECUTION_MESSAGES = {
    PROCESS_PJU: "Mencatat proses PJU Online…",
    PROCESS_PB: "Mencatat proses PB…",
    PICKUP_STOCK: "Mencatat pengambilan stock barang…",
    START_WORK: "Memulai pekerjaan…",
    FINISH_WORK: "Menyimpan penyelesaian pekerjaan…",
  } as const

  function handleExecuteAction(
    action: "PROCESS_PJU" | "PROCESS_PB" | "PICKUP_STOCK" | "START_WORK" | "FINISH_WORK",
  ) {
    startExecution(async () => {
      const notice = startActionToast(REVIEW_EXECUTION_MESSAGES[action])
      try {
        const result = await executeReportSparePartAction(
          report.id,
          action,
          execNotes,
          currentReportVersion,
          execReferenceNo.trim() ? { referenceNo: execReferenceNo.trim() } : undefined,
        )
        if (!result.success) {
          notice.error(result.error || "Gagal memproses pelaksanaan pekerjaan.")
          setExecutionFeedback({ message: result.error || "Gagal memproses pelaksanaan pekerjaan.", isError: true })
          return
        }
        notice.success(result.message || "Aksi berhasil diproses.")
        setExecReferenceNo("")
        setExecNotes("")
        setExecutionFeedback({ message: result.message || "Aksi berhasil diproses.", isError: false })
        router.refresh()
      } catch {
        notice.error("Gagal memproses pelaksanaan pekerjaan. Periksa koneksi lalu coba lagi.")
        setExecutionFeedback({ message: "Gagal memproses pelaksanaan pekerjaan.", isError: true })
      }
    })
  }

  const payload = (report.checklistPayload as ChecklistPayload) || {}

  // Fallback to form template items if payload.items is empty (e.g. DRAFT reports)
  const rawItems: ReportItem[] = React.useMemo(() => {
    const savedItems = getReportItems(report.checklistPayload)
    return savedItems.length ? savedItems : getDefaultItemsForForm(report.formCode || "")
  }, [report.checklistPayload, report.formCode])

  // Items classification
  const isFindingCondition = React.useCallback((condition?: string | null) => {
    const cond = (condition || "").toUpperCase()
    return (
      cond.includes("RUSAK") ||
      cond.includes("REPAIR") ||
      cond.includes("URGENT") ||
      cond.includes("ADJUST")
    )
  }, [])

  const itemsWithIssues = React.useMemo(() => {
    return rawItems.filter((it) => isFindingCondition(it.condition))
  }, [rawItems, isFindingCondition])

  const workItems = React.useMemo(() => {
    const issueIds = new Set(itemsWithIssues.map((item) => item.id))
    return rawItems.filter((item) => issueIds.has(item.id) || Boolean(getFollowUp014(item)))
  }, [itemsWithIssues, rawItems])

  const itemsWithPhotos = React.useMemo(() => {
    return rawItems.filter((it) => Array.isArray(it.photos) && it.photos.length > 0)
  }, [rawItems])

  const totalPhotosCount = React.useMemo(() => {
    return rawItems.reduce((acc, it) => acc + (Array.isArray(it.photos) ? it.photos.length : 0), 0)
  }, [rawItems])

  const totalEstimasi = rawItems.reduce<number | null>((total, item) => {
    const estimate = getItemEstimate(item)
    return estimate === null ? total : (total ?? 0) + estimate
  }, null)

  // Filtered items
  const filteredItems = React.useMemo(() => {
    return rawItems.filter((it) => {
      if (checklistFilter === "bermasalah") {
        if (!isFindingCondition(it.condition)) {
          return false
        }
      }
      if (checklistFilter === "ada_foto") {
        if (!Array.isArray(it.photos) || it.photos.length === 0) return false
      }
      if (searchItem.trim()) {
        const q = searchItem.toLowerCase()
        const matchesLabel = (it.label || "").toLowerCase().includes(q)
        const matchesId = (it.id || "").toLowerCase().includes(q)
        const matchesNotes = (it.notes || "").toLowerCase().includes(q)
        if (!matchesLabel && !matchesId && !matchesNotes) return false
      }
      return true
    })
  }, [rawItems, checklistFilter, searchItem, isFindingCondition])

  // Category grouping
  const isPalletMover = (report.formCode || "").toUpperCase().includes("FRM_TS_016")
  const isForkliftMonthly = (report.formCode || "").toUpperCase().includes("FRM_TS_029")
  const isGenset = (report.formCode || "").toUpperCase().includes("FRM_TS_022")

  const groupedCategories = React.useMemo(() => {
    if (isPalletMover) {
      return PALLET_MOVER_CATEGORIES.map((cat) => {
        const itemIds = new Set(cat.items.map((i) => i.id))
        const categoryItems = filteredItems.filter((it) => itemIds.has(it.id))
        const issuesInCat = categoryItems.filter((it) => {
          const c = (it.condition || "").toUpperCase()
          return c.includes("RUSAK") || c.includes("REPAIR") || c.includes("URGENT")
        }).length
        const photosInCat = categoryItems.reduce(
          (acc, it) => acc + (Array.isArray(it.photos) ? it.photos.length : 0),
          0
        )
        return {
          id: cat.id,
          title: cat.title,
          items: categoryItems,
          issuesCount: issuesInCat,
          photosCount: photosInCat,
        }
      }).filter((g) => g.items.length > 0)
    }

    if (isForkliftMonthly) {
      return FORKLIFT_MONTHLY_CATEGORIES.map((cat) => {
        const itemIds = new Set(cat.items.map((i) => i.id))
        const categoryItems = filteredItems.filter((it) => itemIds.has(it.id))
        const issuesInCat = categoryItems.filter((it) => {
          const c = (it.condition || "").toUpperCase()
          return c.includes("RUSAK") || c.includes("REPAIR") || c.includes("URGENT")
        }).length
        const photosInCat = categoryItems.reduce(
          (acc, it) => acc + (Array.isArray(it.photos) ? it.photos.length : 0),
          0
        )
        return {
          id: cat.id,
          title: cat.title,
          items: categoryItems,
          issuesCount: issuesInCat,
          photosCount: photosInCat,
        }
      }).filter((g) => g.items.length > 0)
    }

    if (isGenset) {
      return GENSET_CATEGORIES.map((cat) => {
        const itemIds = new Set(cat.items.map((i) => i.id))
        const categoryItems = filteredItems.filter((it) => itemIds.has(it.id))
        const issuesInCat = categoryItems.filter((it) => {
          const c = (it.condition || "").toUpperCase()
          return c.includes("RUSAK") || c.includes("REPAIR") || c.includes("URGENT")
        }).length
        const photosInCat = categoryItems.reduce(
          (acc, it) => acc + (Array.isArray(it.photos) ? it.photos.length : 0),
          0
        )
        return {
          id: cat.id,
          title: cat.title,
          items: categoryItems,
          issuesCount: issuesInCat,
          photosCount: photosInCat,
        }
      }).filter((g) => g.items.length > 0)
    }

    // Default grouping for general forms
    const formConfig = getChecklistConfig(report.formCode || "")
    const formTitle = formConfig?.formName || payload.formName || `FORM PEMERIKSAAN ${report.formCode || ""}`

    return [
      {
        id: "default",
        title: formTitle,
        items: filteredItems,
        issuesCount: itemsWithIssues.length,
        photosCount: totalPhotosCount,
      },
    ]
  }, [isPalletMover, isForkliftMonthly, isGenset, filteredItems, itemsWithIssues.length, totalPhotosCount, payload.formName, report.formCode])

  // Handle PDF Sync Action
  async function handleSyncPdf() {
    setIsGeneratingPdf(true)
    setPdfSuccessMessage(null)
    setPdfErrorMessage(null)
    const notice = startActionToast("Membuat ulang PDF dan menyinkronkan ke Google Drive…")
    try {
      const res = await triggerReportPdfUploadAction(report.reportCode)
      if (res.ok) {
        notice.success("PDF diperbarui dan tersinkron ke Google Drive.")
        setPdfSuccessMessage("Dokumen PDF berhasil diperbarui dan disinkronkan ke Google Drive!")
        if (res.pdfDriveUrl) {
          setCurrentPdfUrl(res.pdfDriveUrl)
        }
      } else {
        notice.error(res.error || "Gagal memperbarui dokumen PDF.")
        setPdfErrorMessage(res.error || "Gagal memperbarui dokumen PDF.")
      }
    } catch {
      notice.error("Terjadi kesalahan jaringan saat memperbarui PDF.")
      setPdfErrorMessage("Terjadi kesalahan jaringan saat memperbarui PDF.")
    } finally {
      setIsGeneratingPdf(false)
    }
  }

  function openReviewDecision(decision: ReviewDecision) {
    setReviewDecision(decision)
    setReviewNotes("")
    setReviewRequiresFieldWork(false)
    setReviewFeedback(null)
  }

  const REVIEW_DECISION_LOADING: Record<string, string> = {
    approve: "Memproses persetujuan laporan…",
    reject_revision: "Mengirim permintaan revisi…",
    reject: "Memproses penolakan permanen…",
  }

  function confirmReviewDecision() {
    if (!reviewDecision || isReviewPending) return
    const decision = reviewDecision
    const notes = reviewNotes.trim()

    if (decision !== "approve" && !notes) {
      setReviewFeedback({ message: "Isi catatan keputusan terlebih dahulu.", isError: true })
      return
    }

    startReview(async () => {
      const notice = startActionToast(REVIEW_DECISION_LOADING[decision] ?? "Memproses keputusan…")
      try {
        const result = await reviewReportDecision(report.id, decision, notes, report.updatedAt, {
          requiresFieldWork: decision === "reject_revision" && reviewRequiresFieldWork,
        })
        if (!result.success) {
          notice.error(result.error || "Keputusan review gagal disimpan.")
          setReviewFeedback({
            message: result.error || "Keputusan review gagal disimpan.",
            isError: true,
          })
          return
        }

        notice.success(result.message || "Keputusan tersimpan.")
        setReviewDecision(null)
        setReviewFeedback({ message: result.message, isError: false })
        router.refresh()
      } catch {
        notice.error("Keputusan review belum bisa disimpan. Muat ulang laporan sebelum mencoba lagi.")
        setReviewFeedback({
          message: "Keputusan review belum bisa disimpan. Muat ulang laporan sebelum mencoba lagi.",
          isError: true,
        })
      }
    })
  }

  // Target object & sub
  const targetName =
    report.equipment?.name || report.room?.name || report.area.name
  const targetSub =
    payload.unitNo
      ? `Unit: ${payload.unitNo}`
      : report.equipment?.code || report.room?.code || report.area.code
  const branchName =
    report.equipment?.branchName || report.author.branchName || "HEAD OFFICE"

  // Status badge config
  const isCompleted = report.status === "COMPLETED"
  const isCoord = report.status === "PENDING_COORD"
  const isManager = report.status === "PENDING_MANAGER"
  const isPendingRequester = report.status === "PENDING_REQUESTER"
  const isWaitingPju = report.status === "WAITING_PJU"
  const hasForm014 = hasCostEstimateFollowUp(payload)
  const needsRequester = requiresRequesterReview(payload)
  const isWaitingPb = report.status === "WAITING_PB"
  const isWaitingParts = report.status === "WAITING_PARTS"
  const isInProgress = report.status === "IN_PROGRESS"
  const isDraft = report.status === "DRAFT"
  const needsRevision = report.status === "NEEDS_REVISION"
  const isReviewer = ["COORD", "MANAGER", "REQUESTER", "ADMIN_HO", "SUPER_ADMIN"].includes(userRole || "")
  const canReview =
    !needsChecklistFollowUp(payload) &&
    ((userRole === "COORD" && isCoord) ||
      (userRole === "MANAGER" && isManager) ||
      (userRole === "REQUESTER" && isPendingRequester))
  const isAuthor = currentUser?.NIK === report.author.NIK || userRole === "ES"
  const formConfigForReport = getChecklistConfig(report.formCode || "")
  const periodLabel = formatChecklistPeriodLabel(
    report.period || payload.period,
    report.periodKey || payload.periodKey,
    payload.subPeriodLabel,
  )
  const completeness = getReportCompletenessSummary({
    status: report.status,
    checklistPayload: report.checklistPayload,
    expectedItems: formConfigForReport?.items?.length ?? null,
  })
  const normalizedApproval = React.useMemo(
    () => normalizeApprovalHistory(report.approvalHistory),
    [report.approvalHistory],
  )
  const normalizedExecution = React.useMemo(
    () => normalizeExecutionHistory(report.executionHistory),
    [report.executionHistory],
  )
  const notesSummary = React.useMemo(
    () => extractReportNotesSummary(report),
    [report],
  )
  const storedEvidence = React.useMemo(
    () => readStoredCompletionEvidence(report.checklistPayload),
    [report.checklistPayload],
  )
  const completionPhotoCount = React.useMemo(() => {
    if (!storedEvidence) return 0
    return (
      (storedEvidence.form014?.workPhotos.length ?? 0) +
      (storedEvidence.form014?.receiptPhotos.length ?? 0) +
      (storedEvidence.form014?.refundTransferPhotos.length ?? 0) +
      (storedEvidence.form065?.repairWithUnitPhotos.length ?? 0) +
      (storedEvidence.form065?.selfieWithUserPhotos.length ?? 0)
    )
  }, [storedEvidence])
  const totalCombinedPhotosCount = totalPhotosCount + completionPhotoCount
  const actualCost = storedEvidence?.form014?.actualPurchaseAmount ?? null
  const costVariance =
    totalEstimasi !== null && actualCost !== null ? totalEstimasi - actualCost : null
  const pjuRecorded = hasExecutionAction(report.executionHistory, "PROCESS_PJU")
  const stockPickedUp = hasExecutionAction(report.executionHistory, "PICKUP_STOCK")
  // V14.6N: stock parts must be picked up before work; a repair without parts starts right away.
  const stockRequired = needsStockPickup(report.checklistPayload)

  // V14.6E: approvals of other stages stay valid after a revision returns to the requesting stage.
  const effectiveApprovals = getEffectiveStageDecisions(normalizedApproval, report.status)
  const latestCoordApproval = effectiveApprovals.PENDING_COORD
  const latestMgrApproval = effectiveApprovals.PENDING_MANAGER
  const latestReqApproval = effectiveApprovals.PENDING_REQUESTER
  const has065 = hasForm065FollowUp(payload)

  return (
    <div className="w-full bg-[#fafaf9] text-stone-800 antialiased">
      {/* 1. Header Bar: Breadcrumb & User Shell */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-stone-200/90 bg-white/95 px-4 backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-2 text-xs">
          <Link
            href={isReviewer ? "/dashboard/reports" : "/dashboard"}
            className="flex items-center gap-1.5 font-semibold text-stone-600 hover:text-stone-900 transition-colors"
          >
            <ArrowLeft className="size-3.5 text-stone-400" />
            <span>{isReviewer ? "Laporan Maintenance" : "Kembali ke Dashboard"}</span>
          </Link>
          <ChevronRight className="size-3 text-stone-400" />
          <span className="font-mono font-bold text-stone-900">{report.reportCode}</span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {isReviewer && <DashboardNotifications />}
          <div className="flex items-center gap-2">
            <div className="grid size-8 place-items-center rounded-lg bg-orange-100 text-brand-strong font-bold text-xs border border-orange-200">
              {(currentUser?.name || userRole || "US").slice(0, 2).toUpperCase()}
            </div>
            <div className="hidden sm:block text-left text-xs leading-tight">
              <p className="font-bold text-stone-900">{currentUser?.name || userRole}</p>
              <p className="text-[10px] text-stone-500 font-mono">
                {currentUser?.NIK ? `${currentUser.NIK} • ${currentUser.role}` : currentUser?.email || userRole}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {report.revisions.length > 0 && activeTab !== "riwayat" && (
          <div className="mb-4">
            <Button variant="outline" type="button" onClick={() => setActiveTab("riwayat")} className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-sm font-semibold text-orange-900">
              {needsRevision ? "Perlu Revisi" : "Laporan pernah direvisi"} · Lihat riwayat
            </Button>
          </div>
        )}
        {/* PDF notification banner */}
        {pdfSuccessMessage && (
          <div className="mb-4 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="size-4 text-emerald-600" />
              <span>{pdfSuccessMessage}</span>
            </div>
            <Button variant="ghost" size="icon-xs" aria-label="Tutup notifikasi berhasil"
              type="button"
              onClick={() => setPdfSuccessMessage(null)}
              className="text-emerald-700 hover:text-emerald-900"
            >
              <X className="size-3.5" />
            </Button>
          </div>
        )}
        {pdfErrorMessage && (
          <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-red-600" />
              <span>{pdfErrorMessage}</span>
            </div>
            <Button variant="ghost" size="icon-xs" aria-label="Tutup notifikasi gagal"
              type="button"
              onClick={() => setPdfErrorMessage(null)}
              className="text-red-700 hover:text-red-900"
            >
              <X className="size-3.5" />
            </Button>
          </div>
        )}

        {/* Stage & BES Execution Banner */}
        {isPendingRequester && (
          <div className="mb-4 flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <div className="flex items-center gap-2.5">
              <Clock className="size-4 text-amber-700 animate-pulse shrink-0" />
              <span>
                <strong>Tahap Menunggu Review Requester (WHM / DWHM)</strong>
                {" · "}
                {hasForm014
                  ? "Estimasi biaya Form 014 sedang ditinjau sebelum proses PJU."
                  : "Usulan penggantian spare part Form 065 sedang ditinjau sebelum alokasi stok atau proses PB."}
              </span>
            </div>
          </div>
        )}

        {(isWaitingPju || isWaitingPb || isWaitingParts || isInProgress) && (
          <div className="mb-4 rounded-xl border border-orange-200 bg-brand-soft p-4 text-xs text-ink shadow-2xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3">
                <div className="rounded-lg bg-orange-100 p-2 text-brand-strong shrink-0">
                  <Wrench className="size-4" />
                </div>
                <div>
                  <p className="font-bold text-stone-900">
                    {isWaitingPju
                      ? "Tahap: Menunggu PJU Online (Form 014)"
                      : isWaitingPb
                        ? "Tahap: Menunggu PB (Pengadaan Baru)"
                        : isWaitingParts
                          ? "Tahap: Menunggu Part / Pengambilan Stock"
                          : "Tahap: Sedang Dikerjakan (Perbaikan Unit)"}
                  </p>
                  <p className="text-[11px] text-stone-600 mt-0.5">
                    {isWaitingPju
                      ? "Catat proses PJU Online terlebih dahulu sebelum teknisi memulai pekerjaan di lapangan."
                      : isWaitingPb
                        ? "Usulan disetujui Requester. Lakukan proses pengadaan part (PB) dengan logistik, lalu konfirmasi setelah part siap."
                        : isWaitingParts
                          ? "Catat pengambilan stock barang bila diperlukan dan pastikan Izin Kerja (MED/003) bulan berjalan aktif sebelum memulai."
                          : "Pekerjaan perbaikan sedang berlangsung. Lengkapi seluruh bukti penyelesaian sebelum mengubah status menjadi Selesai."}
                  </p>
                </div>
              </div>
            </div>

            {isAuthor && !isInProgress && (
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Input
                    value={execReferenceNo}
                    disabled={isExecutionPending}
                    onChange={(e) => setExecReferenceNo(e.target.value)}
                    placeholder={
                      isWaitingPju
                        ? "No. PJU Online (opsional)"
                        : isWaitingPb
                          ? "No. PB / Pengadaan (opsional)"
                          : "No. Referensi (opsional)"
                    }
                    className="bg-white h-8 text-xs"
                  />
                  <Input
                    value={execNotes}
                    disabled={isExecutionPending}
                    onChange={(e) => setExecNotes(e.target.value)}
                    placeholder="Catatan pelaksanaan (opsional)"
                    className="bg-white h-8 text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isWaitingPju && (
                    <>
                      <Button variant="default"
                        type="button"
                        disabled={isExecutionPending}
                        onClick={() => handleExecuteAction("PROCESS_PJU")}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-amber-600 px-3 text-xs font-bold text-white shadow-2xs hover:bg-amber-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="size-3.5" />
                        <span>{pjuRecorded ? "Catat Ulang PJU Online" : "Catat Proses PJU Online"}</span>
                      </Button>
                      {pjuRecorded && (
                        <Button variant="default"
                          type="button"
                          disabled={isExecutionPending}
                          onClick={() => handleExecuteAction("START_WORK")}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand px-3 text-xs font-bold text-ink shadow-2xs hover:bg-brand-hover disabled:opacity-50"
                        >
                          <Wrench className="size-3.5" />
                          <span>Mulai Pekerjaan</span>
                        </Button>
                      )}
                    </>
                  )}
                  {isWaitingPb && (
                    <Button variant="default"
                      type="button"
                      disabled={isExecutionPending}
                      onClick={() => handleExecuteAction("PROCESS_PB")}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-amber-600 px-3 text-xs font-bold text-white shadow-2xs hover:bg-amber-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="size-3.5" />
                      <span>Konfirmasi PB Diproses</span>
                    </Button>
                  )}
                  {isWaitingParts && (
                    <>
                      {stockRequired && <Button variant="outline"
                        type="button"
                        disabled={isExecutionPending}
                        onClick={() => handleExecuteAction("PICKUP_STOCK")}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 text-xs font-bold text-stone-800 shadow-2xs hover:bg-stone-50 disabled:opacity-50"
                      >
                        <CheckCircle2 className="size-3.5" />
                        <span>{stockPickedUp ? "Catat Ulang Pengambilan Stock" : "Catat Pengambilan Stock"}</span>
                      </Button>}
                      <Button variant="default"
                        type="button"
                        disabled={isExecutionPending || (stockRequired && !stockPickedUp)}
                        onClick={() => handleExecuteAction("START_WORK")}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand px-3 text-xs font-bold text-ink shadow-2xs hover:bg-brand-hover disabled:opacity-50"
                      >
                        <Wrench className="size-3.5" />
                        <span>Mulai Pekerjaan</span>
                      </Button>
                    </>
                  )}
                </div>
              </div>
            )}

            {isAuthor && isInProgress && (
              <CompletionEvidencePanel
                reportId={report.id}
                reportCode={report.reportCode}
                reportVersion={currentReportVersion}
                onVersionChange={setCurrentReportVersion}
                checklistPayload={report.checklistPayload}
                authorName={report.author.name}
                authorNik={report.author.NIK}
                targetLabel={report.equipment?.name || report.room?.name || report.area.name}
                locationLabel={[report.area.code, report.room?.name].filter(Boolean).join(" — ")}
                disabled={isExecutionPending}
                onSuccess={() => {
                  setExecutionFeedback({
                    message: "Bukti penyelesaian lengkap tersimpan dan laporan berstatus Selesai.",
                    isError: false,
                  })
                  router.refresh()
                }}
              />
            )}

            {executionFeedback && (
              <p
                role={executionFeedback.isError ? "alert" : "status"}
                className={cn("text-[11px] font-semibold", executionFeedback.isError ? "text-red-700" : "text-emerald-700")}
              >
                {executionFeedback.message}
              </p>
            )}
          </div>
        )}

        {/* 2. Hero Header Row (matches sparta-maintenance layout) */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl font-black tracking-tight text-stone-900 sm:text-3xl">
              {report.reportCode}
            </h1>

            {/* Status Badge */}
            <ChecklistStatusBadge status={report.status} payload={report.checklistPayload} />
            {report.workPermit && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 border border-emerald-200">
                <ShieldCheck className="size-3.5 text-emerald-600" />
                <span>Izin Kerja: {report.workPermit.permitCode}</span>
              </span>
            )}

            {/* Badge Item Diperbaiki / Bermasalah */}
            {itemsWithIssues.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-700 border border-stone-200">
                <Wrench className="size-3 text-stone-600" />
                <span>{itemsWithIssues.length} item diperbaiki</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="size-3 text-emerald-600" />
                <span>Kondisi Normal</span>
              </span>
            )}
          </div>

          {/* Action Buttons in Header */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Laporan Final PDF button */}
            <a
              href={userRole === "REQUESTER" && isCompleted ? `/api/reports/${report.reportCode}/pdf` : currentPdfUrl || `/api/reports/${report.reportCode}/pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#111111] px-3.5 text-xs font-bold text-white shadow-2xs hover:bg-[#15253e] transition-colors"
            >
              <FileText className="size-3.5 text-brand-strong" />
              <span>{isCompleted ? "Laporan Final PDF" : "Lihat Draft PDF"}</span>
              <ExternalLink className="size-3 text-stone-400" />
            </a>

            {/* Requester can read the final PDF but cannot regenerate it. */}
            {!(userRole === "REQUESTER" && isCompleted) && (
            <Button variant="outline"
              type="button"
              onClick={handleSyncPdf}
              disabled={isGeneratingPdf}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-stone-300 bg-white px-3.5 text-xs font-bold text-stone-700 shadow-2xs hover:bg-stone-50 transition-colors disabled:opacity-60"
            >
              {isGeneratingPdf ? (
                <Loader2 className="size-3.5 animate-spin text-brand-strong" />
              ) : (
                <RefreshCw className="size-3.5 text-stone-500" />
              )}
              <span>Siapkan Laporan Lengkap PDF</span>
            </Button>
            )}

            {/* Intervensi Action (ES pembuat sebelum Selesai) */}
            {isAuthor && !isCompleted && (
              <Link
                href={`/dashboard/reports/${report.reportCode}/follow-up`}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 text-xs font-semibold text-stone-700 shadow-2xs hover:bg-stone-50 transition-colors"
              >
                <Wrench className="size-3.5 text-stone-500" />
                <span className="hidden sm:inline">Intervensi</span>
              </Link>
            )}
          </div>
        </div>

        {/* 3. Metadata Card (2 Baris persis screenshot sparta-maintenance) */}
        <div className="mt-5 overflow-hidden rounded-xl border border-stone-200/90 bg-white shadow-2xs">
          {/* Baris 1: Target, Lokasi, NIK Teknisi, Nama Teknisi, Cabang */}
          <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-5">
            <div>
              <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Target / Objek
              </p>
              <p className="mt-1 font-bold text-stone-900">{targetName}</p>
              <p className="text-xs text-stone-500">{targetSub}</p>
            </div>

            <div>
              <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Lokasi / Area
              </p>
              <p className="mt-1 font-bold text-stone-900">{report.area.name}</p>
              <p className="text-xs text-stone-500">
                {report.room?.name || report.area.type}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                NIK Teknisi ES
              </p>
              <p className="mt-1 font-mono font-bold text-stone-900">{report.author.NIK}</p>
            </div>

            <div>
              <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Nama Teknisi ES
              </p>
              <p className="mt-1 font-bold text-stone-900">{report.author.name}</p>
            </div>

            <div>
              <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Cabang
              </p>
              <p className="mt-1 font-bold text-stone-900">{branchName}</p>
            </div>
          </div>

          <div className="h-px bg-stone-100" />

          {/* Baris 2: Laporan, Waktu, Biaya, Approval */}
          <div className="grid grid-cols-1 gap-6 bg-stone-50/50 p-5 sm:grid-cols-4">
            {/* Kolom Laporan */}
            <div>
              <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Laporan
              </p>
              <div className="mt-2 space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Periode:</span>
                  <span className="font-bold text-stone-900 text-right">{periodLabel}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Item terisi:</span>
                  <span className="font-bold text-stone-900">
                    {completeness.filledItems}
                    {completeness.expectedItems ? ` / ${completeness.expectedItems}` : ""} item
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Item bermasalah:</span>
                  <span className="font-bold text-red-600">{itemsWithIssues.length} item</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Tindak lanjut:</span>
                  <span className={cn("font-bold text-right", completeness.followUpComplete ? "text-emerald-700" : "text-amber-700")}>
                    {completeness.followUpLabel}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Bukti selesai:</span>
                  <span className={cn("font-bold text-right", completeness.evidenceComplete ? "text-emerald-700" : "text-amber-700")}>
                    {completeness.evidenceLabel}
                  </span>
                </div>
              </div>
            </div>

            {/* Kolom Waktu */}
            <div>
              <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Waktu
              </p>
              <div className="mt-2 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-stone-500">Dibuat:</span>
                  <span className="font-medium text-stone-800">{formatIndoDateTime(report.createdAt)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Update laporan:</span>
                  <span className="font-medium text-stone-800">{formatIndoDateTime(report.updatedAt)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Selesai final:</span>
                  <span className="font-medium text-stone-800">
                    {isCompleted ? (getReportCompletedAt(report) ? formatIndoDateTime(getReportCompletedAt(report)!) : "Tidak tercatat") : "-"}
                  </span>
                </div>
              </div>
            </div>

            {/* Kolom Biaya */}
            <div>
              <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Biaya
              </p>
              <div className="mt-2 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-stone-500">Estimasi:</span>
                  <span className="font-bold text-brand-strong">
                    {totalEstimasi === null ? "-" : formatRupiah(totalEstimasi)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Realisasi:</span>
                  <span className="font-bold text-emerald-600">
                    {actualCost === null ? "-" : formatRupiah(actualCost)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Selisih:</span>
                  <span className="font-bold text-brand-strong">
                    {costVariance === null ? "-" : formatRupiah(costVariance)}
                  </span>
                </div>
              </div>
            </div>

            {/* Kolom Review / Rantai Approval */}
            <div>
              <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Persetujuan
              </p>
              <div className="mt-2 space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Review Coord:</span>
                  <span className="font-bold text-stone-800 text-right">
                    {latestCoordApproval
                      ? latestCoordApproval.decision === "approve"
                        ? `Disetujui (${latestCoordApproval.actorName})`
                        : latestCoordApproval.decision === "reject_revision"
                          ? "Minta Revisi"
                          : "Ditolak Permanen"
                      : isCoord
                        ? "Menunggu Review"
                        : "-"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Review Manager:</span>
                  <span className="font-bold text-stone-800 text-right">
                    {latestMgrApproval
                      ? latestMgrApproval.decision === "approve"
                        ? `Disetujui (${latestMgrApproval.actorName})`
                        : latestMgrApproval.decision === "reject_revision"
                          ? "Minta Revisi"
                          : "Ditolak Permanen"
                      : isManager
                        ? "Menunggu Review"
                        : "-"}
                  </span>
                </div>
                {(needsRequester || has065 || latestReqApproval) && (
                  <div className="flex justify-between gap-2">
                    <span className="text-stone-500">Review Requester:</span>
                    <span className="font-bold text-stone-800 text-right">
                      {latestReqApproval
                        ? latestReqApproval.decision === "approve"
                          ? `Disetujui (${latestReqApproval.actorName})`
                          : latestReqApproval.decision === "reject_revision"
                            ? "Minta Revisi"
                            : "Ditolak Permanen"
                        : isPendingRequester
                          ? "Menunggu Review"
                          : "-"}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Google Drive:</span>
                  <span className="font-medium text-stone-700">
                    {currentPdfUrl ? (
                      <a
                        href={currentPdfUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-brand-strong hover:underline inline-flex items-center gap-1 font-bold"
                      >
                        Tersinkron <ExternalLink className="size-2.5" />
                      </a>
                    ) : (
                      <span className="text-stone-400">Belum diupload</span>
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4. Tabs Navigation Bar */}
        <div className="mt-6 flex border-b border-stone-200 bg-white rounded-t-xl px-2 pt-1 shadow-2xs">
          <Button variant="ghost"
            type="button"
            onClick={() => setActiveTab("checklist")}
            className={cn(
              "h-auto flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition-colors",
              activeTab === "checklist"
                ? "border-[#ff8a2a] text-brand-strong"
                : "border-transparent text-stone-500 hover:text-stone-900"
            )}
          >
            <ClipboardCheck className="size-4" />
            <span>Checklist</span>
            <span className="rounded-md bg-stone-100 px-1.5 py-0.5 text-[10px] font-bold text-stone-700">
              {rawItems.length}
            </span>
          </Button>

          <Button variant="ghost"
            type="button"
            onClick={() => setActiveTab("pekerjaan")}
            className={cn(
              "h-auto flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition-colors",
              activeTab === "pekerjaan"
                ? "border-[#ff8a2a] text-brand-strong"
                : "border-transparent text-stone-500 hover:text-stone-900"
            )}
          >
            <Wrench className="size-4" />
            <span>Pekerjaan & Biaya</span>
            <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
              {workItems.length}
            </span>
          </Button>

          <Button variant="ghost"
            type="button"
            onClick={() => setActiveTab("dokumentasi")}
            className={cn(
              "h-auto flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition-colors",
              activeTab === "dokumentasi"
                ? "border-[#ff8a2a] text-brand-strong"
                : "border-transparent text-stone-500 hover:text-stone-900"
            )}
          >
            <Camera className="size-4" />
            <span>Dokumentasi</span>
            <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
              {totalCombinedPhotosCount}
            </span>
          </Button>

          <Button variant="ghost"
            type="button"
            onClick={() => setActiveTab("riwayat")}
            className={cn(
              "h-auto flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition-colors",
              activeTab === "riwayat"
                ? "border-[#ff8a2a] text-brand-strong"
                : "border-transparent text-stone-500 hover:text-stone-900"
            )}
          >
            <History className="size-4" />
            <span>Riwayat Aktivitas</span>
          </Button>

          {isReviewer && !(userRole === "REQUESTER" && isCompleted) && (
            <Button variant="ghost"
              type="button"
              onClick={() => setActiveTab("aksi")}
              className={cn(
                "h-auto flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition-colors",
                activeTab === "aksi"
                  ? "border-[#ff8a2a] text-brand-strong"
                  : "border-transparent text-stone-500 hover:text-stone-900"
              )}
            >
              <ShieldAlert className="size-4" />
              <span>Aksi Review</span>
            </Button>
          )}
        </div>

        {/* 5. Tab Content: Checklist */}
        {activeTab === "checklist" && (
          <div className="mt-5 space-y-6">
            <ReportNotesPanel {...notesSummary} showItemNotes={false} />
            {/* Sub-Filters Pill & Search */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="ghost" size="sm"
                  type="button"
                  onClick={() => setChecklistFilter("semua")}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                    checklistFilter === "semua"
                      ? "bg-[#111111] text-white shadow-2xs"
                      : "bg-white text-stone-700 border border-stone-200 hover:bg-stone-50"
                  )}
                >
                  Semua ({rawItems.length})
                </Button>
                <Button variant="ghost" size="sm"
                  type="button"
                  onClick={() => setChecklistFilter("bermasalah")}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                    checklistFilter === "bermasalah"
                      ? "bg-[#ff8a2a] text-stone-950 shadow-2xs"
                      : "bg-white text-stone-700 border border-stone-200 hover:bg-stone-50"
                  )}
                >
                  Bermasalah ({itemsWithIssues.length})
                </Button>
                <Button variant="ghost" size="sm"
                  type="button"
                  onClick={() => setChecklistFilter("ada_foto")}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                    checklistFilter === "ada_foto"
                      ? "bg-[#111111] text-white shadow-2xs"
                      : "bg-white text-stone-700 border border-stone-200 hover:bg-stone-50"
                  )}
                >
                  Ada foto ({itemsWithPhotos.length})
                </Button>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-2.5 size-3.5 text-stone-400" />
                <Input
                  type="text"
                  placeholder="Cari item checklist..."
                  value={searchItem}
                  onChange={(e) => setSearchItem(e.target.value)}
                  className="h-8.5 w-full rounded-lg border border-stone-200 bg-white pl-8 pr-3 text-xs placeholder:text-stone-400 focus:border-[#ff8a2a] focus:outline-none"
                />
              </div>
            </div>

            {/* Checklist Groups Table */}
            {groupedCategories.map((group) => (
              <div
                key={group.id}
                className="overflow-hidden rounded-xl border border-stone-200/90 bg-white shadow-2xs"
              >
                {/* Group Category Header */}
                <div className="flex items-center justify-between border-b border-stone-200 bg-stone-50/80 px-4 py-3">
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wide text-stone-900">
                      {group.title}
                    </h3>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      {group.items.length} item ditampilkan
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="rounded-md bg-red-50 px-2 py-0.5 font-bold text-red-700 text-[11px] border border-red-200">
                      {group.issuesCount} bermasalah
                    </span>
                    <span className="rounded-md bg-stone-100 px-2 py-0.5 font-bold text-stone-600 text-[11px]">
                      {group.photosCount} foto
                    </span>
                  </div>
                </div>

                {/* Group Table */}
                <div className="overflow-x-auto">
                  <Table className="w-full text-left text-xs">
                    <TableHeader>
                      <TableRow className="border-b border-stone-200 bg-stone-50/50 text-[11px] font-bold text-stone-500 uppercase tracking-wider">
                        <TableHead className="whitespace-normal py-2.5 px-4 w-16">ID</TableHead>
                        <TableHead className="whitespace-normal py-2.5 px-4">Item</TableHead>
                        <TableHead className="whitespace-normal py-2.5 px-4 w-32">Kondisi</TableHead>
                        <TableHead className="whitespace-normal py-2.5 px-4 w-28">Estimasi</TableHead>
                        <TableHead className="whitespace-normal py-2.5 px-4 w-28">Realisasi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="divide-y divide-stone-100">
                      {group.items.map((item) => {
                        const condDisplay = getChecklistConditionDisplay(item.condition)
                        const badgeStyles: Record<typeof condDisplay.tone, string> = {
                          ok: "bg-emerald-50 text-emerald-700 border-emerald-200",
                          danger: "bg-red-50 text-red-700 border-red-200",
                          urgent: "bg-red-100 text-red-900 border-red-300",
                          warning: "bg-amber-50 text-amber-800 border-amber-200",
                          info: "bg-brand-soft text-brand-strong border-orange-200",
                          neutral: "bg-stone-100 text-stone-600 border-stone-200",
                        }
                        const estimate = getItemEstimate(item)

                        return (
                          <TableRow
                            key={item.id}
                            id={`item-row-${item.id}`}
                            className="hover:bg-stone-50/80 transition-colors"
                          >
                            <TableCell className="whitespace-normal py-3 px-4 font-mono font-bold text-stone-500">
                              {item.id}
                            </TableCell>
                            <TableCell className="whitespace-normal py-3 px-4">
                              <p className="font-bold text-stone-900">{item.label}</p>
                              {item.notes && (
                                <p className="text-[11px] text-stone-500 mt-0.5">
                                  Catatan: {item.notes}
                                </p>
                              )}
                              {Array.isArray(item.photos) && item.photos.length > 0 && (
                                <div className="mt-2 flex items-center gap-2">
                                  {item.photos.map((p, idx) => (
                                    <Button variant="ghost" size="icon-lg"
                                      key={p.fileId || idx}
                                      type="button"
                                      onClick={() =>
                                        setSelectedPhoto({
                                          url: p.url,
                                          title: `${item.label} (Foto ${idx + 1})`,
                                        })
                                      }
                                      className="group relative size-10 overflow-hidden p-0 rounded-md border border-stone-200 hover:border-[#ff8a2a]"
                                    >
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={p.url}
                                        alt={item.label}
                                        className="size-full object-cover"
                                      />
                                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity grid place-items-center">
                                        <Eye className="size-3 text-white" />
                                      </div>
                                    </Button>
                                  ))}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="whitespace-normal py-3 px-4 whitespace-nowrap">
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-md px-2 py-1 font-bold text-xs border",
                                  badgeStyles[condDisplay.tone]
                                )}
                              >
                                <span>{condDisplay.shortLabel}</span>
                                {condDisplay.isFinding ? (
                                  <ChevronRight className="size-3 opacity-60" />
                                ) : null}
                              </span>
                            </TableCell>
                            <TableCell className="whitespace-normal py-3 px-4 whitespace-nowrap text-stone-500 font-medium">
                              {estimate === null ? "—" : formatRupiah(estimate)}
                            </TableCell>
                            <TableCell className="whitespace-normal py-3 px-4 whitespace-nowrap text-stone-500 font-medium">
                              —
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 6. Tab Content: Pekerjaan & Biaya */}
        {activeTab === "pekerjaan" && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-stone-200/90 bg-white p-5 shadow-2xs">
              <h3 className="text-xs font-black uppercase tracking-wide text-stone-900">
                Rincian Pekerjaan Perbaikan & Suku Cadang
              </h3>
              <p className="text-xs text-stone-500 mt-1">
                Daftar temuan kondisi abnormal yang memerlukan penggantian spare part atau tindak lanjut teknisi.
              </p>

              {workItems.length === 0 ? (
                <div className="mt-6 rounded-lg border border-dashed border-stone-200 p-8 text-center">
                  <CheckCircle2 className="mx-auto size-8 text-emerald-500" />
                  <p className="mt-2 text-xs font-bold text-stone-800">
                    Tidak ada temuan pekerjaan abnormal
                  </p>
                  <p className="text-[11px] text-stone-400">
                    Seluruh item checklist berada dalam kondisi baik dan berfungsi normal.
                  </p>
                </div>
              ) : (
                <div className="mt-4 divide-y divide-stone-100">
                  {workItems.map((item, idx) => {
                    const followUp014 = getFollowUp014(item)
                    const materials = getMaterials014(followUp014)
                    const followUp065 = getFollowUp065(item)
                    const parts = Array.isArray(followUp065?.parts) ? followUp065.parts : []
                    const estimate = getItemEstimate(item)
                    const workType = followUp065?.jenis === "PENGGANTIAN_SPARE_PART"
                      ? "Penggantian Spare Part"
                      : followUp065?.jenis === "PERBAIKAN" ? "Perbaikan" : undefined

                    return (
                      <div key={item.id} className="py-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-stone-500">
                                #{idx + 1}
                              </span>
                              <span className="text-xs font-bold text-stone-900">{item.label}</span>
                              <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-700 border border-red-200">
                                {getChecklistConditionDisplay(item.condition).shortLabel}
                              </span>
                              {item.repairForm === REPAIR_TANPA_BIAYA && (
                                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-900">
                                  {REPAIR_TANPA_BIAYA_LABEL}
                                </Badge>
                              )}
                            </div>
                            {item.notes && <p className="mt-1 text-xs text-stone-500">Catatan: {item.notes}</p>}
                          </div>
                          <div className="text-right">
                            <p className="text-xs font-bold text-stone-900">
                              {estimate === null ? "—" : formatRupiah(estimate)}
                            </p>
                            <p className="text-[10px] text-stone-400">Estimasi Biaya</p>
                          </div>
                        </div>

                        {followUp014 && (
                          <div className="mt-3 space-y-3 rounded-lg border border-stone-200 bg-stone-50 p-4 text-xs">
                            <h4 className="font-bold text-stone-900">
                              Form 014 · Estimasi Biaya Sipil &amp; ME
                            </h4>
                            {materials.length > 0 ? (
                              <div className="overflow-x-auto">
                                <Table className="w-full min-w-[540px] text-left">
                                  <TableHeader className="border-b border-stone-200 text-stone-600">
                                    <TableRow>
                                      <TableHead scope="col" className="whitespace-normal p-2">Material / Pekerjaan</TableHead>
                                      <TableHead scope="col" className="whitespace-normal p-2 text-right">Jumlah</TableHead>
                                      <TableHead scope="col" className="whitespace-normal p-2">Satuan</TableHead>
                                      <TableHead scope="col" className="whitespace-normal p-2 text-right">Harga Satuan</TableHead>
                                      <TableHead scope="col" className="whitespace-normal p-2 text-right">Subtotal</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody className="divide-y divide-stone-200">
                                    {materials.map((material, index) => {
                                      const quantity = readMaterialNumber(material.jumlah)
                                      const unitPrice = readMaterialNumber(material.hargaUnit)
                                      const subtotal = getMaterialSubtotal(material)

                                      return (
                                        <TableRow key={material.id || index}>
                                          <TableCell className="whitespace-normal p-2">{material.namaBarang || "—"}</TableCell>
                                          <TableCell className="whitespace-normal p-2 text-right">{quantity ?? "—"}</TableCell>
                                          <TableCell className="whitespace-normal p-2">{material.satuan || "—"}</TableCell>
                                          <TableCell className="whitespace-normal whitespace-nowrap p-2 text-right">
                                            {unitPrice === null ? "—" : formatRupiah(unitPrice)}
                                          </TableCell>
                                          <TableCell className="whitespace-normal whitespace-nowrap p-2 text-right">
                                            {subtotal === null ? "—" : formatRupiah(subtotal)}
                                          </TableCell>
                                        </TableRow>
                                      )
                                    })}
                                  </TableBody>
                                </Table>
                              </div>
                            ) : (
                              <p className="text-stone-600">Belum ada rincian material tersimpan.</p>
                            )}
                            {followUp014.catatan && (
                              <p className="whitespace-pre-line text-stone-600">Catatan estimasi: {followUp014.catatan}</p>
                            )}
                            <div className="flex justify-between gap-3 border-t border-stone-200 pt-2 font-bold">
                              <span>Total Estimasi Form 014</span>
                              <span>{estimate === null ? "—" : formatRupiah(estimate)}</span>
                            </div>
                          </div>
                        )}

                        {followUp065 && (
                          <div className="mt-3 space-y-3 rounded-lg border border-stone-200 bg-stone-50 p-4 text-xs">
                            <h4 className="font-bold text-stone-900">{FORM_065_LABEL}</h4>
                            <dl className="grid gap-3 sm:grid-cols-2">
                              {[
                                ["Jenis pekerjaan", workType],
                                ["Unit / Equipment", followUp065.namaUnit],
                                ["Merk / Brand", followUp065.merk],
                                ["No. Unit / Asset", followUp065.nomorUnit],
                                ["No. Tiket Problem", followUp065.nomorTiketProblem],
                                ["Analisa kerusakan", followUp065.analisa],
                                ["Tindakan", followUp065.tindakan],
                              ].map(([label, value]) => (
                                <div key={label}>
                                  <dt className="text-stone-500">{label}</dt>
                                  <dd className="mt-0.5 break-words font-semibold text-stone-900">{value || "—"}</dd>
                                </div>
                              ))}
                            </dl>
                            {parts.length > 0 && (
                              <div className="overflow-x-auto">
                                <Table className="w-full min-w-[420px] text-left">
                                  <TableHeader className="border-b border-stone-200 text-stone-600">
                                    <TableRow>
                                      <TableHead className="whitespace-normal p-2">Spare Part</TableHead>
                                      <TableHead className="whitespace-normal p-2">No. Part / Seri</TableHead>
                                      <TableHead className="whitespace-normal p-2">Asal Part</TableHead>
                                      <TableHead className="whitespace-normal p-2 text-right">Jumlah</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody className="divide-y divide-stone-200">
                                    {parts.map((part, partIndex) => (
                                      <TableRow key={part.id || partIndex}>
                                        <TableCell className="whitespace-normal p-2">{part.namaPart || "—"}</TableCell>
                                        <TableCell className="whitespace-normal p-2">{part.nomorPart || "—"}</TableCell>
                                        <TableCell className="whitespace-normal p-2">
                                          {part.asalPart === "STOCK" ? "Stock Gudang" : part.asalPart === "PB" ? "PB (Pengadaan Baru)" : "—"}
                                        </TableCell>
                                        <TableCell className="whitespace-normal p-2 text-right">{part.jumlahPart ?? "—"}</TableCell>
                                      </TableRow>
                                    ))}
                                  </TableBody>
                                </Table>
                              </div>
                            )}
                            <div className="pt-2 border-t border-stone-200">
                              <Button variant="ghost" size="sm"
                                type="button"
                                onClick={() => {
                                  setActiveTab("checklist")
                                  setTimeout(() => {
                                    const el = document.getElementById(`item-row-${item.id}`)
                                    if (el) {
                                      el.scrollIntoView({ behavior: "smooth", block: "center" })
                                      el.classList.add("bg-amber-100/60")
                                      setTimeout(() => el.classList.remove("bg-amber-100/60"), 2000)
                                    }
                                  }, 60)
                                }}
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-strong hover:underline"
                              >
                                <ExternalLink className="size-3.5" />
                                <span>Buka Temuan Checklist Terkait ({item.label})</span>
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {storedEvidence && (storedEvidence.form014 || storedEvidence.form065) && (
              <div className="rounded-xl border border-emerald-200 bg-white p-5 shadow-2xs space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-black uppercase tracking-wide text-stone-900">
                    Bukti Penyelesaian Pekerjaan
                  </h3>
                  <span className="text-[11px] text-stone-500">
                    Dilaporkan oleh {storedEvidence.submittedByName || storedEvidence.submittedByNik || "-"} ·{" "}
                    {storedEvidence.submittedAt ? formatIndoDateTime(storedEvidence.submittedAt) : "-"}
                  </span>
                </div>
                {storedEvidence.form014 && (
                  <div className="rounded-lg border border-orange-200 bg-orange-50/40 p-3 space-y-1.5">
                    <p className="font-bold text-orange-950">
                      Form 014 · Actual Pembelian Barang: {formatRupiah(storedEvidence.form014.actualPurchaseAmount)}
                    </p>
                    <p className="text-stone-700">
                      Foto Saat Pekerjaan: {storedEvidence.form014.workPhotos.length} | Foto Bon Pembelian:{" "}
                      {storedEvidence.form014.receiptPhotos.length} | Bukti Transfer Pengembalian:{" "}
                      {storedEvidence.form014.refundTransferPhotos.length}
                    </p>
                  </div>
                )}
                {storedEvidence.form065 && (
                  <div className="rounded-lg border border-stone-200 bg-stone-100/40 p-3 space-y-1.5">
                    <p className="font-bold text-stone-950">
                      Form 065 · Serah Terima Unit:{" "}
                      {storedEvidence.form065.handoverConfirmed ? "Terkonfirmasi" : "Belum"} (Penerima:{" "}
                      {storedEvidence.form065.handoverRecipient})
                    </p>
                    {storedEvidence.form065.handoverNotes && (
                      <p className="text-stone-700">Catatan serah terima: {storedEvidence.form065.handoverNotes}</p>
                    )}
                    <p className="text-stone-700">
                      Foto dengan Unit: {storedEvidence.form065.repairWithUnitPhotos.length} | Foto Selfie dengan User:{" "}
                      {storedEvidence.form065.selfieWithUserPhotos.length}
                    </p>
                  </div>
                )}
                {storedEvidence.notes && (
                  <p className="text-stone-600">Catatan penyelesaian: {storedEvidence.notes}</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* 7. Tab Content: Dokumentasi */}
        {activeTab === "dokumentasi" && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-stone-200/90 bg-white p-5 shadow-2xs">
              <h3 className="text-xs font-black uppercase tracking-wide text-stone-900">
                Galeri Foto Bukti Pemeriksaan Lapangan
              </h3>
              <p className="text-xs text-stone-500 mt-1">
                Foto bukti dokumentasi yang diambil teknisi saat pelaksanaan checklist di lapangan.
              </p>

              {totalPhotosCount === 0 ? (
                <div className="mt-6 rounded-lg border border-dashed border-stone-200 p-8 text-center">
                  <ImageIcon className="mx-auto size-8 text-stone-300" />
                  <p className="mt-2 text-xs font-bold text-stone-800">
                    Belum ada foto dokumentasi
                  </p>
                  <p className="text-[11px] text-stone-400">
                    Teknisi belum mengunggah foto bukti untuk laporan ini.
                  </p>
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
                  {rawItems.flatMap((it) =>
                    (it.photos || []).map((photo, pIdx) => (
                      <div
                        key={photo.fileId || `${it.id}-${pIdx}`}
                        onClick={() =>
                          setSelectedPhoto({
                            url: photo.url,
                            title: `${it.label} (Foto ${pIdx + 1})`,
                          })
                        }
                        className="group relative cursor-pointer overflow-hidden rounded-lg border border-stone-200 bg-stone-100 hover:border-[#ff8a2a] transition-all"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.url}
                          alt={it.label}
                          className="aspect-square size-full object-cover transition-transform group-hover:scale-105"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2 text-white">
                          <p className="line-clamp-1 text-[10px] font-bold">{it.label}</p>
                          <p className="text-[9px] text-stone-300 font-mono">{photo.fileId?.slice(0, 8)}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {completionPhotoCount > 0 && storedEvidence && (
              <div className="rounded-xl border border-stone-200/90 bg-white p-5 shadow-2xs">
                <h3 className="text-xs font-black uppercase tracking-wide text-stone-900">
                  Galeri Foto Bukti Penyelesaian Pekerjaan
                </h3>
                <p className="text-xs text-stone-500 mt-1">
                  Dokumentasi pelaksanaan perbaikan, bon pembelian, bukti transfer pengembalian, dan serah terima unit.
                </p>
                <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
                  {[
                    ...(storedEvidence.form014
                      ? [
                          { label: COMPLETION_EVIDENCE_LABELS.WORK_PROGRESS, photos: storedEvidence.form014.workPhotos },
                          { label: COMPLETION_EVIDENCE_LABELS.PURCHASE_RECEIPT, photos: storedEvidence.form014.receiptPhotos },
                          { label: COMPLETION_EVIDENCE_LABELS.REFUND_TRANSFER, photos: storedEvidence.form014.refundTransferPhotos },
                        ]
                      : []),
                    ...(storedEvidence.form065
                      ? [
                          { label: COMPLETION_EVIDENCE_LABELS.REPAIR_UNIT, photos: storedEvidence.form065.repairWithUnitPhotos },
                          { label: COMPLETION_EVIDENCE_LABELS.USER_SELFIE, photos: storedEvidence.form065.selfieWithUserPhotos },
                        ]
                      : []),
                  ].flatMap((group) =>
                    group.photos.map((photo, pIdx) => (
                      <div
                        key={`comp-${photo.fileId}-${pIdx}`}
                        onClick={() =>
                          setSelectedPhoto({
                            url: photo.url,
                            title: `${group.label} (${pIdx + 1})`,
                          })
                        }
                        className="group relative cursor-pointer overflow-hidden rounded-lg border border-stone-200 bg-stone-100 hover:border-[#ff8a2a] transition-all"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.url}
                          alt={group.label}
                          className="aspect-square size-full object-cover transition-transform group-hover:scale-105"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2 text-white">
                          <p className="line-clamp-1 text-[10px] font-bold">{group.label}</p>
                          <p className="text-[9px] text-stone-300 font-mono">{photo.fileId.slice(0, 8)}</p>
                        </div>
                      </div>
                    )),
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 8. Tab Content: Riwayat Aktivitas */}
        {activeTab === "riwayat" && (
          <div className="mt-5 space-y-4">
            <RevisionHistory revisions={report.revisions} />
            <div className="rounded-xl border border-stone-200/90 bg-white p-5 shadow-2xs">
              <h3 className="text-xs font-black uppercase tracking-wide text-stone-900">
                Riwayat & Log Aktivitas Laporan
              </h3>
              <div className="mt-6 relative border-l border-stone-200 ml-4 space-y-6 pb-2">
                <div className="relative pl-6">
                  <div className="absolute -left-1.5 top-1 size-3 rounded-full border-2 border-white bg-stone-400" />
                  <p className="text-xs font-bold text-stone-900">Laporan Dibuat (Draft)</p>
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    Oleh {report.author.name} ({report.author.NIK})
                  </p>
                  <p className="text-[10px] text-stone-400 mt-1 font-mono">
                    {formatIndoDateTime(report.createdAt)}
                  </p>
                </div>

                {!isDraft && !report.revisions.length && (
                  <div className="relative pl-6">
                    <div className="absolute -left-1.5 top-1 size-3 rounded-full border-2 border-white bg-[#ff8a2a]" />
                    <p className="text-xs font-bold text-stone-900">
                      Disubmit ke Antrean Review Coordinator
                    </p>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      Laporan checklist diselesaikan dan diteruskan untuk review level BMC.
                    </p>
                    <p className="text-[10px] text-stone-400 mt-1 font-mono">
                      {getReviewSubmittedAt(report) ? formatIndoDateTime(getReviewSubmittedAt(report)!) : "Waktu submit tidak tercatat (laporan historis)"}
                    </p>
                  </div>
                )}

                {/* Riwayat Approval dan Pelaksanaan berdasarkan timestamp masing-masing */}
                {mergeReportHistory(normalizedApproval, normalizedExecution).map((event, idx) => {
                  if (event.kind === "approval") {
                    const app = event.entry
                    const isApprove = app.decision === "approve"
                    const isRevision = app.decision === "reject_revision"
                    return (
                      <div key={`approval-${idx}`} className="relative pl-6">
                        <div className={cn(
                          "absolute -left-1.5 top-1 size-3 rounded-full border-2 border-white",
                          isApprove ? "bg-emerald-600" : isRevision ? "bg-amber-500" : "bg-red-600"
                        )} />
                        <p className="text-xs font-bold text-stone-900">
                          {isApprove
                            ? `Disetujui oleh ${app.role} (${app.actorName})`
                            : isRevision
                              ? `Minta Revisi oleh ${app.role} (${app.actorName})`
                              : `Ditolak permanen oleh ${app.role} (${app.actorName})`}
                        </p>
                        <p className="text-[11px] text-stone-500 mt-0.5">
                          Tahap: {app.stage || "-"}{app.reportVersion ? ` · Versi laporan ${app.reportVersion}` : ""} · NIK: {app.actorNik || "-"}
                          {app.notes ? ` · Catatan: "${app.notes}"` : ""}
                        </p>
                        <p className="text-[10px] text-stone-400 mt-1 font-mono">
                          {formatIndoDateTime(app.decidedAt)}
                        </p>
                      </div>
                    )
                  }
                  const ex = event.entry
                  return (
                    <div key={`exec-${idx}`} className="relative pl-6">
                      <div className="absolute -left-1.5 top-1 size-3 rounded-full border-2 border-white bg-brand" />
                      <p className="text-xs font-bold text-stone-900">
                        {ex.actionLabel} · {ex.actorName} ({ex.actorNik})
                      </p>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        Status: {ex.previousStatus} → {ex.nextStatus}
                        {ex.referenceNo ? ` · Ref: ${ex.referenceNo}` : ""}
                        {ex.notes ? ` · Catatan: "${ex.notes}"` : ""}
                      </p>
                      <p className="text-[10px] text-stone-400 mt-1 font-mono">
                        {formatIndoDateTime(ex.performedAt)}
                      </p>
                    </div>
                  )
                })}

                {isCompleted && (
                  <div className="relative pl-6">
                    <div className="absolute -left-1.5 top-1 size-3 rounded-full border-2 border-white bg-emerald-600" />
                    <p className="text-xs font-bold text-stone-900">
                      Disetujui & Selesai (Final)
                    </p>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      Laporan telah diverifikasi penuh dan ditutup dengan sukses.
                    </p>
                    <p className="text-[10px] text-stone-400 mt-1 font-mono">
                      {getReportCompletedAt(report) ? formatIndoDateTime(getReportCompletedAt(report)!) : "Waktu selesai tidak tercatat"}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 9. Tab Content: Aksi Review (Hanya Reviewer) */}
        {isReviewer && !(userRole === "REQUESTER" && isCompleted) && activeTab === "aksi" && (
          <div className="mt-5 space-y-4">
            <ReportNotesPanel
              {...notesSummary}
              description="Baca seluruh catatan BES dan reviewer sebelumnya sebelum memberi keputusan."
            />
            <div className="rounded-xl border border-stone-200/90 bg-white p-5 shadow-2xs">
              <h3 className="text-xs font-black uppercase tracking-wide text-stone-900">
                Panel Persetujuan & Keputusan Reviewer
              </h3>
              <p className="text-xs text-stone-500 mt-1">
                Tinjau kelengkapan form checklist sebelum memberikan status persetujuan.
              </p>

              {canReview && (
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Button variant="default"
                    type="button"
                    disabled={isReviewPending}
                    onClick={() => openReviewDecision("approve")}
                    className="inline-flex h-10 items-center justify-center rounded-lg bg-emerald-600 px-5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="mr-1.5 size-4" />
                    {userRole === "COORD"
                      ? "Validasi & Teruskan ke Manager"
                      : userRole === "MANAGER"
                        ? needsRequester
                          ? "Setujui & Teruskan ke Requester (WHM/DWHM)"
                          : "Setujui Final"
                        : hasForm014 ? "Setujui Estimasi Form 014" : "Setujui Form 065"}
                  </Button>
                  <Button variant="outline"
                    type="button"
                    disabled={isReviewPending}
                    onClick={() => openReviewDecision("reject_revision")}
                    className="inline-flex h-10 items-center justify-center rounded-lg border border-amber-300 bg-amber-50 px-5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                  >
                    <RefreshCw className="mr-1.5 size-4" />
                    Minta Revisi
                  </Button>
                  <Button variant="destructive"
                    type="button"
                    disabled={isReviewPending}
                    onClick={() => openReviewDecision("reject")}
                    className="inline-flex h-10 items-center justify-center rounded-lg border border-red-300 bg-red-50 px-5 text-xs font-bold text-red-900 hover:bg-red-100 disabled:opacity-50"
                  >
                    <X className="mr-1.5 size-4" />
                    Tolak Permanen
                  </Button>
                </div>
              )}

              {!canReview && (
                <p className="mt-4 text-xs text-stone-600">
                  Laporan ini tidak sedang menunggu keputusan akunmu.
                </p>
              )}

              {canReview && reviewDecision && (
                <SpartaAlertDialog
                  open={true}
                  busy={isReviewPending}
                  tone={reviewDecision === "reject"
                    ? "error"
                    : reviewDecision === "reject_revision"
                      ? "warning"
                      : "confirm"}
                  onOpenChange={(open) => {
                    if (!open && !isReviewPending) {
                      setReviewDecision(null)
                    }
                  }}
                >
                  <AlertDialogDescription className="sr-only">
                    Periksa keputusan dan catatan sebelum melanjutkan.
                  </AlertDialogDescription>
                  <AlertDialogTitle className="text-center text-base font-bold">
                    {reviewDecision === "approve"
                      ? userRole === "COORD"
                        ? "Teruskan laporan ini ke Manager?"
                        : userRole === "MANAGER"
                          ? needsRequester
                            ? "Setujui dan teruskan laporan ke Requester (WHM/DWHM)?"
                            : "Setujui laporan ini secara final?"
                          : hasForm014
                            ? "Setujui Form 014 dan lanjut ke tahap Menunggu PJU?"
                            : "Setujui Form 065 ini?"
                      : reviewDecision === "reject_revision"
                        ? "Kembalikan laporan untuk revisi?"
                        : "Tolak laporan ini secara permanen?"}
                  </AlertDialogTitle>
                  {reviewDecision !== "approve" && (
                    <p className="mt-2 text-center text-xs leading-relaxed text-stone-700">
                      {REVIEW_DECISION_COPY[reviewDecision].consequence}
                    </p>
                  )}
                  <Label className="mt-3 block whitespace-normal text-xs font-medium leading-relaxed">
                    {reviewDecision === "approve"
                      ? "Catatan persetujuan (opsional)"
                      : REVIEW_DECISION_COPY[reviewDecision].notesLabel}
                    <Textarea
                      className="mt-1.5"
                      value={reviewNotes}
                      onChange={(event) => setReviewNotes(event.target.value)}
                      disabled={isReviewPending}
                      placeholder={
                        reviewDecision === "approve"
                          ? "Tambahkan catatan persetujuan jika diperlukan..."
                          : "Tuliskan alasan revisi atau penolakan..."
                      }
                      rows={3}
                    />
                  </Label>
                  {reviewDecision === "reject_revision" && (
                    <RevisionFieldWorkOption
                      id="detail-review-field-work"
                      checked={reviewRequiresFieldWork}
                      onCheckedChange={setReviewRequiresFieldWork}
                      disabled={isReviewPending}
                    />
                  )}
                  {reviewFeedback?.isError && (
                    <Alert variant="destructive">
                      <AlertDescription>
                        {reviewFeedback.message}
                      </AlertDescription>
                    </Alert>
                  )}

                  <AlertDialogFooter>
                    <Button variant="outline"
                      type="button"
                      disabled={isReviewPending}
                      onClick={() => setReviewDecision(null)}
                      className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold disabled:opacity-50"
                    >
                      Batal
                    </Button>
                    <Button variant="default"
                      type="button"
                      disabled={isReviewPending}
                      onClick={confirmReviewDecision}
                      className="rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {isReviewPending ? "Memproses..." : "Konfirmasi"}
                    </Button>
                  </AlertDialogFooter>
                </SpartaAlertDialog>
              )}

              {reviewFeedback && !(canReview && reviewDecision) && (
                <p
                  role={reviewFeedback.isError ? "alert" : "status"}
                  className={cn("mt-3 text-xs font-semibold", reviewFeedback.isError ? "text-red-700" : "text-emerald-700")}
                >
                  {reviewFeedback.message}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Photo Preview Modal */}
      <ReportPhotoPreview photo={selectedPhoto} onClose={() => setSelectedPhoto(null)} />
    </div>
  )
}
