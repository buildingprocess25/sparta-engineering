"use client"

import { restoreChecklistItems } from "@/lib/checklists/edit-state"
import * as React from "react"
import Image from "next/image"
import { ReportPhotoPreview } from "@/components/reports/report-photo-preview"
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Loader2,
  Search,
  Send,
  Trash2,
  Wrench,
  X,
} from "lucide-react"

import { CameraCaptureButton } from "@/components/es-dashboard/camera-capture-button"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select"
import {
  HAND_PALLET_CATEGORIES,
  ALL_HAND_PALLET_ITEMS,
  FRM_TS_062_FORM_CODE,
  FRM_TS_062_NRA,
  FRM_TS_062_REF_NRA,
  type HandPalletItem,
} from "@/lib/checklists/frm-ts-062"
import type {
  ChecklistCondition,
  ChecklistPayload,
  ChecklistPhoto,
} from "@/lib/checklists/payload"
import { validateChecklistPayload } from "@/lib/checklists/payload"
import { buildChecklistPhotoWatermarkLines } from "@/lib/checklists/photo-watermark"
import { cn } from "@/lib/utils"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { CHECKLIST_SUBMIT_MESSAGES, startActionToast } from "@/lib/ui/action-toast"
import { readPhotoUploadResponse } from "@/lib/photos/photo-upload-client"

export type FrmTs062FormProps = {
  reportCode: string
  areaCode: string
  areaName: string
  periodKey: string
  watermarkUserLabel: string
  watermarkUserRole: string
  formCode?: string
  isRepairMode?: boolean
  initialPayload?: ChecklistPayload
  submitAction(input: {
    reportCode: string
    payload: ChecklistPayload
  }): Promise<{ ok: true; isSafe?: boolean } | { ok: false; errors: string[] }>
}

type ItemState = {
  condition?: ChecklistCondition
  photos: ChecklistPhoto[]
  notes: string
  handler?: "BES" | "EKSTERNAL"
  repairForm?: string
  uploading: boolean
}

const FOLLOW_UP_OPTIONS = [
  {
    id: "SAT/FRM/TS/065_REV:00_161020",
    label: "Form Perbaikan / Penggantian Spare Part Equipment (065)",
    badge: "065",
  },
  {
    id: "REPAIR_TANPA_BIAYA",
    label: "Repair Tanpa Biaya",
    badge: "Tanpa Biaya",
  },
]

export const MONTH_LIST = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agt",
  "Sep",
  "Okt",
  "Nov",
  "Des",
]

