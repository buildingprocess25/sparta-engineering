"use client"

import * as React from "react"
import Image from "next/image"
import { ReportPhotoPreview } from "@/components/reports/report-photo-preview"
import {
  Activity,
  AlertCircle,
  Check,
  Clock,
  Gauge,
  Info,
  Loader2,
  Send,
  Trash2,
  X,
  Zap,
} from "lucide-react"

import { CameraCaptureButton } from "@/components/es-dashboard/camera-capture-button"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SpartaTimePicker } from "@/components/ui/sparta-time-picker"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  ATS_TRANSFER_MAX_MINUTES,
  atsTransferExceedsSop,
  normalizeAtsTransferInput,
  type FrmTsm001Payload,
  type FrmTsm001RunningLog,
  type FrmTsm001AtsTest,
} from "@/lib/checklists/payload-001"
import { buildChecklistPhotoWatermarkLines } from "@/lib/checklists/photo-watermark"
import { cn } from "@/lib/utils"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { CHECKLIST_SUBMIT_MESSAGES, startActionToast } from "@/lib/ui/action-toast"
import { readPhotoUploadResponse } from "@/lib/photos/photo-upload-client"

export type FrmTsm001FormProps = {
  reportCode: string
  areaCode: string
  areaName: string
  periodKey: string
  watermarkUserLabel: string
  watermarkUserRole: string
  formCode?: FrmTsm001Payload["formCode"]
  initialPayload?: FrmTsm001Payload
  isRepairMode?: boolean
  submitAction(input: {
    reportCode: string
    payload: FrmTsm001Payload
  }): Promise<{ ok: true; isSafe?: boolean } | { ok: false; errors: string[] }>
}

const OPERATIONAL_TYPES = ["Pemanasan", "Pemadaman", "Test ATS"] as const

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

