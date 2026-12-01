"use client"

import { readPhotoUploadResponse } from "@/lib/photos/photo-upload-client"

import { lockedMaintenanceType, restoreChecklistItems } from "@/lib/checklists/edit-state"
import * as React from "react"
import Image from "next/image"
import {
  AlertCircle,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  Send,
  Sun,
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
} from "@/components/ui/select"
import type {
  ChecklistCondition,
  ChecklistPayload,
  ChecklistPhoto,
} from "@/lib/checklists/payload"
import { validateChecklistPayload } from "@/lib/checklists/payload"
import { buildChecklistPhotoWatermarkLines } from "@/lib/checklists/photo-watermark"
import type { ChecklistPeriodType } from "@/lib/es-dashboard-types"
import { cn } from "@/lib/utils"

export type JenisPerawatanPLTSOption = "BULANAN" | "TIGA_BULANAN"

export type FrmTsm007FormProps = {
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
  type PLTSCategory,
  PLTS_CATEGORIES,
  getPltsCategoriesForType,
} from "@/lib/checklists/frm-tsm-007"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { CHECKLIST_SUBMIT_MESSAGES, startActionToast } from "@/lib/ui/action-toast"

export { type PLTSCategory, PLTS_CATEGORIES }

const FOLLOW_UP_OPTIONS = [
  { id: "SAT/FRM/TS/065_REV:00_161020", label: "Form Perbaikan / Penggantian Spare Part Equipment (065)" },
  { id: "REPAIR_TANPA_BIAYA", label: "Repair Tanpa Biaya" },
]

type ItemState = {
  condition: ChecklistCondition
  photos: ChecklistPhoto[]
  notes: string
  handler?: "BES" | "EKSTERNAL"
  repairForm?: string | null
  voltageValue?: string
  uploading?: boolean
}

