"use client"

import { readPhotoUploadResponse } from "@/lib/photos/photo-upload-client"

import { lockedMaintenanceType, restoreChecklistItems } from "@/lib/checklists/edit-state"
import * as React from "react"
import Image from "next/image"
import {
  Activity,
  AlertCircle,
  BatteryCharging,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplet,
  Flame,
  Info,
  Loader2,
  Lock,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wrench,
  X,
  Zap,
} from "lucide-react"

import { CameraCaptureButton } from "@/components/es-dashboard/camera-capture-button"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  getHydrantWeekRanges,
  getCurrentHydrantSemester,
} from "@/lib/checklists/hydrant-calendar"
import type {
  ChecklistCondition,
  ChecklistPayload,
  ChecklistPhoto,
} from "@/lib/checklists/payload"
import { validateChecklistPayload } from "@/lib/checklists/payload"
import { buildChecklistPhotoWatermarkLines } from "@/lib/checklists/photo-watermark"
import { getScheduledChecklistWeek } from "@/lib/date-utils"
import type { ChecklistPeriodType } from "@/lib/es-dashboard-types"
import { cn } from "@/lib/utils"

export type JenisPerawatanOption = "GENERAL_MINGGUAN" | "BULANAN" | "ENAM_BULANAN"

export type FrmTsm006FormProps = {
  reportCode: string
  areaCode: string
  areaName: string
  periodKey: string
  checklistPeriod?: ChecklistPeriodType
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

import {
  type HydrantCategory,
  HYDRANT_CATEGORIES,
} from "@/lib/checklists/frm-tsm-006"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { CHECKLIST_SUBMIT_MESSAGES, startActionToast } from "@/lib/ui/action-toast"

export { type HydrantCategory, HYDRANT_CATEGORIES }

const ALL_ITEMS = HYDRANT_CATEGORIES.flatMap((c) => c.items)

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

type ItemState = {
  condition: ChecklistCondition
  photos: ChecklistPhoto[]
  notes: string
  handler?: "BES" | "EKSTERNAL"
  repairForm?: string | null
  value?: string
  uploading?: boolean
}

export function FrmTsm006Form({
  reportCode,
  areaCode,
  areaName,
  periodKey,
  checklistPeriod,
  watermarkUserLabel,
  watermarkUserRole,
  formCode = "FRM_TSM_006",
  isRepairMode = false,
  initialPayload,
  submitAction,
}: FrmTsm006FormProps) {
  const [jenisHydrant, setJenisHydrant] = React.useState(initialPayload?.jenisHydrant ?? "IHB - OHB")
  const plannedTypes: Partial<Record<ChecklistPeriodType, JenisPerawatanOption>> = { WEEKLY: "GENERAL_MINGGUAN", MONTHLY: "BULANAN", SEMESTER: "ENAM_BULANAN" }
  const plannedType = lockedMaintenanceType(initialPayload?.jenisPerawatan, plannedTypes, checklistPeriod)
  const [manualType, setJenisPerawatan] = React.useState<JenisPerawatanOption | "">(
    (initialPayload?.jenisPerawatan ?? "") as JenisPerawatanOption | "",
  )
  const jenisPerawatan = plannedType ?? manualType
  const calendarInfo = React.useMemo(() => getHydrantWeekRanges(), [])
  const scheduledWeek = getScheduledChecklistWeek(periodKey)
  const [manualWeek, setSelectedWeek] = React.useState<"MGG_1" | "MGG_2" | "MGG_3" | "MGG_4">(
    initialPayload?.subPeriod?.startsWith("MGG_") ? initialPayload.subPeriod as typeof calendarInfo.activeWeekId : calendarInfo.activeWeekId
  )
  const selectedWeek = scheduledWeek ? `MGG_${scheduledWeek}` as const : manualWeek
  const [selectedSemester, setSelectedSemester] = React.useState<"SEMESTER_1" | "SEMESTER_2">(() =>
    initialPayload?.subPeriod === "SEMESTER_1" || initialPayload?.subPeriod === "SEMESTER_2"
      ? initialPayload.subPeriod : getCurrentHydrantSemester()
  )
  const [generalNotes, setGeneralNotes] = React.useState(initialPayload?.generalNotes ?? "")

  const [itemStates, setItemStates] = React.useState<Record<string, ItemState>>(() => restoreChecklistItems<ItemState>(initialPayload, {}))
  const [battery1Volt, setBattery1Volt] = React.useState(initialPayload?.items.find((item) => item.id === "5.I")?.value ?? "")
  const [battery2Volt, setBattery2Volt] = React.useState(initialPayload?.items.find((item) => item.id === "5.J")?.value ?? "")

  const [collapsedCategories, setCollapsedCategories] = React.useState<Record<string, boolean>>({})
  const [uploadNotice, setUploadNotice] = React.useState<{
    tone: "loading" | "success" | "error"
    message: string
  } | null>(null)
  const [errors, setErrors] = React.useState<string[]>([])
  const [isPending, startTransition] = React.useTransition()

  // Dynamic active categories based on selected jenisPerawatan
  const activeCategories = React.useMemo(() => {
    if (!jenisPerawatan) return []
    if (jenisPerawatan === "GENERAL_MINGGUAN") {
      return HYDRANT_CATEGORIES.filter((c) => c.id === "cat-1")
    }
    if (jenisPerawatan === "BULANAN") {
      return HYDRANT_CATEGORIES.filter((c) => c.id !== "cat-1" && c.id !== "cat-12")
    }
    if (jenisPerawatan === "ENAM_BULANAN") {
      return HYDRANT_CATEGORIES.filter((c) => c.id === "cat-12")
    }
    return []
  }, [jenisPerawatan])

  const activeItems = React.useMemo(() => activeCategories.flatMap((c) => c.items), [activeCategories])

  // Track progress based on active items only
  const totalItemsCount = activeItems.length
  const evaluatedCount = activeItems.filter(
    (item) => itemStates[item.id]?.condition !== undefined
  ).length
  const damagedCount = activeItems.filter(
    (item) => itemStates[item.id]?.condition === "RUSAK"
  ).length

  function updateItem(itemId: string, patch: Partial<ItemState>) {
    setItemStates((prev) => {
      const current = prev[itemId] || {
        condition: "BAIK",
        photos: [],
        notes: "",
        handler: "BES" as const,
        repairForm: "SAT/FRM/TS/065_REV:00_161020",
      }

      return {
        ...prev,
        [itemId]: {
          ...current,
          ...patch,
        },
      }
    })
  }

  function setCondition(itemId: string, condition: ChecklistCondition) {
    updateItem(itemId, { condition })
  }

  async function uploadPhoto(itemId: string, file: File) {
    updateItem(itemId, { uploading: true })
    setUploadNotice({ tone: "loading", message: "Sedang mengunggah foto bukti..." })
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
          sequence: (itemStates[itemId]?.photos?.length || 0) + 1,
        })
      )

      const response = await fetch("/api/photos/upload", {
        method: "POST",
        body: formData,
      })
      const payload = await readPhotoUploadResponse(response)

      setItemStates((prev) => {
        const current = prev[itemId] || {
          condition: "RUSAK",
          photos: [],
          notes: "",
          handler: "BES" as const,
          repairForm: "SAT/FRM/TS/065_REV:00_161020",
        }
        return {
          ...prev,
          [itemId]: {
            ...current,
            photos: [...current.photos, payload],
            uploading: false,
          },
        }
      })
      setUploadNotice({ tone: "success", message: "Foto berhasil diunggah." })
      setTimeout(() => setUploadNotice(null), 3000)
    } catch (err) {
      updateItem(itemId, { uploading: false })
      setUploadNotice({
        tone: "error",
        message: err instanceof Error ? err.message : "Gagal mengunggah foto.",
      })
      setTimeout(() => setUploadNotice(null), 4000)
    }
  }

  function handleRemovePhoto(itemId: string, photoIndex: number) {
    setItemStates((prev) => {
      const current = prev[itemId]
      if (!current) return prev

      return {
        ...prev,
        [itemId]: {
          ...current,
          photos: current.photos.filter((_, idx) => idx !== photoIndex),
        },
      }
    })
  }

  function toggleCategory(catId: string) {
    setCollapsedCategories((prev) => ({
      ...prev,
      [catId]: !prev[catId],
    }))
  }

  function buildPayload(): ChecklistPayload {
    let subPeriod: string | undefined = undefined
    let subPeriodLabel: string | undefined = undefined

    if (jenisPerawatan === "GENERAL_MINGGUAN") {
      subPeriod = selectedWeek
      const weekObj = calendarInfo.weeks.find((w) => w.id === selectedWeek)
      subPeriodLabel = weekObj?.label || selectedWeek
    } else if (jenisPerawatan === "BULANAN") {
      subPeriod = "BULANAN"
      subPeriodLabel = `Bulanan (${calendarInfo.monthName} ${calendarInfo.year})`
    } else if (jenisPerawatan === "ENAM_BULANAN") {
      subPeriod = selectedSemester
      subPeriodLabel =
        selectedSemester === "SEMESTER_1"
          ? "Semester 1 (Januari - Juni)"
          : "Semester 2 (Juli - Desember)"
    }
    if (initialPayload?.subPeriod === subPeriod && initialPayload?.subPeriodLabel) {
      subPeriodLabel = initialPayload.subPeriodLabel
    }

    return {
      formCode,
      formName: "Checklist Hydrant",
      areaCode,
      period: "MONTHLY",
      periodKey,
      generalNotes,
      jenisHydrant,
      jenisPerawatan: jenisPerawatan || undefined,
      subPeriod,
      subPeriodLabel,
      items: activeItems.map((item) => {
        const state = itemStates[item.id]
        const fallbackCondition: ChecklistCondition = isRepairMode ? "BAIK" : "BAIK"
        const cond = state?.condition || fallbackCondition

        let itemValue: string | undefined = undefined
        if (item.id === "5.I") itemValue = battery1Volt
        if (item.id === "5.J") itemValue = battery2Volt

        return {
          id: item.id,
          label: `${item.code} ${item.label}`,
          condition: cond,
          photos: state?.photos || [],
          value: itemValue,
          notes:
            state?.notes?.trim() ||
            (cond === "RUSAK"
              ? state?.repairForm === "SAT/FRM/TSM/014_REV:000_060423"
                ? "Form Estimasi Biaya ME (014)"
                : state?.repairForm === "REPAIR_TANPA_BIAYA"
                ? "Repair Tanpa Biaya"
                : "Form Perbaikan / Penggantian Spare Part Equipment (065)"
              : ""),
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

    if (!jenisPerawatan) {
      setErrors(["Silakan pilih Jenis Perawatan terlebih dahulu."])
      return
    }

    if (!isRepairMode && evaluatedCount < totalItemsCount) {
      setErrors([
        `Seluruh item wajib dievaluasi (${evaluatedCount} dari ${totalItemsCount} terisi). Silakan periksa item yang belum diisi.`,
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
      {/* Toast Notification */}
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

      {/* CARD 1: Identitas Unit Hydrant & Lokasi */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-[0_4px_16px_rgba(17,17,17,0.04)] sm:p-5">
        <div className="flex items-center gap-3 border-b border-border pb-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
            <Droplet className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-foreground sm:text-lg">
              Identitas Unit Hydrant & Lokasi
            </h2>
            <p className="text-xs text-muted-foreground">
              {areaName} • SAT/FRM/TSM/006_Rev_000_261022
            </p>
          </div>
        </div>

        {/* BARIS 1: Inputan Jenis Hydrant dan Periode / Tahun */}
        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-bold text-foreground">
              Jenis Hydrant <span className="text-brand-strong">*</span>
            </Label>
            <Input
              placeholder="mis. IHB - OHB"
              value={jenisHydrant}
              onChange={(e) => setJenisHydrant(e.target.value)}
              className="h-10 border-border bg-background text-sm font-semibold focus-visible:border-brand focus-visible:ring-brand/20"
            />
          </div>

          <div>
            <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-bold text-foreground">
              Periode / Tahun
            </Label>
            <div className="flex h-10 items-center justify-between rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground">
              <span>{periodKey || calendarInfo.year}</span>
              <span className="text-[11px] font-medium text-muted-foreground">Tahun Berjalan</span>
            </div>
          </div>
        </div>

        {/* BARIS 2: Dropdown Jenis Perawatan */}
        <div className="mt-3.5">
          <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-bold text-foreground">
            Jenis Perawatan <span className="text-brand-strong">*</span>
          </Label>
          <Select
            value={jenisPerawatan}
            disabled={!!plannedType}
            onValueChange={(val) => setJenisPerawatan(val as JenisPerawatanOption)}
          >
            <SelectTrigger className="w-full h-11 rounded-xl border-border bg-white text-[13px] text-foreground focus:ring-brand focus:ring-offset-0">
              <span className={cn("flex-1 text-left truncate", !jenisPerawatan && "text-muted-foreground")}>
                {jenisPerawatan === "GENERAL_MINGGUAN"
                  ? "General Mingguan"
                  : jenisPerawatan === "BULANAN"
                  ? "General"
                  : jenisPerawatan === "ENAM_BULANAN"
                  ? "Enam Bulan"
                  : "-- Pilih Jenis Perawatan --"}
              </span>
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false} className="rounded-xl border-border bg-white shadow-lg">
              <SelectItem
                value="GENERAL_MINGGUAN"
                className="text-foreground hover:bg-brand-soft focus:bg-brand-soft focus:text-brand-strong data-[state=checked]:bg-brand-soft data-[state=checked]:text-brand-strong font-medium py-2.5 cursor-pointer text-xs"
              >
                General Mingguan
              </SelectItem>
              <SelectItem
                value="BULANAN"
                className="text-foreground hover:bg-brand-soft focus:bg-brand-soft focus:text-brand-strong data-[state=checked]:bg-brand-soft data-[state=checked]:text-brand-strong font-medium py-2.5 cursor-pointer text-xs"
              >
                General
              </SelectItem>
              <SelectItem
                value="ENAM_BULANAN"
                className="text-foreground hover:bg-brand-soft focus:bg-brand-soft focus:text-brand-strong data-[state=checked]:bg-brand-soft data-[state=checked]:text-brand-strong font-medium py-2.5 cursor-pointer text-xs"
              >
                Enam Bulan
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* BARIS 3: Sub-Selector Dinamis */}
        {jenisPerawatan === "GENERAL_MINGGUAN" && (
          <div className="mt-4 rounded-xl border border-brand/25 bg-brand-soft p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand/40 pb-2.5">
              <div className="flex items-center gap-2">
                <Calendar className="size-4 text-brand-strong" />
                <span className="text-xs font-bold text-foreground">
                  Pilih Minggu Pelaksanaan • {calendarInfo.monthName} {calendarInfo.year}
                </span>
              </div>
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-accent-foreground">
                Total {calendarInfo.daysInMonth} Hari
              </span>
            </div>

            {/* 2 Baris: Baris 1 (Mgg 1 & 2), Baris 2 (Mgg 3 & 4) */}
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {calendarInfo.weeks.map((w) => {
                const isSelected = selectedWeek === w.id
                return (
                  <Button variant="ghost"
                    key={w.id}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={scheduledWeek ? !isSelected : w.isPast}
                    onClick={() => setSelectedWeek(w.id)}
                    className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                      "flex flex-col items-start rounded-xl border p-2.5 text-left transition-all",
                      w.isPast
                        ? "border-dashed border-border bg-muted text-muted-foreground opacity-75 cursor-not-allowed"
                        : isSelected
                        ? "border-brand bg-white text-foreground shadow-sm ring-2 ring-brand/20"
                        : "border-border bg-white text-muted-foreground hover:border-brand/50 hover:bg-brand-soft"
                    )].filter(Boolean).join(" ")}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className={cn("text-xs font-bold", isSelected && "text-brand-strong")}>
                        Mgg {w.weekNumber}
                      </span>
                      {w.isPast ? (
                        <span className="flex items-center gap-0.5 text-[9px] font-bold text-muted-foreground">
                          <Lock className="size-2.5" /> Lewat
                        </span>
                      ) : w.isCurrent ? (
                        <span className="rounded bg-brand-soft px-1.5 py-0.5 text-[9px] font-bold text-brand-strong">
                          Aktif
                        </span>
                      ) : null}
                    </div>
                    <span className="mt-1 text-[11px] font-medium leading-tight text-muted-foreground">
                      {w.startDay} - {w.endDay} {calendarInfo.monthShort}
                    </span>
                  </Button>
                )
              })}
            </div>
            <p className="mt-2 text-[10px] text-muted-foreground">
              * Minggu yang sudah terlewat terkunci otomatis dan tidak dapat diinput ulang.
            </p>
          </div>
        )}

        {jenisPerawatan === "ENAM_BULANAN" && (
          <div className="mt-4 rounded-xl border border-brand/25 bg-brand-soft p-3.5 sm:p-4">
            <div className="flex items-center gap-2 border-b border-brand/40 pb-2.5">
              <Calendar className="size-4 text-brand-strong" />
              <span className="text-xs font-bold text-foreground">
                Pilih Semester Pelaksanaan • Tahun {calendarInfo.year}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {[
                { id: "SEMESTER_1" as const, label: "Semester 1", period: "Januari - Juni" },
                { id: "SEMESTER_2" as const, label: "Semester 2", period: "Juli - Desember" },
              ].map((sem) => {
                const isSelected = selectedSemester === sem.id
                return (
                  <Button variant="ghost"
                    key={sem.id}
                    type="button"
                    onClick={() => setSelectedSemester(sem.id)}
                    className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                      "flex items-center justify-between rounded-xl border p-3 text-left transition-all",
                      isSelected
                        ? "border-brand bg-white text-foreground shadow-sm ring-2 ring-brand/20"
                        : "border-border bg-white text-muted-foreground hover:border-brand/50 hover:bg-brand-soft"
                    )].filter(Boolean).join(" ")}
                  >
                    <div>
                      <span className={cn("text-xs font-bold block", isSelected && "text-brand-strong")}>
                        {sem.label}
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {sem.period}
                      </span>
                    </div>
                    {isSelected && (
                      <span className="grid size-5 place-items-center rounded-full bg-brand-soft text-brand-strong">
                        <Check className="size-3 stroke-[3]" />
                      </span>
                    )}
                  </Button>
                )
              })}
            </div>
          </div>
        )}

        {jenisPerawatan === "BULANAN" && (
          <div className="mt-4 rounded-xl border border-amber-200/70 bg-amber-50/40 p-3.5 text-xs text-muted-foreground">
            <div className="flex items-center gap-2 font-bold text-foreground">
              <Calendar className="size-4 text-amber-600" />
              <span>Pemeriksaan Bulanan Rutin ({calendarInfo.monthName} {calendarInfo.year})</span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Mencakup Kategori 2 s/d 11: Panel elektrik, kabel koneksi, mesin diesel pump, pemipaan, valve, pompa-pompa, mounting body, dan water reservoir.
            </p>
          </div>
        )}

        <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <span className="rounded-md bg-muted px-2 py-0.5 font-medium text-muted-foreground">
            Reff: SAT/KEB/TSM/002 Kebijakan Perawatan Hydrant
          </span>
        </div>
      </section>

      {/* TAMPILAN CHECKLIST: DEFAULT HIDDEN JIKA BELUM PILIH JENIS PERAWATAN */}
      {!jenisPerawatan ? (
        <section className="rounded-2xl border border-dashed border-border bg-background p-8 text-center sm:p-10 shadow-sm">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand-strong">
            <Droplet className="size-6" />
          </div>
          <h3 className="mt-3 text-base font-bold text-foreground">
            Checklist Hydrant Siap Digunakan
          </h3>
          <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-muted-foreground">
            Silakan pilih <strong>Jenis Perawatan</strong> di atas (General Mingguan, Bulanan, atau 6 Bulanan) untuk menampilkan daftar item checklist yang sesuai.
          </p>
        </section>
      ) : (
        <>
          {/* Progress Floating Summary */}
          <section className="rounded-2xl border border-border bg-white p-3.5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-muted-foreground">Status Evaluasi Item</span>
              <span className="text-foreground">
                {evaluatedCount} / {totalItemsCount} Dievaluasi
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-brand transition-all duration-300"
                style={{ width: `${totalItemsCount > 0 ? (evaluatedCount / totalItemsCount) * 100 : 0}%` }}
              />
            </div>
            {damagedCount > 0 && (
              <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-red-600">
                <AlertCircle className="size-3.5" />
                <span>{damagedCount} item dilaporkan rusak (wajib bukti foto & tindak lanjut)</span>
              </div>
            )}
          </section>

          {/* KATEGORI CHECKLIST DINAMIS */}
          {activeCategories.map((cat) => {
        const isCollapsed = collapsedCategories[cat.id]
        const catItemsEvaluated = cat.items.filter((item) => itemStates[item.id]?.condition).length
        const catItemsDamaged = cat.items.filter(
          (item) => itemStates[item.id]?.condition === "RUSAK"
        ).length

        return (
          <section
            key={cat.id}
            className="rounded-2xl border border-border bg-white shadow-[0_4px_16px_rgba(17,17,17,0.04)] overflow-hidden"
          >
            {/* Header Kategori */}
            <Button variant="ghost"
              type="button"
              onClick={() => toggleCategory(cat.id)}
              className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit flex w-full items-center justify-between border-b border-border p-4 text-left hover:bg-background transition-colors sm:p-5"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
                  {cat.frequencyTone === "sky" ? (
                    <Activity className="size-4.5" />
                  ) : cat.frequencyTone === "orange" || cat.frequencyTone === "indigo" ? (
                    <Flame className="size-4.5" />
                  ) : (
                    <Wrench className="size-4.5" />
                  )}
                </span>
                <div>
                  <h3 className="text-sm font-bold text-foreground sm:text-base">
                    {cat.title}
                  </h3>
                  <p className="text-xs text-muted-foreground">{cat.subtitle}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  {catItemsEvaluated}/{cat.items.length}
                </span>
                {catItemsDamaged > 0 && (
                  <span className="grid size-5 place-items-center rounded-full bg-red-100 text-[10px] font-bold text-red-600">
                    {catItemsDamaged}
                  </span>
                )}
                {isCollapsed ? (
                  <ChevronDown className="size-5 text-muted-foreground" />
                ) : (
                  <ChevronUp className="size-5 text-muted-foreground" />
                )}
              </div>
            </Button>

            {/* List Item dalam Kategori (Kartu Putih seperti Form 016) */}
            {!isCollapsed && (
              <div className="flex flex-col gap-3 p-3 sm:p-4 bg-background/60">
                {cat.items.map((item) => {
                  const state = itemStates[item.id]
                  const isDamaged = state?.condition === "RUSAK"
                  const isGood = state?.condition === "BAIK"

                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border bg-white p-3.5 transition-all shadow-[0_2px_8px_rgba(17,17,17,0.02)]"
                    >
                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-foreground">
                              {item.code}
                            </span>
                            <span className="text-xs font-semibold text-foreground">
                              {item.label}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                              Tindakan: {item.action}
                            </span>
                          </div>
                        </div>

                        {/* Opsi Kondisi (Baik / Rusak) */}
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
                              isGood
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
                                handler: state?.handler || "BES",
                                repairForm: state?.repairForm || "SAT/FRM/TS/065_REV:00_161020",
                              })
                            }}
                            className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                              "flex-1 rounded-xl border px-3 py-2 text-xs font-bold transition-all sm:flex-none",
                              isDamaged
                                ? "border-red-500 bg-red-50 text-red-700 shadow-xs font-bold"
                                : "border-border bg-muted text-muted-foreground hover:border-border hover:text-foreground"
                            )].filter(Boolean).join(" ")}
                          >
                            Rusak (X)
                          </Button>
                        </div>
                      </div>

                      {/* Khusus Item 5.I & 5.J (Input Nilai Tegangan Baterai 1 & 2) */}
                      {item.hasVoltageInput && (
                        <div className="mt-2.5 rounded-lg border border-border bg-white p-2.5">
                          <Label className="inline-block leading-normal gap-0 select-text mb-1 block text-[11px] font-bold text-foreground">
                            Hasil Ukur Tegangan (Volt)
                          </Label>
                          <div className="flex items-center gap-2">
                            <Input
                              placeholder="mis. 13.2"
                              value={item.id === "5.I" ? battery1Volt : battery2Volt}
                              onChange={(e) => {
                                if (item.id === "5.I") setBattery1Volt(e.target.value)
                                if (item.id === "5.J") setBattery2Volt(e.target.value)
                              }}
                              className="h-8 max-w-[140px] border-border text-xs font-bold"
                            />
                            <span className="text-xs font-semibold text-muted-foreground">Volt DC</span>
                          </div>
                        </div>
                      )}

                      {/* Detail Temuan Kerusakan Jika Rusak (Identik Form 016) */}
                      {isDamaged && (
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
                                  state?.handler === "BES"
                                    ? "bg-brand text-foreground shadow"
                                    : "text-muted-foreground hover:text-foreground"
                                )].filter(Boolean).join(" ")}
                              >
                                BES
                              </Button>
                              <Button variant="ghost"
                                type="button"
                                onClick={() => updateItem(item.id, { handler: "EKSTERNAL" })}
                                className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                                  "flex-1 rounded-lg py-2.5 text-[13px] font-semibold transition-all",
                                  state?.handler === "EKSTERNAL"
                                    ? "bg-brand text-foreground shadow"
                                    : "text-muted-foreground hover:text-foreground"
                                )].filter(Boolean).join(" ")}
                              >
                                Eksternal
                              </Button>
                            </div>
                          </div>

                          {/* 2. Foto bukti */}
                          <div className="border-t border-border pt-4">
                            <p className="mb-2 text-xs font-bold text-muted-foreground">
                              Foto bukti <span className="text-red-500">*</span>
                            </p>
                            {!state?.photos || state.photos.length === 0 ? (
                              <CameraCaptureButton
                                disabled={state?.uploading}
                                uploading={state?.uploading}
                                watermarkLines={buildChecklistPhotoWatermarkLines({
                                  areaName: `${areaName} (Hydrant - ${item.code})`,
                                  userLabel: watermarkUserLabel,
                                  userRole: watermarkUserRole,
                                })}
                                onCapture={(file) => void uploadPhoto(item.id, file)}
                              />
                            ) : null}

                            {state?.photos && state.photos.length > 0 ? (
                              <div className="flex flex-wrap gap-2">
                                {state.photos.map((photo, pIdx) => (
                                  <div key={photo.fileId} className="relative group">
                                    <div className="group block overflow-hidden rounded-xl border border-border bg-ink text-left shadow-[0_4px_14px_rgba(17,17,17,0.08)]">
                                      <Image
                                        src={photo.url}
                                        alt={`Foto bukti ${item.label}`}
                                        width={80}
                                        height={80}
                                        className="size-20 object-cover"
                                      />
                                    </div>
                                    <Button variant="ghost"
                                      type="button"
                                      onClick={() => handleRemovePhoto(item.id, pIdx)}
                                      className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-red-600 text-white shadow"
                                      title="Hapus foto"
                                    >
                                      <Trash2 className="size-3" />
                                    </Button>
                                  </div>
                                ))}
                                <CameraCaptureButton
                                  disabled={state?.uploading}
                                  uploading={state?.uploading}
                                  watermarkLines={buildChecklistPhotoWatermarkLines({
                                    areaName: `${areaName} (Hydrant - ${item.code})`,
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
                              value={state?.repairForm || "SAT/FRM/TS/065_REV:00_161020"}
                              onValueChange={(val) =>
                                updateItem(item.id, {
                                  repairForm: val || undefined,
                                  notes:
                                    val === "SAT/FRM/TS/065_REV:00_161020"
                                      ? "Form Penggantian Spare Part (065)"
                                      : val === "SAT/FRM/TSM/014_REV:000_060423"
                                      ? "Form Estimasi Biaya Sipil & ME (014)"
                                      : "Repair Tanpa Biaya",
                                })
                              }
                            >
                              <SelectTrigger className="w-full h-11 rounded-xl border-border bg-white text-[13px] text-foreground focus:ring-brand focus:ring-offset-0">
                                <span className={cn("flex-1 text-left truncate", !state?.repairForm && "text-muted-foreground")}>
                                  {state?.repairForm
                                    ? FOLLOW_UP_OPTIONS.find((o) => o.id === state.repairForm)?.label || state.repairForm
                                    : "Pilih form tindak lanjut"}
                                </span>
                              </SelectTrigger>
                              <SelectContent alignItemWithTrigger={false} className="rounded-xl border-border bg-white shadow-lg">
                                {FOLLOW_UP_OPTIONS.map((opt) => (
                                  <SelectItem
                                    key={opt.id}
                                    value={opt.id}
                                    className="text-foreground hover:bg-brand-soft focus:bg-brand-soft focus:text-brand-strong data-[state=checked]:bg-brand-soft data-[state=checked]:text-brand-strong font-medium py-2.5 cursor-pointer text-xs"
                                  >
                                    {opt.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )
      })}
        </>
      )}

      {/* CARD: Catatan dan Keterangan Pelaksanaan */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-[0_4px_16px_rgba(17,17,17,0.04)] sm:p-5">
        <Label className="inline-block leading-normal gap-0 select-text mb-2 block text-xs font-bold text-foreground">
          Catatan & Keterangan Pelaksanaan
        </Label>
        <Textarea
          rows={3}
          placeholder="Tuliskan catatan teknis atau rangkuman hasil pengujian sistem hydrant..."
          value={generalNotes}
          onChange={(e) => setGeneralNotes(e.target.value)}
          className="field-sizing-fixed min-h-0 w-full rounded-xl border border-border bg-background p-3 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/20"
        />
      </section>

      {/* CARD: Identitas Pelaksana & Verifikasi */}
      <section className="rounded-2xl border border-border bg-background p-4 text-xs text-muted-foreground sm:p-5">
        <div className="flex items-center gap-2 font-bold text-foreground">
          <Info className="size-4 text-brand-strong" />
          <span>Verifikasi & Pelaksana Inspeksi</span>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-white p-2.5">
            <span className="block text-[10px] font-semibold text-muted-foreground">Dibuat oleh (ES)</span>
            <span className="font-bold text-foreground">{watermarkUserLabel}</span>
          </div>
          <div className="rounded-xl border border-border bg-white p-2.5">
            <span className="block text-[10px] font-semibold text-muted-foreground">Diperiksa oleh</span>
            <span className="font-bold text-muted-foreground">Branch Engineering Coord</span>
          </div>
          <div className="rounded-xl border border-border bg-white p-2.5">
            <span className="block text-[10px] font-semibold text-muted-foreground">Diketahui oleh</span>
            <span className="font-bold text-muted-foreground">Branch B&M Mgr</span>
          </div>
        </div>
      </section>

      {/* Error Notices */}
      {errors.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          <div className="mb-1 flex items-center gap-1.5 font-bold">
            <AlertCircle className="size-4 text-red-600" />
            <span>Terdapat kendala sebelum submit:</span>
          </div>
          <ul className="list-inside list-disc space-y-0.5">
            {errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Submit Button */}
      <div className="pt-2">
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={isPending}
          className="h-12 w-full rounded-2xl bg-brand text-sm font-bold text-foreground shadow-lg shadow-brand/25 transition-all hover:bg-brand-hover disabled:opacity-50"
        >
          {isPending ? (
            <div className="flex items-center gap-2">
              <Loader2 className="size-4 animate-spin" />
              <span>Menyimpan Laporan Hydrant...</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Send className="size-4" />
              <span>Simpan & Kirim Checklist Hydrant</span>
            </div>
          )}
        </Button>
      </div>
    </div>
  )
}
