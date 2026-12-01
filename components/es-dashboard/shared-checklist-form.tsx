"use client"

import { toEditableChecklistItem } from "@/lib/checklists/edit-state"
import * as React from "react"
import Image from "next/image"
import { ReportPhotoPreview } from "@/components/reports/report-photo-preview"
import {
  Check,
  ChevronDown,
  ClipboardCheck,
  Info,
  Loader2,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react"
import { useRouter } from "next/navigation"

import { CameraCaptureButton } from "@/components/es-dashboard/camera-capture-button"
import { Button } from "@/components/ui/button"
import { SpartaChoiceGroup } from "@/components/shared/sparta-choice-group"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { getChecklistConfig } from "@/lib/checklists/registry"
import type {
  ChecklistCondition,
  ChecklistPayload,
  ChecklistPayloadItem,
  ChecklistPhoto,
} from "@/lib/checklists/payload"
import {
  getPayloadPhotosForCondition,
  nextChecklistPhotoState,
} from "@/lib/checklists/photo-state"
import { validateChecklistPayload } from "@/lib/checklists/payload"
import { buildChecklistPhotoWatermarkLines } from "@/lib/checklists/photo-watermark"
import { cn } from "@/lib/utils"
import { CHECKLIST_SUBMIT_MESSAGES, startActionToast } from "@/lib/ui/action-toast"
import { readPhotoUploadResponse } from "@/lib/photos/photo-upload-client"

export type ChecklistItemConfig = {
  id: string
  label: string
  icon: React.ElementType
}

export type ChecklistConfig = {
  formCode: string
  formName: string
  items: ChecklistItemConfig[]
  conditionOptions: ChecklistCondition[]
  conditionLabels: Record<ChecklistCondition, string>
  conditionRequiresPhoto: (condition?: ChecklistCondition) => boolean
  allowPartial?: boolean
  /** V14.6J: items the template does not schedule this period (filled only when there is a finding). */
  isItemOptional?: (itemId: string, periodKey?: string) => boolean
  optionalItemHint?: string
}

export type SharedChecklistFormProps = {
  reportCode: string
  areaCode: string
  areaName: string
  roomName?: string
  periodKey: string
  watermarkUserLabel: string
  watermarkUserRole: string
  formCode: string
  initialPayload?: ChecklistPayload
  submitAction(input: {
    reportCode: string
    payload: ChecklistPayload
  }): Promise<
    | { ok: true; isSafe?: boolean }
    | { ok: false; errors: string[] }
  >
}

type ItemState = {
  condition?: ChecklistCondition
  photos: ChecklistPhoto[]
  notes: string
  handler?: "BES" | "EKSTERNAL"
  repairForm?: string
  unitNo?: string
  uploading: boolean
}

type UploadNotice = {
  tone: "loading" | "success" | "error"
  message: string
}

const FOLLOW_UP_LABELS: Record<string, string> = {
  "SAT/FRM/TSM/014_REV:000_060423": "Form Estimasi Biaya Sipil & ME (014)",
  REPAIR_TANPA_BIAYA: "Repair Tanpa Biaya",
}

type PreviewPhoto = {
  itemLabel: string
  url: string
}

export function SharedChecklistForm({
  reportCode,
  areaCode,
  areaName,
  roomName,
  periodKey,
  watermarkUserLabel,
  watermarkUserRole,
  formCode,
  initialPayload,
  submitAction,
}: SharedChecklistFormProps) {
  const router = useRouter()
  const config = React.useMemo(() => getChecklistConfig(formCode), [formCode])
  const isOptionalItem = (itemId: string) => Boolean(config?.isItemOptional?.(itemId, periodKey))
  
  const savedItems = new Map<string, ItemState[]>()
  for (const item of initialPayload?.items ?? []) {
    const group = savedItems.get(item.id) ?? []
    group.push(toEditableChecklistItem(item))
    savedItems.set(item.id, group)
  }

  const [quantities, setQuantities] = React.useState<Record<string, number>>(() => {
    if (!config) return {}
    return Object.fromEntries(config.items.map((item) => [item.id, savedItems.get(item.id)?.length ?? 1]))
  })
  
  const [items, setItems] = React.useState<Record<string, ItemState[]>>(() => {
    if (!config) return {}
    return Object.fromEntries(
      config.items.map((item) => [
        item.id,
        savedItems.get(item.id) ?? [
          {
            photos: [],
            notes: "",
            unitNo: "",
            uploading: false,
            condition: config.allowPartial || isOptionalItem(item.id) ? undefined : "BAIK",
          },
        ],
      ])
    )
  })
  const [errors, setErrors] = React.useState<string[]>([])
  const [uploadNotice, setUploadNotice] = React.useState<UploadNotice>()
  const [previewPhoto, setPreviewPhoto] = React.useState<PreviewPhoto>()
  const [searchQuery, setSearchQuery] = React.useState("")
  const [isCategoryOpen, setIsCategoryOpen] = React.useState(true)
  const [isPending, startTransition] = React.useTransition()

  React.useEffect(() => {
    if (!uploadNotice || uploadNotice.tone === "loading") return

    const timeoutId = window.setTimeout(() => setUploadNotice(undefined), 3200)
    return () => window.clearTimeout(timeoutId)
  }, [uploadNotice])

  if (!config) {
    return (
      <div className="flex flex-col items-center justify-center py-10">
        <p className="text-muted-foreground">Form config tidak ditemukan.</p>
      </div>
    )
  }

  const normalizedQuery = searchQuery.trim().toLowerCase()
  const visibleItems = normalizedQuery
    ? config.items.filter((item) =>
        item.label.toLowerCase().includes(normalizedQuery)
      )
    : config.items
  // Optional (unscheduled) items never count toward the required progress.
  const countedItems = config.allowPartial ? config.items : config.items.filter((item) => !isOptionalItem(item.id))
  const evaluatedCount = countedItems.filter((item) => {
    const list = items[item.id] || []
    return config.allowPartial
      ? list.some((state) => Boolean(state.condition))
      : list.length > 0 && list.every((state) => Boolean(state.condition))
  }).length
  const totalCount = countedItems.length
  const progressPercentage = Math.round((evaluatedCount / totalCount) * 100)
  
  const validationIssues = (() => {
    const issues: string[] = []
    if (config.allowPartial ? evaluatedCount === 0 : evaluatedCount < totalCount) {
      issues.push(
        config.allowPartial
          ? "Pilih minimal 1 item yang bermasalah."
          : "Lengkapi pilihan kondisi untuk semua item."
      )
    }
    for (const item of config.items) {
      const list = items[item.id] || []
      list.forEach((s, idx) => {
        const unitLabel =
          list.length > 1 ? `${item.label} (Unit ${idx + 1})` : item.label
        if (config.conditionRequiresPhoto(s.condition) && s.photos.length === 0) {
          issues.push(`Foto bukti wajib diupload untuk ${unitLabel}.`)
        }
        const requiresAction = [
          "RUSAK",
          "REPAIR",
          "URGENT",
          "ADJUST_OR_ADD",
          "CLEAN",
        ].includes(s.condition || "")
        if (requiresAction) {
          if (!s.handler) issues.push(`Pilih handler untuk ${unitLabel}.`)
          if (!s.notes.trim()) issues.push(`Isi keterangan untuk ${unitLabel}.`)
          if (!s.repairForm)
            issues.push(`Pilih form tindak lanjut untuk ${unitLabel}.`)
        }
      })
    }
    return issues
  })()

  const isUploading = Object.values(items).some((list) =>
    list.some((state) => state.uploading)
  )

  const canSubmit =
    validationIssues.length === 0 &&
    !isUploading &&
    !isPending

  function updateItemQty(itemId: string, qty: number) {
    if (qty < 1) return
    setQuantities((curr) => ({ ...curr, [itemId]: qty }))
    setItems((curr) => {
      const list = curr[itemId] || []
      if (list.length > qty) {
        return { ...curr, [itemId]: list.slice(0, qty) }
      }
      if (list.length < qty) {
        const added: ItemState[] = Array.from(
          { length: qty - list.length },
          () => ({
            photos: [],
            notes: "",
            unitNo: "",
            uploading: false,
            condition: config?.allowPartial || isOptionalItem(itemId) ? undefined : "BAIK",
          })
        )
        return { ...curr, [itemId]: [...list, ...added] }
      }
      return curr
    })
  }

  function updateItem(itemId: string, index: number, next: Partial<ItemState>) {
    setItems(curr => {
      const list = [...curr[itemId]]
      list[index] = { ...list[index], ...next }
      return { ...curr, [itemId]: list }
    })
  }

  async function uploadPhoto(itemId: string, index: number, file: File) {
    updateItem(itemId, index, { uploading: true })
    setUploadNotice({ tone: "loading", message: "Foto sedang diupload." })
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
          sequence: (items[itemId]?.[index]?.photos.length || 0) + 1,
        })
      )
      const response = await fetch("/api/photos/upload", {
        method: "POST",
        body: formData,
      })
      const payload = await readPhotoUploadResponse(response)

      setItems(curr => {
        const list = [...curr[itemId]]
        list[index] = { ...list[index], uploading: false, photos: [...list[index].photos, payload] }
        return { ...curr, [itemId]: list }
      })
      setUploadNotice({ tone: "success", message: "Upload foto tersimpan." })
    } catch (error) {
      updateItem(itemId, index, { uploading: false })
      setUploadNotice({ tone: "error", message: error instanceof Error ? error.message : "Upload foto gagal." })
      setErrors([error instanceof Error ? error.message : "Upload foto gagal."])
    }
  }

  function deletePhoto(itemId: string, index: number, fileId: string) {
    setItems(curr => {
      const list = [...curr[itemId]]
      list[index] = { ...list[index], photos: list[index].photos.filter(p => p.fileId !== fileId) }
      return { ...curr, [itemId]: list }
    })
  }

  function buildPayload(): ChecklistPayload {
    return {
      formCode,
      formName: config!.formName,
      areaCode,
      period: "MONTHLY",
      periodKey,
      items: config!.items.flatMap((item) => {
        const list = items[item.id] || []
        const evaluatedList = config!.allowPartial || isOptionalItem(item.id)
          ? list.filter((state) => Boolean(state.condition))
          : list

        return evaluatedList.map((state) => ({
          id: item.id,
          label: item.label,
          condition: state.condition ?? "BAIK",
          photos: getPayloadPhotosForCondition(
            state.condition ?? "BAIK",
            state.photos
          ),
          notes: state.notes,
          handler: state.handler,
          unitNo: state.unitNo?.trim() || undefined,
          repairForm: state.repairForm || undefined,
          repairFormName:
            state.repairForm === "SAT/FRM/TSM/014_REV:000_060423"
              ? "Form Estimasi Biaya Sipil & ME (014)"
              : state.repairForm === "SAT/FRM/TS/065_REV:00_161020"
              ? "Form Perbaikan / Penggantian Spare Part Equipment (065)"
              : state.repairForm === "REPAIR_TANPA_BIAYA"
              ? "Repair Tanpa Biaya"
              : undefined,
        }))
      }),
    }
  }

  function handleSubmit() {
    setErrors([])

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
        notice.success(CHECKLIST_SUBMIT_MESSAGES.success)
        window.location.assign(`/dashboard/reports/${reportCode}/follow-up`)
      } catch (error) {
        notice.error(CHECKLIST_SUBMIT_MESSAGES.error)
        setErrors([error instanceof Error ? error.message : "Terjadi kesalahan. Coba lagi."])
      }
    })
  }

  return (
    <div className="flex flex-col gap-4 pb-3">
      {uploadNotice ? (
        <div
          className={cn(
            "fixed left-1/2 top-[max(1rem,env(safe-area-inset-top))] z-40 flex w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 items-center gap-2 rounded-2xl border bg-white px-4 py-3 text-sm font-semibold shadow-[0_12px_30px_rgba(17,17,17,0.16)]",
            uploadNotice.tone === "loading" && "border-border text-foreground",
            uploadNotice.tone === "success" &&
              "border-emerald-200 bg-emerald-50 text-emerald-800",
            uploadNotice.tone === "error" &&
              "border-brand/40 bg-brand-soft text-accent-foreground"
          )}
          role="status"
          aria-live="polite"
        >
          {uploadNotice.tone === "loading" ? (
            <Loader2 className="animate-spin" data-icon="inline-start" />
          ) : uploadNotice.tone === "success" ? (
            <Check data-icon="inline-start" />
          ) : (
            <X data-icon="inline-start" />
          )}
          {uploadNotice.message}
        </div>
      ) : null}

      <section className="rounded-2xl border border-border bg-white p-4 shadow-[0_6px_18px_rgba(17,17,17,0.06)]">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-strong">
              <ClipboardCheck aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-semibold text-foreground">
                Checklist Item
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {roomName ? `${areaName} - ${roomName}` : areaName} Monthly - {evaluatedCount} dari {totalCount} item
                dievaluasi
              </p>
            </div>
          </div>
          <div className="grid size-16 shrink-0 place-items-center rounded-full bg-muted text-sm font-bold text-foreground">
            {progressPercentage}%
          </div>
        </div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-brand transition-all"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
      </section>

      <section className="flex items-start gap-3 rounded-2xl border border-border bg-white p-4 shadow-[0_6px_18px_rgba(17,17,17,0.05)]">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-strong">
          <Info aria-hidden="true" />
        </span>
        <div>
          <h3 className="font-semibold text-foreground">
            {config.allowPartial ? "Mode Temuan / Perbaikan" : "Mode Checklist Wajib"}
          </h3>
          <p className="mt-1 text-sm leading-5 text-muted-foreground">
            {config.allowPartial
              ? "Pilih minimal 1 item yang rusak. Kondisi rusak wajib menyertakan foto bukti."
              : "Pilih kondisi setiap item. Khusus item yang rusak wajib menyertakan foto sebagai bukti."}
          </p>
        </div>
      </section>

      {errors.length > 0 ? (
        <div className="rounded-xl border border-brand/40 bg-brand-soft p-3 text-sm text-accent-foreground">
          {errors.map((error) => (
            <p key={error}>{error}</p>
          ))}
        </div>
      ) : null}

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder="Cari kategori atau item checklist"
          className="h-14 rounded-2xl border-border bg-white pl-12 text-sm text-foreground shadow-[0_4px_14px_rgba(17,17,17,0.04)] placeholder:text-muted-foreground"
        />
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-white shadow-[0_6px_18px_rgba(17,17,17,0.05)]">
        <Button variant="ghost"
          type="button"
          onClick={() => setIsCategoryOpen((current) => !current)}
          className="h-auto whitespace-normal flex w-full items-center justify-between gap-3 p-4 text-left outline-none transition-colors hover:bg-background focus-visible:ring-3 focus-visible:ring-brand/35"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-sm font-bold text-brand-strong">
              A
            </span>
            <div className="min-w-0">
              <h3 className="font-semibold text-foreground">
                {config.formName}
              </h3>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {evaluatedCount} dari {totalCount} item dievaluasi
              </p>
            </div>
          </div>
          <ChevronDown
            className={cn(
              "shrink-0 text-muted-foreground transition-transform",
              isCategoryOpen && "rotate-180"
            )}
            aria-hidden="true"
          />
        </Button>

        {isCategoryOpen ? (
          <div className="flex flex-col gap-3 border-t border-border bg-background p-3">
            {visibleItems.length > 0 ? (
              visibleItems.map((item) => {
                const list = items[item.id] || []
                const totalQty = quantities[item.id] || 1

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-border bg-white p-5 shadow-[0_4px_14px_rgba(17,17,17,0.04)]"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
                          <item.icon className="size-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <h4 className="text-base font-semibold text-foreground">
                            {item.label}
                          </h4>
                          {isOptionalItem(item.id) ? (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {config.optionalItemHint ?? "Opsional bulan ini"}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex items-center gap-6">
                        {/* TOTAL QTY STEPPER */}
                        <div className="flex flex-col items-center gap-1.5">
                          <span className="text-[10px] font-bold text-muted-foreground tracking-wider uppercase">TOTAL QTY</span>
                          <div className="flex items-center rounded-lg border border-border bg-background">
                            <Button variant="ghost" size="icon" aria-label="Kurangi jumlah equipment"
                              type="button"
                              onClick={() => updateItemQty(item.id, totalQty - 1)}
                              disabled={totalQty <= 1}
                              className="grid size-8 place-items-center text-muted-foreground hover:bg-muted disabled:opacity-30 rounded-l-lg transition-colors"
                            >
                              -
                            </Button>
                            <span className="w-8 text-center text-sm font-semibold">{totalQty}</span>
                            <Button variant="ghost" size="icon" aria-label="Tambah jumlah equipment"
                              type="button"
                              onClick={() => updateItemQty(item.id, totalQty + 1)}
                              className="grid size-8 place-items-center text-muted-foreground hover:bg-muted rounded-r-lg transition-colors"
                            >
                              +
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="mt-5 flex flex-col gap-6">
                      {list.map((state, index) => {
                        const photoRequired = config.conditionRequiresPhoto(state.condition)
                        return (
                          <div key={index} className={cn(index > 0 && "border-t border-dashed border-border pt-6 relative")}>
                            {totalQty > 1 ? (
                              <p className="mb-3 text-sm font-bold text-muted-foreground">
                                Unit #{index + 1}
                              </p>
                            ) : null}
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <p className="mb-2 text-[11px] font-bold text-muted-foreground tracking-wider">
                                  Nomor Unit
                                </p>
                                <Input aria-label="Identitas unit equipment"
                                  type="text"
                                  value={state.unitNo || ""}
                                  onChange={(e) => updateItem(item.id, index, { unitNo: e.target.value })}
                                  placeholder={`Contoh: Unit ${index + 1}`}
                                  className="w-full !h-11 h-11 rounded-xl border border-border bg-white px-3 text-[13px] text-foreground shadow-[0_2px_8px_rgba(17,17,17,0.02)] outline-none placeholder:text-muted-foreground focus:border-brand/50 focus:ring-3 focus:ring-brand/20 transition-all"
                                />
                              </div>
                                <div>
                                  <div className="mb-2 flex items-center justify-between gap-2">
                                    <p className="text-[11px] font-bold text-muted-foreground tracking-wider uppercase">
                                      KONDISI {isOptionalItem(item.id) ? null : <span className="text-red-500">*</span>}
                                    </p>
                                    {isOptionalItem(item.id) && state.condition ? (
                                      <Button
                                        variant="link"
                                        size="sm"
                                        type="button"
                                        onClick={() => updateItem(item.id, index, { condition: undefined, photos: [], notes: "", handler: undefined, repairForm: undefined })}
                                        className="h-auto p-0 text-[11px] text-muted-foreground"
                                      >
                                        Kosongkan
                                      </Button>
                                    ) : null}
                                  </div>
                                  <Select
                                    value={state.condition || ""}
                                    onValueChange={(val) => {
                                      const condition = val as ChecklistCondition
                                      const isBesOnly = ["ADJUST_OR_ADD", "CLEAN", "REPAIR"].includes(condition)
                                      const isAction = ["RUSAK", "REPAIR", "URGENT", "ADJUST_OR_ADD", "CLEAN"].includes(condition)
                                      updateItem(item.id, index, {
                                        ...nextChecklistPhotoState(state, condition),
                                        handler: isBesOnly ? "BES" : (state.handler || "BES"),
                                        repairForm: isAction ? "SAT/FRM/TSM/014_REV:000_060423" : undefined,
                                        ...(!isAction
                                          ? { handler: undefined, notes: "", repairForm: undefined }
                                          : {}),
                                      })
                                    }}
                                  >
                                    <SelectTrigger className="w-full !h-11 h-11 rounded-xl border border-border bg-white px-3 text-[13px] text-foreground shadow-[0_2px_8px_rgba(17,17,17,0.02)] outline-none focus:border-brand/50 focus:ring-3 focus:ring-brand/20 focus-visible:border-brand/50 focus-visible:ring-3 focus-visible:ring-brand/20 focus-visible:ring-offset-0 transition-all">
                                      <span className={cn("flex-1 text-left truncate", !state.condition && "text-muted-foreground")}>
                                        {state.condition ? config.conditionLabels[state.condition] || state.condition : "Pilih kondisi"}
                                      </span>
                                    </SelectTrigger>
                                    <SelectContent alignItemWithTrigger={false} className="rounded-xl border-border bg-white shadow-lg">
                                      {config.conditionOptions.map((condition) => (
                                        <SelectItem
                                          key={condition}
                                          value={condition}
                                          className="text-foreground hover:bg-brand-soft focus:bg-brand-soft focus:text-brand-strong data-[state=checked]:bg-brand-soft data-[state=checked]:text-brand-strong font-medium py-2.5 cursor-pointer"
                                        >
                                          {config.conditionLabels[condition] ?? condition}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>
                              </div>

                              {["RUSAK", "REPAIR", "URGENT", "ADJUST_OR_ADD", "CLEAN"].includes(state.condition || "") ? (
                                <div className="mt-5 border-t border-border pt-4 flex flex-col gap-4">
                                  <div>
                                    <p className="mb-2 text-[11px] font-bold text-muted-foreground tracking-wider uppercase">
                                      AKAN DIHANDLE <span className="text-red-500">*</span>
                                    </p>
                                    {["ADJUST_OR_ADD", "CLEAN", "REPAIR"].includes(state.condition || "") ? (
                                      <div className="flex rounded-xl bg-muted p-1">
                                        <Button variant="ghost"
                                          type="button"
                                          className="flex-1 rounded-lg py-2.5 text-[13px] font-semibold transition-all bg-brand text-foreground shadow cursor-default"
                                        >
                                          BES
                                        </Button>
                                      </div>
                                    ) : (
                                      <SpartaChoiceGroup
                                        value={state.handler}
                                        ariaLabel={"Penanganan " + item.label + " unit " + (index + 1)}
                                        className="w-full"
                                        options={[
                                          {
      value: "BES",
      label: "BES",
      tone: "primary",
      onSelect: () => updateItem(item.id, index, { handler: "BES" }),
    },
                                          {
      value: "EKSTERNAL",
      label: "Eksternal",
      tone: "primary",
      onSelect: () => updateItem(item.id, index, { handler: "EKSTERNAL" }),
    },
                                        ]}
                                      />
                                    )}
                                  </div>
                                </div>
                              ) : null}

                              {photoRequired ? (
                                <div className="mt-4 border-t border-border pt-4">
                                  <p className="mb-2 text-xs font-bold text-muted-foreground">
                                    Foto bukti <span className="text-red-500">*</span>
                                  </p>
                                  
                                  {state.photos.length === 0 ? (
                                    <CameraCaptureButton
                                      disabled={state.uploading}
                                      uploading={state.uploading}
                                      watermarkLines={buildChecklistPhotoWatermarkLines({
                                        areaName,
                                        roomName,
                                        userLabel: watermarkUserLabel,
                                        userRole: watermarkUserRole,
                                      })}
                                      onCapture={(file) => void uploadPhoto(item.id, index, file)}
                                    />
                                  ) : null}

                                  {state.photos.length > 0 ? (
                                    <div className="mt-3 flex flex-col gap-2">
                                      {state.photos.map((photo) => (
                                        <div key={photo.fileId} className="relative">
                                          <Button variant="ghost"
                                            type="button"
                                            onClick={() =>
                                              setPreviewPhoto({
                                                itemLabel: item.label,
                                                url: photo.url,
                                              })
                                            }
                                            className="group block h-auto w-full whitespace-normal overflow-hidden p-0 rounded-xl border border-border bg-ink text-left shadow-[0_4px_14px_rgba(17,17,17,0.08)] outline-none focus-visible:ring-3 focus-visible:ring-brand/40"
                                          >
                                            <Image
                                              src={photo.url}
                                              alt={`Foto bukti ${item.label}`}
                                              width={640}
                                              height={360}
                                              className="aspect-video w-full object-cover transition-transform group-hover:scale-[1.01]"
                                            />
                                          </Button>
                                          <Button variant="destructive" size="icon"
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              deletePhoto(item.id, index, photo.fileId);
                                            }}
                                            className="absolute right-2 top-2 z-10 grid size-8 place-items-center rounded-full bg-red-500/90 text-white backdrop-blur-sm transition-transform hover:scale-110 active:scale-95 shadow-md"
                                            aria-label="Hapus foto"
                                          >
                                            <Trash2 className="size-4" />
                                          </Button>
                                        </div>
                                      ))}
                                    </div>
                                  ) : null}
                                </div>
                              ) : null}

                              {["RUSAK", "REPAIR", "URGENT", "ADJUST_OR_ADD", "CLEAN"].includes(state.condition || "") ? (
                                <div className="mt-4 border-t border-border pt-4">
                                  <p className="mb-2 text-[11px] font-bold text-muted-foreground tracking-wider">
                                    KETERANGAN <span className="text-red-500">*</span>
                                  </p>
                                  <Textarea aria-label="Keterangan temuan"
                                    value={state.notes}
                                    onChange={(e) => updateItem(item.id, index, { notes: e.target.value })}
                                    placeholder="Tambahkan keterangan..."
                                    className="w-full min-h-[80px] rounded-xl border border-border bg-white p-3 text-[13px] text-foreground shadow-[0_2px_8px_rgba(17,17,17,0.02)] outline-none placeholder:text-muted-foreground focus-visible:border-brand/50 focus-visible:ring-3 focus-visible:ring-brand/20 resize-y"
                                  />
                                  <div className="mt-3">
                                    <p className="mb-2 text-[11px] font-bold text-muted-foreground tracking-wider">
                                      FORM TINDAK LANJUT <span className="text-red-500">*</span>
                                    </p>
                                    <Select
                                      value={state.repairForm || ""}
                                      onValueChange={(val) => updateItem(item.id, index, { repairForm: val || undefined })}
                                    >
                                      <SelectTrigger className="w-full !h-11 h-11 rounded-xl border border-border bg-white px-3 text-[13px] text-foreground shadow-[0_2px_8px_rgba(17,17,17,0.02)] outline-none focus:border-brand/50 focus:ring-3 focus:ring-brand/20 focus-visible:border-brand/50 focus-visible:ring-3 focus-visible:ring-brand/20 focus-visible:ring-offset-0 transition-all">
                                        <span className={cn("flex-1 text-left truncate", !state.repairForm && "text-muted-foreground")}>
                                          {state.repairForm ? FOLLOW_UP_LABELS[state.repairForm] || state.repairForm : "Pilih form tindak lanjut"}
                                        </span>
                                      </SelectTrigger>
                                      <SelectContent alignItemWithTrigger={false} className="rounded-xl border-border bg-white shadow-lg">
                                        <SelectItem
                                          value="SAT/FRM/TSM/014_REV:000_060423"
                                          className="text-foreground hover:bg-brand-soft focus:bg-brand-soft focus:text-brand-strong data-[state=checked]:bg-brand-soft data-[state=checked]:text-brand-strong font-medium py-2.5 cursor-pointer"
                                        >
                                          Form Estimasi Biaya Sipil & ME (014)
                                        </SelectItem>
                                        <SelectItem
                                          value="REPAIR_TANPA_BIAYA"
                                          className="text-foreground hover:bg-brand-soft focus:bg-brand-soft focus:text-brand-strong data-[state=checked]:bg-brand-soft data-[state=checked]:text-brand-strong font-medium py-2.5 cursor-pointer"
                                        >
                                          Repair Tanpa Biaya
                                        </SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          )
                        })}
                      </div>
                  </article>
                )
              })
            ) : (
              <p className="rounded-2xl border border-dashed border-border bg-white p-4 text-sm text-muted-foreground">
                Item checklist tidak ditemukan.
              </p>
            )}
          </div>
        ) : null}
      </section>

      <div className="sticky bottom-0 -mx-5 mt-1 bg-muted/95 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <Button
          type="button"
          disabled={!canSubmit}
          onClick={handleSubmit}
          className="h-12 w-full bg-ink text-white shadow-[0_8px_18px_rgba(17,17,17,0.18)] hover:bg-ink"
        >
          {isPending ? (
            <Loader2 data-icon="inline-start" />
          ) : (
            <Send data-icon="inline-start" />
          )}
          Simpan Checklist
        </Button>
        {!canSubmit ? (
          <p className="mt-2 text-center text-xs font-medium text-brand-strong">
            {validationIssues[0] ||
              (isUploading
                ? "Menunggu upload foto selesai..."
                : "Lengkapi semua data sebelum menyimpan.")}
          </p>
        ) : null}
      </div>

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