export function FrmTs062Form({
  reportCode,
  areaCode,
  areaName,
  periodKey,
  watermarkUserLabel,
  watermarkUserRole,
  formCode = FRM_TS_062_FORM_CODE,
  isRepairMode = false,
  initialPayload,
  submitAction,
}: FrmTs062FormProps) {
  // Parse month index from periodKey (e.g. "2026-09" -> month index 8 = Sep)
  const currentMonthIdx = React.useMemo(() => {
    const parts = periodKey.split("-")
    if (parts.length >= 2) {
      const parsedMonth = parseInt(parts[1], 10)
      if (!isNaN(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12) {
        return parsedMonth - 1
      }
    }
    return new Date().getMonth()
  }, [periodKey])

  const activeMonthLabel = MONTH_LIST[currentMonthIdx] || "Jan"

  // Equipment Identity
  const [unitNo, setUnitNo] = React.useState(initialPayload?.unitNo ?? "")
  const [unitBrand, setUnitBrand] = React.useState(initialPayload?.unitBrand ?? "")
  const [generalNotes, setGeneralNotes] = React.useState(initialPayload?.generalNotes ?? "")

  // Item states
  const [items, setItems] = React.useState<Record<string, ItemState>>(() => {
    const initial: Record<string, ItemState> = {}
    for (const item of ALL_HAND_PALLET_ITEMS) {
      initial[item.id] = {
        condition: undefined,
        photos: [],
        notes: "",
        handler: undefined,
        repairForm: undefined,
        uploading: false,
      }
    }
    return restoreChecklistItems(initialPayload, initial)
  })

  // Accordion state: all open by default for Hand Pallet (6 compact categories)
  const [openCategories, setOpenCategories] = React.useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {}
    HAND_PALLET_CATEGORIES.forEach((cat) => {
      initial[cat.id] = true
    })
    return initial
  })

  const [searchQuery, setSearchQuery] = React.useState("")
  const [errors, setErrors] = React.useState<string[]>([])
  const [uploadNotice, setUploadNotice] = React.useState<{
    tone: "loading" | "success" | "error"
    message: string
  }>()
  const [previewPhoto, setPreviewPhoto] = React.useState<{ itemLabel: string; url: string }>()
  const [isPending, startTransition] = React.useTransition()

  React.useEffect(() => {
    if (!uploadNotice || uploadNotice.tone === "loading") return
    const timer = window.setTimeout(() => setUploadNotice(undefined), 3200)
    return () => window.clearTimeout(timer)
  }, [uploadNotice])

  function toggleCategory(catId: string) {
    setOpenCategories((prev) => ({ ...prev, [catId]: !prev[catId] }))
  }

  function setAllCategories(open: boolean) {
    const updated: Record<string, boolean> = {}
    HAND_PALLET_CATEGORIES.forEach((cat) => {
      updated[cat.id] = open
    })
    setOpenCategories(updated)
  }

  function updateItem(itemId: string, patch: Partial<ItemState>) {
    setItems((prev) => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        ...patch,
      },
    }))
  }

  function markCategoryAllGood(catId: string) {
    const category = HAND_PALLET_CATEGORIES.find((c) => c.id === catId)
    if (!category) return

    setItems((prev) => {
      const next = { ...prev }
      category.items.forEach((item) => {
        if (next[item.id]?.condition !== "RUSAK") {
          next[item.id] = {
            ...next[item.id],
            condition: "BAIK",
            photos: [],
            notes: "",
            handler: undefined,
            repairForm: undefined,
          }
        }
      })
      return next
    })
  }

  async function uploadPhoto(itemId: string, file: File) {
    updateItem(itemId, { uploading: true })
    setUploadNotice({ tone: "loading", message: "Foto sedang diupload..." })
    setErrors([])

    try {
      const formData = new FormData()
      formData.set("file", file)
      formData.set(
        "context",
        JSON.stringify({
          kind: "CHECKLIST_ITEM",
          reportCode,
          formCode,
          itemId,
          sequence: (items[itemId]?.photos?.length || 0) + 1,
        })
      )

      const response = await fetch("/api/photos/upload", {
        method: "POST",
        body: formData,
      })
      const payload = await readPhotoUploadResponse(response)

      setItems((prev) => ({
        ...prev,
        [itemId]: {
          ...prev[itemId],
          uploading: false,
          photos: [...(prev[itemId]?.photos || []), payload],
        },
      }))
      setUploadNotice({ tone: "success", message: "Upload foto berhasil tersimpan." })
    } catch (err) {
      updateItem(itemId, { uploading: false })
      setUploadNotice({ tone: "error", message: err instanceof Error ? err.message : "Upload foto gagal." })
      setErrors([err instanceof Error ? err.message : "Upload foto gagal."])
    }
  }

  function deletePhoto(itemId: string, fileId: string) {
    setItems((prev) => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        photos: (prev[itemId]?.photos || []).filter((p) => p.fileId !== fileId),
      },
    }))
  }

  // Progress metrics
  const totalCount = ALL_HAND_PALLET_ITEMS.length
  const evaluatedCount = ALL_HAND_PALLET_ITEMS.filter((item) =>
    Boolean(items[item.id]?.condition)
  ).length
  const damagedCount = ALL_HAND_PALLET_ITEMS.filter(
    (item) => items[item.id]?.condition === "RUSAK"
  ).length
  const progressPercentage = Math.round((evaluatedCount / totalCount) * 100)

  // Filtering
  const normalizedQuery = searchQuery.trim().toLowerCase()
  const filteredCategories = HAND_PALLET_CATEGORIES.map((cat) => {
    if (!normalizedQuery) return cat
    const matchingItems = cat.items.filter(
      (item) =>
        item.label.toLowerCase().includes(normalizedQuery) ||
        item.actionCode.toLowerCase().includes(normalizedQuery) ||
        item.actionName.toLowerCase().includes(normalizedQuery)
    )
    return { ...cat, items: matchingItems }
  }).filter((cat) => cat.items.length > 0)

  function buildPayload(): ChecklistPayload {
    return {
      formCode,
      formName: "Form Monthly Checklist Hand Pallet",
      areaCode,
      period: "MONTHLY",
      periodKey,
      unitNo: unitNo.trim(),
      unitBrand: unitBrand.trim(),
      generalNotes: generalNotes.trim(),
      items: ALL_HAND_PALLET_ITEMS.map((item) => {
        const state = items[item.id]
        const condition = state?.condition || (isRepairMode ? "BAIK" : "TIDAK_ADA")

        return {
          id: item.id,
          label: item.label,
          condition: condition,
          photos: condition === "RUSAK" ? state?.photos || [] : [],
          notes: state?.notes?.trim() || "",
          handler: state?.handler,
          repairForm: state?.repairForm || undefined,
          repairFormName:
            state?.repairForm === "SAT/FRM/TS/065_REV:00_161020"
              ? "Form Perbaikan / Penggantian Spare Part Equipment (065)"
              : state?.repairForm === "SAT/FRM/TSM/014_REV:000_060423"
              ? "Form Estimasi Biaya ME (014)"
              : state?.repairForm === "REPAIR_TANPA_BIAYA"
              ? "Repair Tanpa Biaya"
              : undefined,
        }
      }),
    }
  }

  function handleSubmit() {
    setErrors([])

    // Validate Unit Identification
    if (!unitNo.trim()) {
      setErrors(["Nomor Unit / Serial wajib diisi (misal: HP-01)."])
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }

    if (!isRepairMode && evaluatedCount < totalCount) {
      setErrors([
        `Seluruh item wajib dievaluasi (${evaluatedCount} dari ${totalCount} terisi). Silakan cek kembali kategori yang belum terisi.`,
      ])
      return
    }

    const payload = buildPayload()
    const validation = validateChecklistPayload(payload)

    if (!validation.valid) {
      setErrors(validation.errors)
      return
    }

    startTransition(async () => {
      const notice = startActionToast(CHECKLIST_SUBMIT_MESSAGES.loading)
      try {
        const result = await submitAction({ reportCode, payload })
        if (!result.ok) {
          notice.errors(result.errors)
          setErrors(result.errors)
          return
        }

        const needsFollowUp = payload.items.some(
          (item) =>
            item.repairForm === "SAT/FRM/TSM/014_REV:000_060423" ||
            item.repairForm === "SAT/FRM/TS/065_REV:00_161020"
        )

        notice.success(CHECKLIST_SUBMIT_MESSAGES.success)
        window.location.assign(`/dashboard/reports/${reportCode}/follow-up`)
      } catch (err) {
        notice.error(CHECKLIST_SUBMIT_MESSAGES.error)
        setErrors([err instanceof Error ? err.message : "Terjadi kesalahan saat submit."])
      }
    })
  }

  return (
    <div className="flex flex-col gap-5 pb-8">
      {/* Upload Notification Toast */}
      {uploadNotice ? (
        <div
          className={cn(
            "fixed left-1/2 top-[max(1rem,env(safe-area-inset-top))] z-50 flex w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 items-center gap-2 rounded-2xl border bg-white px-4 py-3 text-sm font-semibold shadow-[0_12px_30px_rgba(17,17,17,0.16)]",
            uploadNotice.tone === "loading" && "border-border text-foreground",
            uploadNotice.tone === "success" && "border-emerald-200 bg-emerald-50 text-emerald-800",
            uploadNotice.tone === "error" && "border-brand/40 bg-brand-soft text-accent-foreground"
          )}
          role="status"
        >
          {uploadNotice.tone === "loading" ? (
            <Loader2 className="size-4 animate-spin text-brand-strong" />
          ) : uploadNotice.tone === "success" ? (
            <Check className="size-4 text-emerald-600" />
          ) : (
            <X className="size-4 text-red-600" />
          )}
          <span>{uploadNotice.message}</span>
        </div>
      ) : null}

      {/* TOP CARD: Unit & Equipment Identification */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-[0_4px_16px_rgba(17,17,17,0.04)] sm:p-5">
        <div className="flex items-center gap-3 border-b border-border pb-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
            <Wrench className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-foreground sm:text-lg">
              Identitas Unit Hand Pallet
            </h2>
            <p className="text-xs text-muted-foreground">
              {areaName} • {FRM_TS_062_NRA}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* No. Unit / Serial */}
          <div>
            <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-bold text-foreground">
              No. Unit / Serial <span className="text-brand-strong">*</span>
            </Label>
            <Input
              placeholder="Contoh: HP-01 atau SN-8821"
              value={unitNo}
              onChange={(e) => setUnitNo(e.target.value)}
              className="h-10 border-border bg-background text-sm font-semibold focus-visible:border-brand focus-visible:ring-brand/20"
            />
          </div>

          {/* Merk Unit */}
          <div>
            <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-bold text-foreground">
              Merk Unit
            </Label>
            <Input
              placeholder="Contoh: Krisbow / OPK / Bishamon"
              value={unitBrand}
              onChange={(e) => setUnitBrand(e.target.value)}
              className="h-10 border-border bg-background text-sm focus-visible:border-brand focus-visible:ring-brand/20"
            />
          </div>
        </div>

        {/* Periode Inspeksi Text */}
        <div className="mt-3.5 flex items-center justify-between border-t border-border pt-3 text-xs">
          <span className="text-muted-foreground">
            Periode: <strong className="font-semibold text-foreground">Bulanan (Jan - Des)</strong>
          </span>
          <span className="rounded-md bg-brand-soft border border-brand/40 px-2.5 py-0.5 text-xs font-bold text-brand-strong">
            Bulan: {activeMonthLabel} ({periodKey})
          </span>
        </div>
      </section>

      {/* Progress & Summary Bar */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-[0_4px_16px_rgba(17,17,17,0.04)]">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-strong">
              <ClipboardCheck className="size-5" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-foreground">
                Inspeksi Bulanan Hand Pallet
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {evaluatedCount} dari {totalCount} item diperiksa •{" "}
                <span className={damagedCount > 0 ? "font-bold text-red-600" : "text-emerald-600"}>
                  {damagedCount} rusak
                </span>
              </p>
            </div>
          </div>
          <div className="grid size-14 shrink-0 place-items-center rounded-full bg-background border border-border text-sm font-bold text-foreground">
            {progressPercentage}%
          </div>
        </div>

        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-brand transition-all duration-300"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>

        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Cari komponen inspeksi (contoh: roda, fork, hidrolik)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 pl-9 text-xs border-border bg-background"
            />
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <Button variant="ghost"
              type="button"
              onClick={() => setAllCategories(true)}
              className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted"
            >
              Buka Semua
            </Button>
            <Button variant="ghost"
              type="button"
              onClick={() => setAllCategories(false)}
              className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted"
            >
              Tutup Semua
            </Button>
          </div>
        </div>
      </section>

      {/* Legend / Petunjuk Cara Tindakan (No color badges, plain text with bold codes) */}
      <section className="rounded-xl border border-border bg-background p-3 text-xs text-muted-foreground">
        <span className="font-bold text-foreground">Petunjuk Cara Tindakan: </span>
        <span className="inline-block mx-1 font-semibold text-foreground">Ch</span>=Check •
        <span className="inline-block mx-1 font-semibold text-foreground">Cl</span>=Clean •
        <span className="inline-block mx-1 font-semibold text-foreground">Td</span>=Test drive
      </section>

      {/* ERROR BANNER */}
      {errors.length > 0 ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
          <div className="flex items-center gap-2 font-bold text-red-900">
            <AlertCircle className="size-4" />
            <span>Mohon lengkapi data berikut sebelum submit:</span>
          </div>
          <ul className="mt-2 list-inside list-disc space-y-1">
            {errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* CATEGORIES & ITEMS LIST */}
      <div className="space-y-4">
        {filteredCategories.map((category) => {
          const Icon = category.icon
          const isOpen = openCategories[category.id] ?? true

          const catTotal = category.items.length
          const catEvaluated = category.items.filter((item) =>
            Boolean(items[item.id]?.condition)
          ).length
          const catDamaged = category.items.filter(
            (item) => items[item.id]?.condition === "RUSAK"
          ).length
          const isComplete = catEvaluated === catTotal

          return (
            <div
              key={category.id}
              className="overflow-hidden rounded-2xl border border-border bg-white shadow-[0_4px_16px_rgba(17,17,17,0.04)]"
            >
              {/* Category Header */}
              <div className="flex items-center justify-between gap-3 p-3.5 sm:p-4">
                <Button variant="ghost"
                  type="button"
                  onClick={() => toggleCategory(category.id)}
                  className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
                    <Icon className="size-4.5" />
                  </span>
                  <div className="min-w-0">
                    <h4 className="truncate text-sm font-bold text-foreground">
                      {category.title}
                    </h4>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {catEvaluated}/{catTotal} terisi
                      {catDamaged > 0 ? (
                        <span className="ml-1.5 font-bold text-red-600">
                          ({catDamaged} Rusak)
                        </span>
                      ) : isComplete ? (
                        <span className="ml-1.5 font-medium text-emerald-600">
                          (Semua OK)
                        </span>
                      ) : null}
                    </p>
                  </div>
                </Button>

                <div className="flex items-center gap-2">
                  <Button variant="ghost"
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      markCategoryAllGood(category.id)
                    }}
                    className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit hidden rounded-lg border border-brand/30 bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand-strong transition-colors hover:bg-brand-soft sm:inline-flex"
                  >
                    Tandai Semua Baik
                  </Button>
                  <Button variant="ghost"
                    type="button"
                    onClick={() => toggleCategory(category.id)}
                    className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
                  >
                    {isOpen ? (
                      <ChevronUp className="size-4" />
                    ) : (
                      <ChevronDown className="size-4" />
                    )}
                  </Button>
                </div>
              </div>

              {/* Items List (when opened) */}
              {isOpen ? (
                <div className="border-t border-border bg-background p-3 space-y-3 sm:p-4">
                  {/* Mobile Quick Action button */}
                  <div className="flex justify-end sm:hidden">
                    <Button variant="ghost"
                      type="button"
                      onClick={() => markCategoryAllGood(category.id)}
                      className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit rounded-lg border border-brand/30 bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-strong hover:bg-brand-soft"
                    >
                      ✓ Tandai Semua di Kategori Ini Baik
                    </Button>
                  </div>

                  {category.items.map((item: HandPalletItem) => {
                    const state = items[item.id] || {
                      condition: undefined,
                      photos: [],
                      notes: "",
                      uploading: false,
                    }
                    const isDamaged = state.condition === "RUSAK"

                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-border bg-white p-3.5 transition-all shadow-[0_2px_8px_rgba(17,17,17,0.02)]"
                      >
                        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span
                                className="rounded-md bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand-strong"
                                title={item.actionName}
                              >
                                {item.actionCode}
                              </span>
                              <span className="text-xs font-semibold text-foreground">
                                {item.label}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              Tindakan:{" "}
                              <span className="font-medium text-foreground">
                                {item.actionName}
                              </span>
                            </p>
                          </div>

                          {/* Condition Selectors (Mobile Segmented) */}
                          <div className="flex items-center gap-1.5">
                            <Button variant="ghost"
                              type="button"
                              onClick={() => {
                                updateItem(item.id, {
                                  condition: "BAIK",
                                  photos: [],
                                  notes: "",
                                  handler: undefined,
                                  repairForm: undefined,
                                })
                              }}
                              className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                                "flex-1 rounded-xl border px-3 py-2 text-xs font-bold transition-all sm:flex-none",
                                state.condition === "BAIK"
                                  ? "border-emerald-500 bg-emerald-50 text-emerald-700 shadow-xs"
                                  : "border-border bg-muted text-muted-foreground hover:border-border hover:text-foreground"
                              )].filter(Boolean).join(" ")}
                            >
                              Baik (V)
                            </Button>
                            <Button variant="ghost"
                              type="button"
                              onClick={() => {
                                updateItem(item.id, {
                                  condition: "RUSAK",
                                  handler: state.handler || "BES",
                                  repairForm:
                                    state.repairForm || "SAT/FRM/TS/065_REV:00_161020",
                                  notes: state.notes || "",
                                })
                              }}
                              className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                                "flex-1 rounded-xl border px-3 py-2 text-xs font-bold transition-all sm:flex-none",
                                isDamaged
                                  ? "border-red-500 bg-red-50 text-red-600 shadow-xs"
                                  : "border-border bg-muted text-muted-foreground hover:border-border hover:text-foreground"
                              )].filter(Boolean).join(" ")}
                            >
                              Rusak (X)
                            </Button>
                            <Button variant="ghost"
                              type="button"
                              onClick={() => {
                                updateItem(item.id, {
                                  condition: "TIDAK_ADA",
                                  photos: [],
                                  notes: "",
                                  handler: undefined,
                                  repairForm: undefined,
                                })
                              }}
                              className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                                "rounded-xl border px-2.5 py-2 text-xs font-medium transition-all",
                                state.condition === "TIDAK_ADA"
                                  ? "border-ink bg-ink text-white font-bold shadow-xs"
                                  : "border-border bg-muted text-muted-foreground hover:border-border hover:text-foreground"
                              )].filter(Boolean).join(" ")}
                            >
                              Tidak Ada
                            </Button>
                          </div>
                        </div>

                        {/* DAMAGED / NOK EXTRA DETAILS */}
                        {isDamaged ? (
                          <div className="mt-4 border-t border-border pt-4 flex flex-col gap-4">
                            {/* 1. AKAN DIHANDLE */}
                            <div>
                              <p className="mb-2 text-[11px] font-bold text-muted-foreground tracking-wider uppercase">
                                AKAN DIHANDLE <span className="text-red-500">*</span>
                              </p>
                              <div className="flex rounded-xl bg-muted p-1">
                                <Button variant="ghost"
                                  type="button"
                                  onClick={() => updateItem(item.id, { handler: "BES" })}
                                  className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                                    "flex-1 rounded-lg py-2.5 text-[13px] font-semibold transition-all",
                                    state.handler === "BES"
                                      ? "bg-brand text-foreground shadow"
                                      : "text-muted-foreground hover:text-foreground"
                                  )].filter(Boolean).join(" ")}
                                >
                                  BES (Internal)
                                </Button>
                                <Button variant="ghost"
                                  type="button"
                                  onClick={() => updateItem(item.id, { handler: "EKSTERNAL" })}
                                  className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                                    "flex-1 rounded-lg py-2.5 text-[13px] font-semibold transition-all",
                                    state.handler === "EKSTERNAL"
                                      ? "bg-brand text-foreground shadow"
                                      : "text-muted-foreground hover:text-foreground"
                                  )].filter(Boolean).join(" ")}
                                >
                                  Eksternal / Vendor
                                </Button>
                              </div>
                            </div>

                            {/* 2. Foto bukti */}
                            <div className="border-t border-border pt-4">
                              <p className="mb-2 text-xs font-bold text-muted-foreground">
                                Foto bukti <span className="text-red-500">*</span>
                              </p>
                              {state.photos.length === 0 ? (
                                <CameraCaptureButton
                                  disabled={state.uploading}
                                  uploading={state.uploading}
                                  watermarkLines={buildChecklistPhotoWatermarkLines({
                                    areaName: `${areaName} (Hand Pallet)`,
                                    userLabel: watermarkUserLabel,
                                    userRole: watermarkUserRole,
                                  })}
                                  onCapture={(file) => void uploadPhoto(item.id, file)}
                                />
                              ) : null}

                              {state.photos.length > 0 ? (
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {state.photos.map((photo) => (
                                    <div key={photo.fileId} className="relative group">
                                      <Button variant="ghost"
                                        type="button"
                                        onClick={() =>
                                          setPreviewPhoto({
                                            itemLabel: item.label,
                                            url: photo.url,
                                          })
                                        }
                                        className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit group block overflow-hidden rounded-xl border border-border bg-ink text-left shadow-[0_4px_14px_rgba(17,17,17,0.08)]"
                                      >
                                        <Image
                                          src={photo.url}
                                          alt={`Foto bukti ${item.label}`}
                                          width={80}
                                          height={80}
                                          className="size-20 object-cover"
                                        />
                                      </Button>
                                      <Button variant="ghost"
                                        type="button"
                                        onClick={() => deletePhoto(item.id, photo.fileId)}
                                        className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-red-600 text-white shadow"
                                        title="Hapus foto"
                                      >
                                        <Trash2 className="size-3" />
                                      </Button>
                                    </div>
                                  ))}
                                  <CameraCaptureButton
                                    disabled={state.uploading}
                                    uploading={state.uploading}
                                    watermarkLines={buildChecklistPhotoWatermarkLines({
                                      areaName: `${areaName} (Hand Pallet)`,
                                      userLabel: watermarkUserLabel,
                                      userRole: watermarkUserRole,
                                    })}
                                    onCapture={(file) => void uploadPhoto(item.id, file)}
                                  />
                                </div>
                              ) : null}
                            </div>

                            {/* 3. TINDAK LANJUT (Dropdown Form Tindak Lanjut) */}
                            <div className="border-t border-border pt-4">
                              <p className="mb-2 text-[11px] font-bold text-muted-foreground tracking-wider uppercase">
                                TINDAK LANJUT <span className="text-red-500">*</span>
                              </p>
                              <Select
                                value={state.repairForm || "SAT/FRM/TS/065_REV:00_161020"}
                                onValueChange={(val) =>
                                  updateItem(item.id, {
                                    repairForm: val || undefined,
                                  })
                                }
                              >
                                <SelectTrigger className="w-full h-11 rounded-xl border-border bg-white text-[13px] text-foreground focus:ring-brand focus:ring-offset-0">
                                  <span
                                    className={cn(
                                      "flex-1 text-left truncate",
                                      !state.repairForm && "text-muted-foreground"
                                    )}
                                  >
                                    {state.repairForm
                                      ? FOLLOW_UP_OPTIONS.find((o) => o.id === state.repairForm)?.label ||
                                        state.repairForm
                                      : "Pilih form tindak lanjut"}
                                  </span>
                                </SelectTrigger>
                                <SelectContent
                                  alignItemWithTrigger={false}
                                  className="rounded-xl border-border bg-white shadow-lg"
                                >
                                  {FOLLOW_UP_OPTIONS.map((opt) => (
                                    <SelectItem
                                      key={opt.id}
                                      value={opt.id}
                                      className="py-2.5 text-[13px] text-foreground focus:bg-brand-soft focus:text-brand-strong"
                                    >
                                      {opt.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>

                            {/* 4. Catatan Temuan */}
                            <div className="border-t border-border pt-4">
                              <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-bold text-muted-foreground">
                                Catatan Temuan / Kerusakan (Opsional)
                              </Label>
                              <Textarea
                                rows={3}
                                placeholder="Tuliskan catatan kerusakan jika ada (contoh: Roda aus, hidrolik bocor halus)..."
                                value={state.notes}
                                onChange={(e) => updateItem(item.id, { notes: e.target.value })}
                                className="field-sizing-fixed min-h-0 w-full rounded-xl border border-border bg-white p-3 text-xs text-foreground focus:border-brand focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-brand/20"
                              />
                            </div>
                          </div>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              ) : null}
            </div>
          )
        })}
      </div>

      {/* GENERAL NOTES */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-[0_4px_16px_rgba(17,17,17,0.04)]">
        <Label className="inline-block leading-normal gap-0 select-text mb-2 block text-xs font-bold text-foreground">
          Catatan Umum / Keterangan Tambahan
        </Label>
        <Textarea
          rows={3}
          value={generalNotes}
          onChange={(e) => setGeneralNotes(e.target.value)}
          placeholder="Catatan tambahan mengenai kondisi hand pallet secara menyeluruh..."
          className="field-sizing-fixed min-h-0 w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground focus:border-brand focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-brand/20"
        />
      </section>

      {/* APPROVAL & SIGNATURE CARD */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-[0_4px_16px_rgba(17,17,17,0.04)] sm:p-5">
        <div className="mb-3 flex items-center justify-between border-b border-border pb-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Verifikasi & Pengesahan Bertingkat
          </h4>
          <span className="rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">
            INTERNAL USE ONLY
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-background p-3 text-center">
            <span className="text-[10px] font-semibold text-muted-foreground">Dibuat oleh</span>
            <p className="mt-1 text-xs font-bold text-foreground">Br Engineering Support</p>
            <p className="mt-2 text-[11px] text-muted-foreground">Pelaksana</p>
          </div>

          <div className="rounded-xl border border-border bg-background p-3 text-center">
            <span className="text-[10px] font-semibold text-muted-foreground">Diperiksa oleh</span>
            <p className="mt-1 text-xs font-bold text-foreground">Br Engineering Coord</p>
            <p className="mt-2 text-[11px] text-muted-foreground">Reviewer</p>
          </div>

          <div className="rounded-xl border border-border bg-background p-3 text-center">
            <span className="text-[10px] font-semibold text-muted-foreground">Disetujui oleh</span>
            <p className="mt-1 text-xs font-bold text-foreground">Br Building & Maintenance Mgr</p>
            <p className="mt-2 text-[11px] text-muted-foreground">Approver</p>
          </div>
        </div>

        <div className="mt-4 border-t border-border pt-3 text-center text-[10px] text-muted-foreground">
          <p className="font-semibold text-foreground">NRA: {FRM_TS_062_NRA}</p>
          <p className="mt-0.5">{FRM_TS_062_REF_NRA}</p>
        </div>
      </section>

      {/* SUBMIT BUTTON BAR */}
      <div className="sticky bottom-4 z-40 rounded-2xl border border-border bg-white/95 p-3.5 shadow-[0_12px_32px_rgba(17,17,17,0.12)] backdrop-blur-md">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-muted-foreground">
            Progress: <span className="font-bold text-foreground">{evaluatedCount}/{totalCount} item</span>
            {damagedCount > 0 && (
              <span className="ml-2 font-bold text-red-600">• {damagedCount} Rusak</span>
            )}
          </div>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isPending}
            className="h-11 w-full rounded-xl bg-brand px-6 text-sm font-bold text-foreground shadow-md transition-all hover:bg-brand-hover disabled:opacity-50 sm:w-auto"
          >
            {isPending ? (
              <span className="flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" />
                Menyimpan...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Send className="size-4" />
                Simpan & Lanjutkan
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* FULLSCREEN PHOTO PREVIEW MODAL */}
      <ReportPhotoPreview
        photo={previewPhoto
          ? {
              url: previewPhoto.url,
              title: previewPhoto.itemLabel || "Preview foto",
            }
          : null}
        onClose={() => setPreviewPhoto(undefined)}
      />
    </div>
  )
}