export function FrmTsm001Form({
  reportCode,
  areaCode,
  areaName,
  periodKey,
  watermarkUserLabel,
  watermarkUserRole,
  formCode = "FRM_TSM_001",
  initialPayload,
  submitAction,
}: FrmTsm001FormProps) {
  // Genset Metadata
  const [merk, setMerk] = React.useState(initialPayload?.merk ?? "")
  const [kva, setKva] = React.useState(initialPayload?.kva ?? "")

  // Running Log state
  const [runningLog, setRunningLog] = React.useState<FrmTsm001RunningLog>(() => initialPayload?.runningLog ?? ({
    operationalType: "Test ATS",
    timeStart: "",
    timeOff: "",
    hourMeterStart: "",
    hourMeterOff: "",
    chargerAlternatorVolt: "",
    frequencyHz: "50",
    oilPressureKpa: "",
    voltage3Phase: { rs: "", st: "", tr: "" },
    voltageSinglePhase: { rn: "", sn: "", tn: "" },
    loadAmpere: { r: "", s: "", t: "" },
    fuelConsumptionLiter: "",
  }))

  // ATS Test state
  const [atsTest, setAtsTest] = React.useState<FrmTsm001AtsTest>(() => initialPayload?.atsTest ? {
    ...initialPayload.atsTest,
    // V14.6J: legacy text ("15 Detik") is converted to numeric minutes for resubmission.
    transferDurationMinutes: normalizeAtsTransferInput(initialPayload.atsTest.transferDurationMinutes),
  } : ({
    testDate: new Date().toISOString().split("T")[0],
    systemAtsStatus: "OK",
    voltageBatteryCharge: "",
    voltageBatteryLoadStart: "",
    transferDurationMinutes: "",
    photos: [],
    handler: undefined,
    repairForm: undefined,
    notes: "",
  }))

  const [catatanKeterangan, setCatatanKeterangan] = React.useState(initialPayload?.catatanKeterangan ?? "")
  const [uploading, setUploading] = React.useState(false)
  const [errors, setErrors] = React.useState<string[]>([])
  const [uploadNotice, setUploadNotice] = React.useState<{
    tone: "loading" | "success" | "error"
    message: string
  }>()
  const [previewPhoto, setPreviewPhoto] = React.useState<{ url: string }>()
  const [isPending, startTransition] = React.useTransition()

  React.useEffect(() => {
    if (!uploadNotice || uploadNotice.tone === "loading") return
    const timer = window.setTimeout(() => setUploadNotice(undefined), 3200)
    return () => window.clearTimeout(timer)
  }, [uploadNotice])

  async function uploadPhoto(file: File) {
    setUploading(true)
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
          itemId: "system_ats_test",
          sequence: (atsTest.photos?.length || 0) + 1,
        })
      )

      const response = await fetch("/api/photos/upload", {
        method: "POST",
        body: formData,
      })
      const payload = await readPhotoUploadResponse(response)

      setAtsTest((prev) => ({
        ...prev,
        photos: [...(prev.photos || []), payload],
      }))
      setUploadNotice({ tone: "success", message: "Upload foto berhasil tersimpan." })
    } catch (err) {
      setUploadNotice({ tone: "error", message: err instanceof Error ? err.message : "Upload foto gagal." })
      setErrors([err instanceof Error ? err.message : "Upload foto gagal."])
    } finally {
      setUploading(false)
    }
  }

  function deletePhoto(fileId: string) {
    setAtsTest((prev) => ({
      ...prev,
      photos: (prev.photos || []).filter((p) => p.fileId !== fileId),
    }))
  }

  const transferExceedsSop = atsTransferExceedsSop(atsTest.transferDurationMinutes)

  function handleSubmit() {
    setErrors([])

    if (!merk.trim()) {
      setErrors(["Merk Genset wajib diisi."])
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }

    if (!kva.trim()) {
      setErrors(["Kapasitas KVA wajib diisi."])
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }

    if (atsTest.systemAtsStatus === "NOK") {
      if (!atsTest.handler) {
        setErrors(["Penanggung jawab (Handler) wajib dipilih saat ATS berstatus NOK."])
        return
      }
      if (!atsTest.photos || atsTest.photos.length === 0) {
        setErrors(["Foto bukti temuan wajib dilampirkan saat ATS berstatus NOK."])
        return
      }
    }

    const payload: FrmTsm001Payload = {
      formCode,
      formName: "Form Pemantauan Penggunaan Genset dan Test Fungsi ATS",
      areaCode,
      period: "MONTHLY",
      periodKey,
      branch: initialPayload?.branch ?? areaName,
      merk: merk.trim(),
      kva: kva.trim(),
      bulan: initialPayload?.bulan ?? periodKey,
      runningLog,
      atsTest: {
        ...atsTest,
        repairFormName:
          atsTest.systemAtsStatus === "NOK"
            ? atsTest.repairForm === "REPAIR_TANPA_BIAYA"
              ? "Repair Tanpa Biaya"
              : FOLLOW_UP_OPTIONS.find((f) => f.id === atsTest.repairForm)?.label ||
                "Form Perbaikan / Penggantian Spare Part Equipment (065)"
            : undefined,
        notes:
          atsTest.notes?.trim() ||
          (atsTest.systemAtsStatus === "NOK"
            ? atsTest.repairForm === "SAT/FRM/TSM/014_REV:000_060423"
              ? "Form Estimasi Biaya Sipil & ME (014)"
              : atsTest.repairForm === "REPAIR_TANPA_BIAYA"
                ? "Repair Tanpa Biaya"
                : "Form Perbaikan / Penggantian Spare Part Equipment (065)"
            : "Sistem ATS Berfungsi Normal"),
      },
      catatanKeterangan: catatanKeterangan.trim(),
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

      {/* CARD 1: Identitas Unit Genset */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-[0_4px_16px_rgba(17,17,17,0.04)] sm:p-5">
        <div className="flex items-center gap-3 border-b border-border pb-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
            <Gauge className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-foreground sm:text-lg">
              Identitas Unit Genset & Lokasi
            </h2>
            <p className="text-xs text-muted-foreground">
              {areaName} • SAT/FRM/TSM/001_Rev_000_211022
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-bold text-foreground">
              Merk Genset <span className="text-brand-strong">*</span>
            </Label>
            <Input
              placeholder="Contoh: Perkins / Cummins / Yanmar"
              value={merk}
              onChange={(e) => setMerk(e.target.value)}
              className="h-10 border-border bg-background text-sm font-semibold focus-visible:border-brand focus-visible:ring-brand/20"
            />
          </div>

          <div>
            <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-bold text-foreground">
              Kapasitas (KVA) <span className="text-brand-strong">*</span>
            </Label>
            <Input
              placeholder="Contoh: 250 KVA"
              value={kva}
              onChange={(e) => setKva(e.target.value)}
              className="h-10 border-border bg-background text-sm focus-visible:border-brand focus-visible:ring-brand/20"
            />
          </div>

          <div>
            <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-bold text-foreground">
              Periode Bulan
            </Label>
            <div className="flex h-10 items-center rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground">
              {periodKey}
            </div>
          </div>
        </div>
      </section>

      {/* CARD 2: Log Pengoperasian Genset (Running Log) */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-[0_4px_16px_rgba(17,17,17,0.04)] sm:p-5">
        <div className="flex items-center gap-3 border-b border-border pb-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
            <Clock className="size-5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-foreground">
              Log Pengoperasian Mesin (Running Log)
            </h3>
            <p className="text-xs text-muted-foreground">
              Pencatatan waktu running, hour meter, dan parameter beban listrik
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-4">
          {/* Tipe Operasional */}
          <div>
            <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-bold text-foreground">
              Tipe Operasional <span className="text-brand-strong">*</span>
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {OPERATIONAL_TYPES.map((t) => (
                <Button variant="ghost"
                  key={t}
                  type="button"
                  onClick={() =>
                    setRunningLog((prev) => ({ ...prev, operationalType: t }))
                  }
                  className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                    "rounded-xl border py-2.5 text-xs font-bold transition-all",
                    runningLog.operationalType === t
                      ? "border-brand bg-brand-soft text-brand-strong shadow-sm"
                      : "border-border bg-background text-muted-foreground hover:bg-muted"
                  )].filter(Boolean).join(" ")}
                >
                  {t}
                </Button>
              ))}
            </div>
          </div>

          {/* Waktu Mesin */}
          <div className="rounded-xl border border-border bg-background p-3.5">
            <span className="text-xs font-bold text-foreground">
              Waktu Mesin (Time Engine)
            </span>
            <div className="mt-2.5 grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="tsm001-start" className="inline-block leading-normal gap-0 select-text mb-1 block text-[11px] font-medium text-muted-foreground">Jam Start</Label>
                <SpartaTimePicker
                  id="tsm001-start"
                  value={runningLog.timeStart}
                  onChange={(next) => setRunningLog((prev) => ({ ...prev, timeStart: next }))}
                  pickerOnly
                />
              </div>
              <div>
                <Label htmlFor="tsm001-off" className="inline-block leading-normal gap-0 select-text mb-1 block text-[11px] font-medium text-muted-foreground">Jam Off</Label>
                <SpartaTimePicker
                  id="tsm001-off"
                  value={runningLog.timeOff}
                  onChange={(next) => setRunningLog((prev) => ({ ...prev, timeOff: next }))}
                  pickerOnly
                />
              </div>
            </div>
          </div>

          {/* Hour Meter */}
          <div className="rounded-xl border border-border bg-background p-3.5">
            <span className="text-xs font-bold text-foreground">
              Hour Meter (Jam Kerja)
            </span>
            <div className="mt-2.5 grid grid-cols-2 gap-3">
              <div>
                <Label className="inline-block leading-normal gap-0 select-text mb-1 block text-[11px] font-medium text-muted-foreground">HM Start</Label>
                <Input
                  placeholder="Contoh: 1520.4"
                  value={runningLog.hourMeterStart}
                  onChange={(e) =>
                    setRunningLog((prev) => ({ ...prev, hourMeterStart: e.target.value }))
                  }
                  className="h-9 border-border bg-white text-xs"
                />
              </div>
              <div>
                <Label className="inline-block leading-normal gap-0 select-text mb-1 block text-[11px] font-medium text-muted-foreground">HM Off</Label>
                <Input
                  placeholder="Contoh: 1520.9"
                  value={runningLog.hourMeterOff}
                  onChange={(e) =>
                    setRunningLog((prev) => ({ ...prev, hourMeterOff: e.target.value }))
                  }
                  className="h-9 border-border bg-white text-xs"
                />
              </div>
            </div>
          </div>

          {/* Parameter Mesin */}
          <div className="rounded-xl border border-border bg-background p-3.5">
            <span className="text-xs font-bold text-foreground">Parameter Mesin</span>
            <div className="mt-2.5 grid grid-cols-2 gap-3">
              <div>
                <Label className="inline-block leading-normal gap-0 select-text mb-1 block text-[11px] font-medium text-muted-foreground">
                  Charger Alternator (Volt)
                </Label>
                <Input
                  placeholder="Contoh: 27.6"
                  value={runningLog.chargerAlternatorVolt}
                  onChange={(e) =>
                    setRunningLog((prev) => ({
                      ...prev,
                      chargerAlternatorVolt: e.target.value,
                    }))
                  }
                  className="h-9 border-border bg-white text-xs"
                />
              </div>
              <div>
                <Label className="inline-block leading-normal gap-0 select-text mb-1 block text-[11px] font-medium text-muted-foreground">
                  Frequency (Hz)
                </Label>
                <Input
                  placeholder="Contoh: 50"
                  value={runningLog.frequencyHz}
                  onChange={(e) =>
                    setRunningLog((prev) => ({ ...prev, frequencyHz: e.target.value }))
                  }
                  className="h-9 border-border bg-white text-xs"
                />
              </div>
              <div>
                <Label className="inline-block leading-normal gap-0 select-text mb-1 block text-[11px] font-medium text-muted-foreground">
                  Oil Pressure (Kpa)
                </Label>
                <Input
                  placeholder="Contoh: 350"
                  value={runningLog.oilPressureKpa}
                  onChange={(e) =>
                    setRunningLog((prev) => ({
                      ...prev,
                      oilPressureKpa: e.target.value,
                    }))
                  }
                  className="h-9 border-border bg-white text-xs"
                />
              </div>
              <div>
                <Label className="inline-block leading-normal gap-0 select-text mb-1 block text-[11px] font-medium text-muted-foreground">
                  Fuel Consumption (Liter)
                </Label>
                <Input
                  placeholder="Contoh: 15"
                  value={runningLog.fuelConsumptionLiter}
                  onChange={(e) =>
                    setRunningLog((prev) => ({
                      ...prev,
                      fuelConsumptionLiter: e.target.value,
                    }))
                  }
                  className="h-9 border-border bg-white text-xs"
                />
              </div>
            </div>
          </div>

          {/* Voltage (Baris 1: 2 Card) */}
          <div className="grid grid-cols-2 gap-3">
            {/* Voltage 3 Phase */}
            <div className="rounded-xl border border-border bg-background p-3">
              <span className="text-xs font-bold text-foreground">
                Voltage (3 Phase)
              </span>
              <div className="mt-2 space-y-2">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="shrink-0 text-[11px] font-semibold text-muted-foreground whitespace-nowrap">
                    R-S:
                  </span>
                  <Input
                    placeholder="Volt (380)"
                    value={runningLog.voltage3Phase.rs}
                    onChange={(e) =>
                      setRunningLog((prev) => ({
                        ...prev,
                        voltage3Phase: { ...prev.voltage3Phase, rs: e.target.value },
                      }))
                    }
                    className="h-8 border-border bg-white px-2 text-xs"
                  />
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="shrink-0 text-[11px] font-semibold text-muted-foreground whitespace-nowrap">
                    S-T:
                  </span>
                  <Input
                    placeholder="Volt (380)"
                    value={runningLog.voltage3Phase.st}
                    onChange={(e) =>
                      setRunningLog((prev) => ({
                        ...prev,
                        voltage3Phase: { ...prev.voltage3Phase, st: e.target.value },
                      }))
                    }
                    className="h-8 border-border bg-white px-2 text-xs"
                  />
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="shrink-0 text-[11px] font-semibold text-muted-foreground whitespace-nowrap">
                    T-R:
                  </span>
                  <Input
                    placeholder="Volt (380)"
                    value={runningLog.voltage3Phase.tr}
                    onChange={(e) =>
                      setRunningLog((prev) => ({
                        ...prev,
                        voltage3Phase: { ...prev.voltage3Phase, tr: e.target.value },
                      }))
                    }
                    className="h-8 border-border bg-white px-2 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Voltage Single Phase */}
            <div className="rounded-xl border border-border bg-background p-3">
              <span className="text-xs font-bold text-foreground">
                Voltage (Single Phase)
              </span>
              <div className="mt-2 space-y-2">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="shrink-0 text-[11px] font-semibold text-muted-foreground whitespace-nowrap">
                    R-N:
                  </span>
                  <Input
                    placeholder="Volt (220)"
                    value={runningLog.voltageSinglePhase.rn}
                    onChange={(e) =>
                      setRunningLog((prev) => ({
                        ...prev,
                        voltageSinglePhase: {
                          ...prev.voltageSinglePhase,
                          rn: e.target.value,
                        },
                      }))
                    }
                    className="h-8 border-border bg-white px-2 text-xs"
                  />
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="shrink-0 text-[11px] font-semibold text-muted-foreground whitespace-nowrap">
                    S-N:
                  </span>
                  <Input
                    placeholder="Volt (220)"
                    value={runningLog.voltageSinglePhase.sn}
                    onChange={(e) =>
                      setRunningLog((prev) => ({
                        ...prev,
                        voltageSinglePhase: {
                          ...prev.voltageSinglePhase,
                          sn: e.target.value,
                        },
                      }))
                    }
                    className="h-8 border-border bg-white px-2 text-xs"
                  />
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="shrink-0 text-[11px] font-semibold text-muted-foreground whitespace-nowrap">
                    T-N:
                  </span>
                  <Input
                    placeholder="Volt (220)"
                    value={runningLog.voltageSinglePhase.tn}
                    onChange={(e) =>
                      setRunningLog((prev) => ({
                        ...prev,
                        voltageSinglePhase: {
                          ...prev.voltageSinglePhase,
                          tn: e.target.value,
                        },
                      }))
                    }
                    className="h-8 border-border bg-white px-2 text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Load / Beban Arus (Baris 2: 1 Card Horizontal) */}
          <div className="rounded-xl border border-border bg-background p-3.5">
            <span className="text-xs font-bold text-foreground">
              Load / Beban Arus (Ampere)
            </span>
            <div className="mt-2.5 grid grid-cols-3 gap-2.5 sm:gap-3">
              <div>
                <Label className="inline-block leading-normal gap-0 select-text mb-1 block text-center text-[11px] font-bold text-muted-foreground">
                  R
                </Label>
                <Input
                  placeholder="Ampere"
                  value={runningLog.loadAmpere.r}
                  onChange={(e) =>
                    setRunningLog((prev) => ({
                      ...prev,
                      loadAmpere: { ...prev.loadAmpere, r: e.target.value },
                    }))
                  }
                  className="h-9 border-border bg-white text-center text-xs"
                />
              </div>
              <div>
                <Label className="inline-block leading-normal gap-0 select-text mb-1 block text-center text-[11px] font-bold text-muted-foreground">
                  S
                </Label>
                <Input
                  placeholder="Ampere"
                  value={runningLog.loadAmpere.s}
                  onChange={(e) =>
                    setRunningLog((prev) => ({
                      ...prev,
                      loadAmpere: { ...prev.loadAmpere, s: e.target.value },
                    }))
                  }
                  className="h-9 border-border bg-white text-center text-xs"
                />
              </div>
              <div>
                <Label className="inline-block leading-normal gap-0 select-text mb-1 block text-center text-[11px] font-bold text-muted-foreground">
                  T
                </Label>
                <Input
                  placeholder="Ampere"
                  value={runningLog.loadAmpere.t}
                  onChange={(e) =>
                    setRunningLog((prev) => ({
                      ...prev,
                      loadAmpere: { ...prev.loadAmpere, t: e.target.value },
                    }))
                  }
                  className="h-9 border-border bg-white text-center text-xs"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CARD 3: Pengujian Fungsi ATS (Automatic Transfer Switch) */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-[0_4px_16px_rgba(17,17,17,0.04)] sm:p-5">
        <div className="flex items-center gap-3 border-b border-border pb-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
            <Zap className="size-5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-foreground">
              Pengujian Fungsi Sistem ATS
            </h3>
            <p className="text-xs text-muted-foreground">
              Simulasi dan pengujian transfer switch otomatis beban PLN ke Genset
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-4">
          {/* Status Sistem ATS */}
          <div>
            <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-bold text-foreground">
              Status Sistem ATS <span className="text-brand-strong">*</span>
            </Label>
            <div className="flex gap-2">
              <Button variant="ghost"
                type="button"
                onClick={() =>
                  setAtsTest((prev) => ({
                    ...prev,
                    systemAtsStatus: "OK",
                    photos: [],
                    handler: undefined,
                    repairForm: undefined,
                  }))
                }
                className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                  "flex-1 rounded-xl border py-2.5 text-xs font-bold transition-all",
                  atsTest.systemAtsStatus === "OK"
                    ? "border-emerald-500 bg-emerald-50 text-emerald-700 shadow-xs"
                    : "border-border bg-muted text-muted-foreground hover:bg-muted"
                )].filter(Boolean).join(" ")}
              >
                ✓ System ATS (OK)
              </Button>
              <Button variant="ghost"
                type="button"
                onClick={() =>
                  setAtsTest((prev) => ({
                    ...prev,
                    systemAtsStatus: "NOK",
                    handler: prev.handler || "BES",
                    repairForm: prev.repairForm || "SAT/FRM/TS/065_REV:00_161020",
                  }))
                }
                className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                  "flex-1 rounded-xl border py-2.5 text-xs font-bold transition-all",
                  atsTest.systemAtsStatus === "NOK"
                    ? "border-red-500 bg-red-50 text-red-600 shadow-xs"
                    : "border-border bg-muted text-muted-foreground hover:bg-muted"
                )].filter(Boolean).join(" ")}
              >
                ✕ System ATS (NOK)
              </Button>
            </div>
          </div>

          {/* IF ATS NOK: Follow-up controls */}
          {atsTest.systemAtsStatus === "NOK" ? (
            <div className="rounded-xl border border-red-200 bg-white p-4 space-y-4 shadow-sm">
              {/* Akan Dihandle */}
              <div>
                <p className="mb-2 text-[11px] font-bold text-muted-foreground tracking-wider uppercase">
                  AKAN DIHANDLE <span className="text-red-500">*</span>
                </p>
                <div className="flex rounded-xl bg-muted p-1">
                  <Button variant="ghost"
                    type="button"
                    onClick={() => setAtsTest((prev) => ({ ...prev, handler: "BES" }))}
                    className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                      "flex-1 rounded-lg py-2 text-xs font-semibold transition-all",
                      atsTest.handler === "BES"
                        ? "bg-brand text-foreground shadow"
                        : "text-muted-foreground hover:text-foreground"
                    )].filter(Boolean).join(" ")}
                  >
                    BES
                  </Button>
                  <Button variant="ghost"
                    type="button"
                    onClick={() =>
                      setAtsTest((prev) => ({ ...prev, handler: "EKSTERNAL" }))
                    }
                    className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                      "flex-1 rounded-lg py-2 text-xs font-semibold transition-all",
                      atsTest.handler === "EKSTERNAL"
                        ? "bg-brand text-foreground shadow"
                        : "text-muted-foreground hover:text-foreground"
                    )].filter(Boolean).join(" ")}
                  >
                    Eksternal
                  </Button>
                </div>
              </div>

              {/* Foto Bukti */}
              <div className="border-t border-border pt-4">
                <p className="mb-2 text-xs font-bold text-muted-foreground">
                  Foto bukti temuan ATS <span className="text-red-500">*</span>
                </p>
                {(!atsTest.photos || atsTest.photos.length === 0) ? (
                  <CameraCaptureButton
                    disabled={uploading}
                    uploading={uploading}
                    watermarkLines={buildChecklistPhotoWatermarkLines({
                      areaName: `${areaName} (Panel ATS)`,
                      userLabel: watermarkUserLabel,
                      userRole: watermarkUserRole,
                    })}
                    onCapture={(file) => void uploadPhoto(file)}
                  />
                ) : null}

                {atsTest.photos && atsTest.photos.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {atsTest.photos.map((photo) => (
                      <div key={photo.fileId} className="relative group">
                        <Button variant="ghost"
                          type="button"
                          onClick={() => setPreviewPhoto({ url: photo.url })}
                          className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit group block overflow-hidden rounded-xl border border-border bg-ink"
                        >
                          <Image
                            src={photo.url}
                            alt="Foto bukti ATS"
                            width={80}
                            height={80}
                            className="size-20 object-cover"
                          />
                        </Button>
                        <Button variant="ghost"
                          type="button"
                          onClick={() => deletePhoto(photo.fileId)}
                          className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-red-600 text-white shadow"
                          title="Hapus foto"
                        >
                          <Trash2 className="size-3" />
                        </Button>
                      </div>
                    ))}
                    <CameraCaptureButton
                      disabled={uploading}
                      uploading={uploading}
                      watermarkLines={buildChecklistPhotoWatermarkLines({
                        areaName: `${areaName} (Panel ATS)`,
                        userLabel: watermarkUserLabel,
                        userRole: watermarkUserRole,
                      })}
                      onCapture={(file) => void uploadPhoto(file)}
                    />
                  </div>
                ) : null}
              </div>

              {/* Form Tindak Lanjut */}
              <div className="border-t border-border pt-4">
                <p className="mb-2 text-[11px] font-bold text-muted-foreground tracking-wider uppercase">
                  TINDAK LANJUT <span className="text-red-500">*</span>
                </p>
                <Select
                  value={atsTest.repairForm || "SAT/FRM/TS/065_REV:00_161020"}
                  onValueChange={(val) =>
                    setAtsTest((prev) => ({
                      ...prev,
                      repairForm: val || undefined,
                    }))
                  }
                >
                  <SelectTrigger className="w-full h-11 rounded-xl border-border bg-white text-[13px] text-foreground focus:ring-brand focus:ring-offset-0">
                    <SelectValue placeholder="Pilih form tindak lanjut" />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false} className="rounded-xl border-border bg-white shadow-lg">
                    {FOLLOW_UP_OPTIONS.map((opt) => (
                      <SelectItem
                        key={opt.id}
                        value={opt.id}
                        className="text-foreground hover:bg-brand-soft focus:bg-brand-soft focus:text-brand-strong data-[state=checked]:bg-brand-soft data-[state=checked]:text-brand-strong font-medium py-2.5 cursor-pointer"
                      >
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : null}

          {/* Parameter Baterai & Durasi */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <Label className="inline-block leading-normal gap-0 select-text mb-1 block text-xs font-semibold text-foreground">
                Voltage Battery on Charge
              </Label>
              <Input
                placeholder="Contoh: 27.2 Volt"
                value={atsTest.voltageBatteryCharge}
                onChange={(e) =>
                  setAtsTest((prev) => ({ ...prev, voltageBatteryCharge: e.target.value }))
                }
                className="h-10 border-border bg-background text-xs font-medium"
              />
            </div>

            <div>
              <Label className="inline-block leading-normal gap-0 select-text mb-1 block text-xs font-semibold text-foreground">
                Voltage Battery on Load Start
              </Label>
              <Input
                placeholder="Contoh: 24.5 Volt"
                value={atsTest.voltageBatteryLoadStart}
                onChange={(e) =>
                  setAtsTest((prev) => ({
                    ...prev,
                    voltageBatteryLoadStart: e.target.value,
                  }))
                }
                className="h-10 border-border bg-background text-xs font-medium"
              />
            </div>

            <div>
              <Label className="inline-block leading-normal gap-0 select-text mb-1 block text-xs font-semibold text-foreground">
                Durasi Waktu Perpindahan Beban
              </Label>
              <div className="relative">
                <Input
                  id="ats-transfer-minutes"
                  inputMode="decimal"
                  placeholder="Contoh: 0,5"
                  aria-describedby="ats-transfer-hint"
                  aria-invalid={transferExceedsSop || undefined}
                  value={atsTest.transferDurationMinutes}
                  onChange={(e) =>
                    setAtsTest((prev) => ({
                      ...prev,
                      // Numbers only, one decimal separator (comma or dot).
                      transferDurationMinutes: e.target.value.replace(/[^\d.,]/g, "").replace(/([.,].*)[.,]/g, "$1"),
                    }))
                  }
                  className={cn(
                    "h-10 border-border bg-background pr-14 text-xs font-medium tabular-nums",
                    transferExceedsSop && "border-red-400 focus-visible:ring-red-300",
                  )}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">menit</span>
              </div>
              <p id="ats-transfer-hint" className="mt-1 text-[11px] text-muted-foreground">30 detik = 0,5 menit</p>
            </div>
          </div>

          {transferExceedsSop ? (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
              <Info className="size-4 shrink-0 text-red-600 mt-0.5" />
              <span>
                <strong>Melebihi batas SOP {ATS_TRANSFER_MAX_MINUTES} menit.</strong> Tulis penyebab atau
                tindak lanjut di catatan. Laporan tetap bisa dikirim dan tanda ini terlihat oleh reviewer.
              </span>
            </div>
          ) : null}

          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 flex items-start gap-2">
            <Info className="size-4 shrink-0 text-amber-600 mt-0.5" />
            <span>
              <strong>Catatan SOP:</strong> Durasi waktu perpindahan beban PLN ke Genset
              pada saat Test ATS paling lama <strong>5 Menit</strong>.
            </span>
          </div>
        </div>
      </section>

      {/* CARD 4: Catatan dan Keterangan */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-[0_4px_16px_rgba(17,17,17,0.04)] sm:p-5">
        <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-bold text-foreground">
          Catatan dan Keterangan Pelaksanaan
        </Label>
        <Textarea
          rows={3}
          placeholder="Tuliskan catatan kondisi pengoperasian genset dan hasil pengetesan ATS..."
          value={catatanKeterangan}
          onChange={(e) => setCatatanKeterangan(e.target.value)}
          className="field-sizing-fixed min-h-0 w-full rounded-xl border border-border bg-background p-3 text-xs leading-5 focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/20"
        />
      </section>

      {/* Error Notification */}
      {errors.length > 0 ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-800">
          <div className="flex items-center gap-2 font-bold text-red-900">
            <AlertCircle className="size-4 shrink-0" />
            <span>Mohon lengkapi data berikut sebelum submit:</span>
          </div>
          <ul className="mt-2 list-inside list-disc space-y-1">
            {errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Approver & Footer Information */}
      <section className="rounded-2xl border border-border bg-background p-4 text-xs text-muted-foreground space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 font-semibold text-foreground">
          <span>NRA: SAT/FRM/TSM/001_Rev_000_211022</span>
          <span>INTERNAL USE ONLY</span>
        </div>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Reff NRA : SAT/KEB/TSM/001_Kebijakan Tes Genset dan Fungsi Automatic Transfer System Genset Branch/Depo/Bulky
        </p>
        <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2 text-[11px]">
          <div>
            <span className="text-muted-foreground">Diperiksa oleh:</span>
            <p className="font-semibold text-foreground">Branch Engineering Coordinator</p>
          </div>
          <div>
            <span className="text-muted-foreground">Disetujui oleh:</span>
            <p className="font-semibold text-foreground">Branch Building & Maintenance Manager</p>
          </div>
        </div>
      </section>

      {/* SUBMIT BUTTON BAR */}
      <div className="pt-2">
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={isPending}
          className="h-12 w-full rounded-xl bg-brand text-sm font-bold text-foreground shadow-lg shadow-brand/20 hover:bg-brand-hover disabled:opacity-50"
        >
          {isPending ? (
            <div className="flex items-center gap-2">
              <Loader2 className="size-4 animate-spin" />
              <span>Menyimpan Laporan...</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Send className="size-4" />
              <span>Kirim Laporan Test ATS & Genset</span>
            </div>
          )}
        </Button>
      </div>

      {/* Photo Preview Modal */}
      <ReportPhotoPreview
        photo={previewPhoto
          ? {
              url: previewPhoto.url,
              title: "Foto Bukti Temuan ATS",
            }
          : null}
        onClose={() => setPreviewPhoto(undefined)}
      />
    </div>
  )
}