export function FrmTsm007Form({
  reportCode,
  areaCode,
  areaName,
  periodKey,
  checklistPeriod,
  watermarkUserLabel,
  watermarkUserRole,
  formCode = "FRM_TSM_007",
  isRepairMode = false,
  initialPayload,
  submitAction,
}: FrmTsm007FormProps) {
  const currentYear = new Date().getFullYear()
  const [daya, setDaya] = React.useState(initialPayload?.dayaPLTS ?? "")
  const [tahun, setTahun] = React.useState(initialPayload?.tahunPLTS ?? String(currentYear))
  const plannedTypes: Partial<Record<ChecklistPeriodType, JenisPerawatanPLTSOption>> = { MONTHLY: "BULANAN", QUARTERLY: "TIGA_BULANAN" }
  const plannedType = lockedMaintenanceType(initialPayload?.jenisPerawatan, plannedTypes, checklistPeriod)
  const [manualType, setJenisPerawatan] = React.useState<JenisPerawatanPLTSOption | "">(
    (initialPayload?.jenisPerawatan ?? "") as JenisPerawatanPLTSOption | "",
  )
  const jenisPerawatan = plannedType ?? manualType
  const [generalNotes, setGeneralNotes] = React.useState(initialPayload?.generalNotes ?? "")
  const [itemStates, setItemStates] = React.useState<Record<string, ItemState>>(() => restoreChecklistItems<ItemState>(initialPayload, {}))
  const [collapsedCategories, setCollapsedCategories] = React.useState<Record<string, boolean>>({})
  const [uploadNotice, setUploadNotice] = React.useState<{ tone: "loading" | "success" | "error"; message: string } | null>(null)
  const [errors, setErrors] = React.useState<string[]>([])
  const [isPending, startTransition] = React.useTransition()

  const activeCategories = React.useMemo(() => {
    return getPltsCategoriesForType(jenisPerawatan || undefined)
  }, [jenisPerawatan])

  const activeItems = React.useMemo(() => activeCategories.flatMap((c) => c.items), [activeCategories])
  const totalItemsCount = activeItems.length
  const evaluatedCount = activeItems.filter((item) => itemStates[item.id]?.condition !== undefined).length
  const damagedCount = activeItems.filter((item) => itemStates[item.id]?.condition === "RUSAK").length

  function updateItem(itemId: string, patch: Partial<ItemState>) {
    setItemStates((prev) => {
      const current = prev[itemId] || { condition: "BAIK" as ChecklistCondition, photos: [], notes: "", handler: "BES" as const, repairForm: "SAT/FRM/TS/065_REV:00_161020" }
      return { ...prev, [itemId]: { ...current, ...patch } }
    })
  }

  async function uploadPhoto(itemId: string, file: File) {
    updateItem(itemId, { uploading: true })
    setUploadNotice({ tone: "loading", message: "Sedang mengunggah foto bukti..." })
    setErrors([])
    try {
      const formData = new FormData()
      formData.set("file", file)
      formData.set("context", JSON.stringify({ kind: "CHECKLIST_ITEM", reportCode, formCode, itemId, sequence: (itemStates[itemId]?.photos?.length || 0) + 1 }))
      const response = await fetch("/api/photos/upload", { method: "POST", body: formData })
      const payload = await readPhotoUploadResponse(response)
      setItemStates((prev) => {
        const current = prev[itemId] || { condition: "RUSAK" as ChecklistCondition, photos: [], notes: "", handler: "BES" as const, repairForm: "SAT/FRM/TS/065_REV:00_161020" }
        return { ...prev, [itemId]: { ...current, photos: [...current.photos, payload], uploading: false } }
      })
      setUploadNotice({ tone: "success", message: "Foto berhasil diunggah." })
      setTimeout(() => setUploadNotice(null), 3000)
    } catch (err) {
      updateItem(itemId, { uploading: false })
      setUploadNotice({ tone: "error", message: err instanceof Error ? err.message : "Gagal mengunggah foto." })
      setTimeout(() => setUploadNotice(null), 4000)
    }
  }

  function handleRemovePhoto(itemId: string, photoIndex: number) {
    setItemStates((prev) => {
      const current = prev[itemId]
      if (!current) return prev
      return { ...prev, [itemId]: { ...current, photos: current.photos.filter((_, idx) => idx !== photoIndex) } }
    })
  }

  function toggleCategory(catId: string) {
    setCollapsedCategories((prev) => ({ ...prev, [catId]: !prev[catId] }))
  }

  function buildPayload(): ChecklistPayload {
    return {
      formCode,
      formName: "Checklist Pembangkit Listrik Tenaga Surya (PLTS)",
      areaCode,
      period: "MONTHLY",
      periodKey,
      generalNotes,
      dayaPLTS: daya,
      tahunPLTS: tahun,
      jenisPerawatan: jenisPerawatan || undefined,
      subPeriod: jenisPerawatan || undefined,
      subPeriodLabel: jenisPerawatan === "BULANAN" ? "1 Bulanan" : "3 Bulanan",
      items: activeItems.map((item) => {
        const state = itemStates[item.id]
        const cond = state?.condition || ("BAIK" as ChecklistCondition)
        return {
          id: item.id,
          label: `${item.code} ${item.label}`,
          condition: cond,
          photos: state?.photos || [],
          value: item.hasVoltageInput ? state?.voltageValue : undefined,
          notes: state?.notes?.trim() || (cond === "RUSAK" ? state?.repairForm === "SAT/FRM/TSM/014_REV:000_060423" ? "Form Estimasi Biaya ME (014)" : state?.repairForm === "REPAIR_TANPA_BIAYA" ? "Repair Tanpa Biaya" : "Form Perbaikan / Penggantian Spare Part Equipment (065)" : ""),
          handler: state?.handler,
          repairForm: state?.repairForm || undefined,
          repairFormName: state?.repairForm === "SAT/FRM/TS/065_REV:00_161020" ? "Form Perbaikan / Penggantian Spare Part Equipment (065)" : state?.repairForm === "SAT/FRM/TSM/014_REV:000_060423" ? "Form Estimasi Biaya ME (014)" : state?.repairForm === "REPAIR_TANPA_BIAYA" ? "Repair Tanpa Biaya" : undefined,
        }
      }),
    }
  }

  function handleSubmit() {
    setErrors([])
    if (!jenisPerawatan) { setErrors(["Silakan pilih Jenis Perawatan terlebih dahulu."]); return }
    if (!isRepairMode && evaluatedCount < totalItemsCount) { setErrors([`Seluruh item wajib dievaluasi (${evaluatedCount} dari ${totalItemsCount} terisi).`]); return }
    const payload = buildPayload()
    const validation = validateChecklistPayload(payload)
    if (!validation.valid) { setErrors(validation.errors); return }
    startTransition(async () => {
      const notice = startActionToast(CHECKLIST_SUBMIT_MESSAGES.loading)
      try {
        const result = await submitAction({ reportCode, payload })
        if (!result.ok) { notice.errors(result.errors); setErrors(result.errors); return }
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
      {uploadNotice ? (
        <div className={cn("fixed left-1/2 top-[max(1rem,env(safe-area-inset-top))] z-50 flex w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 items-center gap-2 rounded-2xl border bg-white px-4 py-3 text-sm font-semibold shadow-[0_12px_30px_rgba(17,17,17,0.16)]", uploadNotice.tone === "loading" && "border-border text-foreground", uploadNotice.tone === "success" && "border-emerald-200 bg-emerald-50 text-emerald-800", uploadNotice.tone === "error" && "border-brand/40 bg-brand-soft text-accent-foreground")} role="status">
          {uploadNotice.tone === "loading" ? <Loader2 className="size-4 animate-spin text-brand-strong" /> : uploadNotice.tone === "success" ? <Check className="size-4 text-emerald-600" /> : <X className="size-4 text-red-600" />}
          <span>{uploadNotice.message}</span>
        </div>
      ) : null}

      {/* CARD: Identitas Unit PLTS */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-[0_4px_16px_rgba(17,17,17,0.04)] sm:p-5">
        <div className="flex items-center gap-3 border-b border-border pb-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
            <Sun className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-foreground sm:text-lg">Identitas Unit PLTS &amp; Lokasi</h2>
            <p className="text-xs text-muted-foreground">{areaName} • SAT/FRM/TSM/007_Rev_000_111122</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3.5">
          <div>
            <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-bold text-foreground">Daya Total PLTS <span className="text-brand-strong">*</span></Label>
            <div className="flex items-center gap-2">
              <Input placeholder="mis. 198" value={daya} onChange={(e) => setDaya(e.target.value)} className="w-full !h-11 h-11 rounded-xl border border-border bg-white px-3 text-[13px] font-semibold text-foreground shadow-[0_2px_8px_rgba(17,17,17,0.02)] outline-none focus:border-brand/50 focus:ring-3 focus:ring-brand/20 focus-visible:border-brand/50 focus-visible:ring-3 focus-visible:ring-brand/20 focus-visible:ring-offset-0 transition-all" />
              <span className="shrink-0 text-xs font-semibold text-muted-foreground">KWp</span>
            </div>
          </div>
          <div>
            <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-bold text-foreground">Tahun</Label>
            <Input placeholder={String(currentYear)} value={tahun} onChange={(e) => setTahun(e.target.value)} className="w-full !h-11 h-11 rounded-xl border border-border bg-white px-3 text-[13px] font-semibold text-foreground shadow-[0_2px_8px_rgba(17,17,17,0.02)] outline-none focus:border-brand/50 focus:ring-3 focus:ring-brand/20 focus-visible:border-brand/50 focus-visible:ring-3 focus-visible:ring-brand/20 focus-visible:ring-offset-0 transition-all" />
          </div>
        </div>

        <div className="mt-3.5">
          <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-bold text-foreground">Jenis Perawatan <span className="text-brand-strong">*</span></Label>
          <Select value={jenisPerawatan} disabled={!!plannedType} onValueChange={(val) => setJenisPerawatan(val as JenisPerawatanPLTSOption)}>
            <SelectTrigger className="w-full !h-11 h-11 rounded-xl border border-border bg-white px-3 text-[13px] text-foreground shadow-[0_2px_8px_rgba(17,17,17,0.02)] outline-none focus:border-brand/50 focus:ring-3 focus:ring-brand/20 focus-visible:border-brand/50 focus-visible:ring-3 focus-visible:ring-brand/20 focus-visible:ring-offset-0 transition-all">
              <span className={cn("flex-1 text-left truncate", !jenisPerawatan && "text-muted-foreground")}>
                {jenisPerawatan === "BULANAN" ? "1 (satu) Bulanan" : jenisPerawatan === "TIGA_BULANAN" ? "3 (tiga) Bulanan" : "-- Pilih Jenis Perawatan --"}
              </span>
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false} className="rounded-xl border-border bg-white shadow-lg">
              <SelectItem value="BULANAN" className="text-foreground hover:bg-brand-soft focus:bg-brand-soft focus:text-brand-strong data-[state=checked]:bg-brand-soft data-[state=checked]:text-brand-strong font-medium py-2.5 cursor-pointer text-xs">1 (satu) Bulanan</SelectItem>
              <SelectItem value="TIGA_BULANAN" className="text-foreground hover:bg-brand-soft focus:bg-brand-soft focus:text-brand-strong data-[state=checked]:bg-brand-soft data-[state=checked]:text-brand-strong font-medium py-2.5 cursor-pointer text-xs">3 (tiga) Bulanan</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {jenisPerawatan === "BULANAN" && (
          <div className="mt-4 rounded-xl border border-orange-200/70 bg-orange-50/40 p-3.5">
            <div className="flex items-center gap-2 font-bold text-foreground text-xs"><Calendar className="size-4 text-brand-strong" /><span>Pemeriksaan 1 Bulanan</span></div>
            <p className="mt-1 text-[11px] text-muted-foreground">Mencakup: Panel Surya Atap, Panel DC Protection, Panel Inverter, Panel Combiner, Panel Communication &amp; Modem Wi-Fi, Instalasi Grounding (Kategori 1–5 dan 8).</p>
          </div>
        )}
        {jenisPerawatan === "TIGA_BULANAN" && (
          <div className="mt-4 rounded-xl border border-orange-200/70 bg-orange-50/40 p-3.5">
            <div className="flex items-center gap-2 font-bold text-foreground text-xs"><Calendar className="size-4 text-brand-strong" /><span>Pemeriksaan 3 Bulanan</span></div>
            <p className="mt-1 text-[11px] text-muted-foreground">Mencakup: Pembersihan Panel Surya dan Jalur Kabel &amp; Tray Metal Kabel (Kategori 6–7).</p>
          </div>
        )}

        <div className="mt-3.5 flex flex-wrap gap-2 text-[11px]">
          <span className="rounded-md bg-muted px-2 py-0.5 font-medium text-muted-foreground">Reff: SAT/KEB/TSM/003 Kebijakan Perawatan PLTS di HO/Branch/Depo</span>
        </div>
      </section>

      {!jenisPerawatan ? (
        <section className="rounded-2xl border border-dashed border-border bg-background p-8 text-center sm:p-10 shadow-sm">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand-strong"><Sun className="size-6" /></div>
          <h3 className="mt-3 text-base font-bold text-foreground">Checklist PLTS Siap Digunakan</h3>
          <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-muted-foreground">Silakan pilih <strong>Jenis Perawatan</strong> di atas (1 Bulanan atau 3 Bulanan) untuk menampilkan daftar item checklist.</p>
        </section>
      ) : (
        <>
          {/* Progress */}
          <section className="rounded-2xl border border-border bg-white p-3.5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-muted-foreground">Status Evaluasi Item</span>
              <span className="text-foreground">{evaluatedCount} / {totalItemsCount} Dievaluasi</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-brand transition-all duration-300" style={{ width: `${totalItemsCount > 0 ? (evaluatedCount / totalItemsCount) * 100 : 0}%` }} />
            </div>
            {damagedCount > 0 && (
              <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-red-600">
                <AlertCircle className="size-3.5" />
                <span>{damagedCount} item dilaporkan bermasalah (wajib bukti foto &amp; tindak lanjut)</span>
              </div>
            )}
          </section>

          {activeCategories.map((cat) => {
            const isCollapsed = collapsedCategories[cat.id]
            const catItemsEvaluated = cat.items.filter((item) => itemStates[item.id]?.condition).length
            const catItemsDamaged = cat.items.filter((item) => itemStates[item.id]?.condition === "RUSAK").length
            const catIconBg = "bg-brand-soft text-brand-strong"
            return (
              <section key={cat.id} className="rounded-2xl border border-border bg-white shadow-[0_4px_16px_rgba(17,17,17,0.04)] overflow-hidden">
                <Button variant="ghost" type="button" onClick={() => toggleCategory(cat.id)} className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit flex w-full items-center justify-between border-b border-border p-4 text-left hover:bg-background transition-colors sm:p-5">
                  <div className="flex items-center gap-3">
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", catIconBg)}>
                      {cat.frequencyTone === "sky" ? <Wrench className="size-4" /> : <Zap className="size-4" />}
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-foreground sm:text-base">{cat.title}</h3>
                      <p className="text-xs text-muted-foreground">{cat.subtitle}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">{catItemsEvaluated}/{cat.items.length}</span>
                    {catItemsDamaged > 0 && <span className="grid size-5 place-items-center rounded-full bg-red-100 text-[10px] font-bold text-red-600">{catItemsDamaged}</span>}
                    {isCollapsed ? <ChevronDown className="size-5 text-muted-foreground" /> : <ChevronUp className="size-5 text-muted-foreground" />}
                  </div>
                </Button>

                {!isCollapsed && (
                  <div className="flex flex-col gap-3 p-3 sm:p-4 bg-background/60">
                    {cat.items.map((item) => {
                      const state = itemStates[item.id]
                      const isDamaged = state?.condition === "RUSAK"
                      const isGood = state?.condition === "BAIK"
                      return (
                        <div key={item.id} className="rounded-xl border border-border bg-white p-3.5 transition-all shadow-[0_2px_8px_rgba(17,17,17,0.02)]">
                          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-foreground">{item.code}</span>
                                <span className="text-xs font-semibold text-foreground">{item.label}</span>
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">Tindakan: {item.action}</span>
                                {item.hint && <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700">{item.hint}</span>}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Button variant="ghost" type="button" onClick={() => updateItem(item.id, { condition: "BAIK", photos: [], notes: "", handler: undefined, repairForm: undefined })} className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn("flex-1 rounded-xl border px-3 py-2 text-xs font-bold transition-all sm:flex-none", isGood ? "border-emerald-500 bg-emerald-50 text-emerald-700 shadow-xs" : "border-border bg-muted text-muted-foreground hover:border-border hover:text-foreground")].filter(Boolean).join(" ")}>Baik (V)</Button>
                              <Button variant="ghost" type="button" onClick={() => updateItem(item.id, { condition: "RUSAK", handler: state?.handler || "BES", repairForm: state?.repairForm || "SAT/FRM/TS/065_REV:00_161020" })} className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn("flex-1 rounded-xl border px-3 py-2 text-xs font-bold transition-all sm:flex-none", isDamaged ? "border-red-500 bg-red-50 text-red-700 shadow-xs" : "border-border bg-muted text-muted-foreground hover:border-border hover:text-foreground")].filter(Boolean).join(" ")}>Rusak (X)</Button>
                            </div>
                          </div>

                          {item.hasVoltageInput && (
                            <div className="mt-2.5 rounded-lg border border-border bg-background p-2.5">
                              <Label className="inline-block leading-normal gap-0 select-text mb-1 block text-[11px] font-bold text-foreground">Hasil Ukur Tegangan</Label>
                              <div className="flex items-center gap-2">
                                <Input placeholder={item.id.startsWith("2") ? "mis. 850" : "mis. 220"} value={state?.voltageValue || ""} onChange={(e) => updateItem(item.id, { voltageValue: e.target.value })} className="h-9 max-w-[140px] border-border bg-white text-xs font-bold shadow-xs outline-none focus-visible:border-brand/50 focus-visible:ring-3 focus-visible:ring-brand/20" />
                                <span className="text-xs font-semibold text-muted-foreground">{item.id.startsWith("2") ? "V DC" : "V AC"}</span>
                              </div>
                            </div>
                          )}

                          {isDamaged && (
                            <div className="mt-4 border-t border-border pt-4 flex flex-col gap-4">
                              <div>
                                <p className="mb-2 text-[11px] font-bold text-muted-foreground tracking-wider uppercase">AKAN DIHANDLE <span className="text-red-500">*</span></p>
                                <div className="flex rounded-xl bg-muted p-1">
                                  <Button variant="ghost" type="button" onClick={() => updateItem(item.id, { handler: "BES" })} className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn("flex-1 rounded-lg py-2.5 text-[13px] font-semibold transition-all", state?.handler === "BES" ? "bg-brand text-foreground shadow" : "text-muted-foreground hover:text-foreground")].filter(Boolean).join(" ")}>BES</Button>
                                  <Button variant="ghost" type="button" onClick={() => updateItem(item.id, { handler: "EKSTERNAL" })} className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn("flex-1 rounded-lg py-2.5 text-[13px] font-semibold transition-all", state?.handler === "EKSTERNAL" ? "bg-brand text-foreground shadow" : "text-muted-foreground hover:text-foreground")].filter(Boolean).join(" ")}>Eksternal</Button>
                                </div>
                              </div>
                              <div className="border-t border-border pt-4">
                                <p className="mb-2 text-xs font-bold text-muted-foreground">Foto bukti <span className="text-red-500">*</span></p>
                                {(!state?.photos || state.photos.length === 0) && <CameraCaptureButton disabled={state?.uploading} uploading={state?.uploading} watermarkLines={buildChecklistPhotoWatermarkLines({ areaName: `${areaName} (PLTS - ${item.code})`, userLabel: watermarkUserLabel, userRole: watermarkUserRole })} onCapture={(file) => void uploadPhoto(item.id, file)} />}
                                {state?.photos && state.photos.length > 0 && (
                                  <div className="flex flex-wrap gap-2">
                                    {state.photos.map((photo, pIdx) => (
                                      <div key={photo.fileId} className="relative">
                                        <div className="block overflow-hidden rounded-xl border border-border bg-ink">
                                          <Image src={photo.url} alt={`Foto ${item.label}`} width={80} height={80} className="size-20 object-cover" />
                                        </div>
                                        <Button variant="ghost" type="button" onClick={() => handleRemovePhoto(item.id, pIdx)} className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-red-600 text-white shadow" title="Hapus foto"><Trash2 className="size-3" /></Button>
                                      </div>
                                    ))}
                                    <CameraCaptureButton disabled={state?.uploading} uploading={state?.uploading} watermarkLines={buildChecklistPhotoWatermarkLines({ areaName: `${areaName} (PLTS - ${item.code})`, userLabel: watermarkUserLabel, userRole: watermarkUserRole })} onCapture={(file) => void uploadPhoto(item.id, file)} />
                                  </div>
                                )}
                              </div>
                              <div className="border-t border-border pt-4">
                                <p className="mb-2 text-[11px] font-bold text-muted-foreground tracking-wider uppercase">TINDAK LANJUT <span className="text-red-500">*</span></p>
                                <Select value={state?.repairForm || "SAT/FRM/TS/065_REV:00_161020"} onValueChange={(val) => updateItem(item.id, { repairForm: val || undefined, notes: val === "SAT/FRM/TS/065_REV:00_161020" ? "Form Penggantian Spare Part (065)" : val === "SAT/FRM/TSM/014_REV:000_060423" ? "Form Estimasi Biaya ME (014)" : "Repair Tanpa Biaya" })}>
                                  <SelectTrigger className="w-full !h-11 h-11 rounded-xl border border-border bg-white px-3 text-[13px] text-foreground shadow-[0_2px_8px_rgba(17,17,17,0.02)] outline-none focus:border-brand/50 focus:ring-3 focus:ring-brand/20 focus-visible:border-brand/50 focus-visible:ring-3 focus-visible:ring-brand/20 focus-visible:ring-offset-0 transition-all">
                                    <span className={cn("flex-1 text-left truncate", !state?.repairForm && "text-muted-foreground")}>
                                      {state?.repairForm ? FOLLOW_UP_OPTIONS.find((o) => o.id === state.repairForm)?.label || state.repairForm : "Pilih form tindak lanjut"}
                                    </span>
                                  </SelectTrigger>
                                  <SelectContent alignItemWithTrigger={false} className="rounded-xl border-border bg-white shadow-lg">
                                    {FOLLOW_UP_OPTIONS.map((opt) => (
                                      <SelectItem key={opt.id} value={opt.id} className="text-foreground hover:bg-amber-50 focus:bg-amber-50 focus:text-amber-700 data-[state=checked]:bg-amber-50 data-[state=checked]:text-amber-700 font-medium py-2.5 cursor-pointer text-xs">{opt.label}</SelectItem>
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

      {/* Catatan */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-[0_4px_16px_rgba(17,17,17,0.04)] sm:p-5">
        <Label className="inline-block leading-normal gap-0 select-text mb-2 block text-xs font-bold text-foreground">Catatan &amp; Keterangan Pelaksanaan</Label>
        <Textarea rows={3} placeholder="Tuliskan catatan teknis atau rangkuman hasil inspeksi sistem PLTS..." value={generalNotes} onChange={(e) => setGeneralNotes(e.target.value)} className="field-sizing-fixed min-h-0 w-full rounded-xl border border-border bg-white p-3 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground shadow-[0_2px_8px_rgba(17,17,17,0.02)] outline-none focus:border-brand/50 focus:ring-3 focus:ring-brand/20 transition-all" />
      </section>

      {/* Verifikasi */}
      <section className="rounded-2xl border border-border bg-background p-4 text-xs text-muted-foreground sm:p-5">
        <div className="flex items-center gap-2 font-bold text-foreground"><Info className="size-4 text-brand-strong" /><span>Verifikasi &amp; Pelaksana Inspeksi</span></div>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-white p-2.5">
            <span className="block text-[10px] font-semibold text-muted-foreground">Dibuat oleh</span>
            <span className="font-bold text-foreground">{watermarkUserLabel}</span>
            <span className="block text-[10px] text-muted-foreground">Branch Engineering Support</span>
          </div>
          <div className="rounded-xl border border-border bg-white p-2.5">
            <span className="block text-[10px] font-semibold text-muted-foreground">Diperiksa oleh</span>
            <span className="font-bold text-muted-foreground">Branch Engineering Coord.</span>
          </div>
          <div className="rounded-xl border border-border bg-white p-2.5">
            <span className="block text-[10px] font-semibold text-muted-foreground">Diketahui oleh</span>
            <span className="font-bold text-muted-foreground">Branch B&amp;M MGR</span>
          </div>
        </div>
      </section>

      {errors.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          <div className="mb-1 flex items-center gap-1.5 font-bold"><AlertCircle className="size-4 text-red-600" /><span>Terdapat kendala sebelum submit:</span></div>
          <ul className="list-inside list-disc space-y-0.5">{errors.map((err, i) => <li key={i}>{err}</li>)}</ul>
        </div>
      )}

      <div className="pt-2">
        <Button type="button" onClick={handleSubmit} disabled={isPending} className="h-12 w-full rounded-2xl bg-brand text-sm font-bold text-foreground shadow-lg shadow-brand/25 transition-all hover:bg-brand-strong disabled:opacity-50">
          {isPending ? (
            <div className="flex items-center gap-2"><Loader2 className="size-4 animate-spin" /><span>Menyimpan Laporan PLTS...</span></div>
          ) : (
            <div className="flex items-center gap-2"><Send className="size-4" /><span>Simpan &amp; Kirim Checklist PLTS</span></div>
          )}
        </Button>
      </div>
    </div>
  )
}
