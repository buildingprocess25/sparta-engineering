"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Flame,
  HardHat,
  Plus,
  ShieldCheck,
  Trash2,
  Zap,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { resubmitWorkPermitAction, submitWorkPermitAction } from "@/lib/actions/work-permit"
import { getWorkPermitPeriod } from "@/lib/work-permits/active-period"
import { lastDayOfWorkPermitPeriod } from "@/lib/work-permits/date-range"
import {
  getNextWorkPermitPeriod,
  getWorkPermitCalendarDate,
} from "@/lib/work-permits/calendar"
import type { Prisma } from "@/generated/prisma"
import type { WorkPermitSafetyPayload } from "@/lib/work-permits/ui-payload"
import { Label } from "@/components/ui/label"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { SpartaDatePicker } from "@/components/ui/sparta-date-picker"
import { SpartaTimePicker } from "@/components/ui/sparta-time-picker"
import { Textarea } from "@/components/ui/textarea"
import { startActionToast } from "@/lib/ui/action-toast"

export type WorkPermitFullData = {
  id: string
  permitCode: string
  formCode: string
  kegiatan: string
  lokasi: string
  picSat: string
  kontraktor: string | null
  workDate: string
  workEndDate?: string | null
  duration: string
  workers: Prisma.JsonValue
  safetyPayload: Prisma.JsonValue
  catatanPasca: string | null
  status: "PENDING_MANAGER" | "PENDING_P2K3" | "PENDING_SECRETARY" | "APPROVED" | "NEEDS_REVISION" | "REJECTED" | "COMPLETED"
  applicantNik: string
  applicantSignedAt: string
  managerNik: string | null
  managerSignedAt: string | null
  managerNotes: string | null
  approvalHistory?: Prisma.JsonValue
  updatedAt?: string
  applicant?: {
    name: string
    NIK: string
    branchName: string
  } | null
  manager?: {
    name: string
    NIK: string
  } | null
  createdAt: string
}

type FrmMed003FormProps = {
  userNik?: string
  defaultUserName?: string
  defaultUserBranch?: string
  defaultKegiatan?: string
  defaultLokasi?: string
  defaultJamMulai?: string
  defaultJamSelesai?: string
  nextPath?: string
  isReadOnly?: boolean
  initialData?: WorkPermitFullData | null
  historyHref?: string
  /** V14.6G.3: resubmit a permit returned with "Minta Revisi" (same number, period locked). */
  revision?: { id: string; version: string; reason: string; actorLabel: string }
}

function parseBooleanMap(raw: unknown, defaults: Record<string, boolean> = {}): Record<string, boolean> {
  if (!raw) return { ...defaults }
  if (Array.isArray(raw)) {
    const res: Record<string, boolean> = { ...defaults }
    for (const k of raw) {
      if (typeof k === "string") res[k] = true
    }
    return res
  }
  if (typeof raw === "object") {
    return { ...defaults, ...(raw as Record<string, boolean>) }
  }
  return { ...defaults }
}

export function FrmMed003Form({
  userNik = "",
  defaultUserName = "",
  defaultUserBranch = "",
  defaultKegiatan = "",
  defaultLokasi = "",
  defaultJamMulai = "",
  defaultJamSelesai = "",
  nextPath,
  isReadOnly = false,
  initialData,
  historyHref,
  revision,
}: FrmMed003FormProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const targetNext = nextPath || searchParams.get("next") || "checklist"

  const searchSource = searchParams.get("source") || ""
  const isFromTodo = searchSource === "todo" || targetNext === "dashboard"
  const isFromNonRoutine = searchSource === "non-routine" || targetNext === "select"

  const initialKegiatan =
    initialData?.kegiatan ||
    defaultKegiatan ||
    searchParams.get("kegiatan") ||
    (isFromTodo ? "Checklist Rutinan" : isFromNonRoutine ? "Checklist & Pemeliharaan Non-Rutin" : "")

  const initialArea = searchParams.get("area") || searchParams.get("areaName") || ""
  const initialRoom = searchParams.get("room") || searchParams.get("roomName") || ""
  const queryLokasi = searchParams.get("lokasi") || ""

  let initialLokasi = initialData?.lokasi || defaultLokasi || queryLokasi
  if (!initialLokasi) {
    const parts: string[] = []
    if (defaultUserBranch) parts.push(defaultUserBranch)
    if (initialArea && !parts.some((p) => p.toLowerCase().includes(initialArea.toLowerCase()))) {
      parts.push(initialArea)
    }
    if (initialRoom) parts.push(initialRoom)
    initialLokasi = parts.join(" - ") || defaultUserBranch || ""
  }

  const safety = (initialData?.safetyPayload || {}) as WorkPermitSafetyPayload

  let parsedJamMulai = defaultJamMulai
  let parsedJamSelesai = defaultJamSelesai
  if (initialData?.duration && initialData.duration.includes(" - ")) {
    const parts = initialData.duration.split(" - ")
    if (parts[0]) parsedJamMulai = parts[0].trim()
    if (parts[1]) parsedJamSelesai = parts[1].trim()
  }

  // 1. Data Pokok Pekerjaan (default auto-fill sesuai konteks)
  const [kegiatan, setKegiatan] = React.useState(initialKegiatan)
  const [lokasi, setLokasi] = React.useState(initialLokasi)
  const [picSat, setPicSat] = React.useState(
    initialData?.picSat || defaultUserName || searchParams.get("pic") || ""
  )
  const [kontraktor, setKontraktor] = React.useState(initialData?.kontraktor || "Internal")

  const today = getWorkPermitCalendarDate()
  const currentPeriod = today.slice(0, 7)
  const nextPeriod = getNextWorkPermitPeriod(currentPeriod)
  const isHMinusWindow = Number(today.slice(-2)) >= 20

  const [targetPeriod, setTargetPeriod] = React.useState<string>(() => {
    if (isReadOnly && initialData) {
      return getWorkPermitPeriod({ safetyPayload: initialData.safetyPayload, workDate: new Date(initialData.workDate) })
    }

    const fromUrl = searchParams.get("period")
    if (fromUrl) return fromUrl
    const payload = safety
    if (payload?.targetPeriod) return payload.targetPeriod
    if (initialData?.workDate) {
      try {
        return new Date(initialData.workDate).toISOString().slice(0, 7)
      } catch {}
    }
    if (searchParams.get("mode") === "new" && isHMinusWindow) {
      return nextPeriod
    }
    return currentPeriod
  })

  const [tanggal, setTanggal] = React.useState(() => {
    if (initialData?.workDate) {
      try {
        return new Date(initialData.workDate).toISOString().split("T")[0]
      } catch {}
    }
    if (searchParams.get("period") && searchParams.get("period") !== currentPeriod) {
      return `${searchParams.get("period")}-01`
    }
    return today
  })

  // Tanggal selesai: tersimpan → dipakai; izin lama tanpa tanggal selesai = satu hari;
  // pengajuan baru = hari terakhir bulan periode (izin berlaku satu bulan kalender).
  const [tanggalSelesai, setTanggalSelesai] = React.useState(() => {
    const showsSavedPermit = isReadOnly || Boolean(revision)
    if (showsSavedPermit && initialData?.workEndDate) {
      try {
        return new Date(initialData.workEndDate).toISOString().split("T")[0]
      } catch {}
    }
    if (showsSavedPermit && initialData?.workDate) return tanggal
    return lastDayOfWorkPermitPeriod(targetPeriod) || tanggal
  })
  const changeTanggalMulai = (value: string) => {
    setTanggal(value)
    if (!tanggalSelesai || tanggalSelesai < value) setTanggalSelesai(value)
  }

  // Format jam: Jam Mulai & Jam Selesai
  const [jamMulai, setJamMulai] = React.useState(parsedJamMulai)
  const [jamSelesai, setJamSelesai] = React.useState(parsedJamSelesai)

  // 2. Daftar Pekerja (1 s.d. 5, default diisi teknisi pemohon)
  const [workers, setWorkers] = React.useState<string[]>(() => {
    if (initialData?.workers && Array.isArray(initialData.workers) && initialData.workers.length > 0) {
      return initialData.workers as string[]
    }
    return [defaultUserName || ""]
  })

  // Apply late-arriving defaults only to untouched fields, as before.
  const [previousDefaults, setPreviousDefaults] = React.useState({
    defaultUserName, defaultKegiatan, defaultLokasi, initialData,
  })
  if (
    previousDefaults.defaultUserName !== defaultUserName ||
    previousDefaults.defaultKegiatan !== defaultKegiatan ||
    previousDefaults.defaultLokasi !== defaultLokasi ||
    previousDefaults.initialData !== initialData
  ) {
    const dataChanged = previousDefaults.initialData !== initialData
    setPreviousDefaults({ defaultUserName, defaultKegiatan, defaultLokasi, initialData })
    if (!initialData) {
      if (dataChanged || previousDefaults.defaultUserName !== defaultUserName) {
        if (defaultUserName && !picSat) setPicSat(defaultUserName)
        if (defaultUserName && workers.length === 1 && workers[0] === "") {
          setWorkers([defaultUserName])
        }
      }
      if ((dataChanged || previousDefaults.defaultKegiatan !== defaultKegiatan) && defaultKegiatan && !kegiatan) {
        setKegiatan(defaultKegiatan)
      }
      if ((dataChanged || previousDefaults.defaultLokasi !== defaultLokasi) && defaultLokasi && !lokasi) {
        setLokasi(defaultLokasi)
      }
    }
  }

  const addWorker = () => {
    if (isReadOnly) return
    if (workers.length < 5) {
      setWorkers([...workers, ""])
    }
  }

  const updateWorker = (index: number, val: string) => {
    if (isReadOnly) return
    const updated = [...workers]
    updated[index] = val
    setWorkers(updated)
  }

  const removeWorker = (index: number) => {
    if (isReadOnly) return
    if (workers.length > 1) {
      setWorkers(workers.filter((_, i) => i !== index))
    }
  }

  // 3. Persyaratan Administrasi
  const [adminReqs, setAdminReqs] = React.useState<Record<string, boolean>>(() =>
    parseBooleanMap(safety.adminReqs, {
      sertifikat: false,
      safetyInduction: false,
      jsa: false,
      mentalPhobia: false,
      lainnya: false,
    })
  )
  const [adminLainnyaText, setAdminLainnyaText] = React.useState(safety.adminLainnyaText || "")

  const toggleAdminReq = (key: string) => {
    if (isReadOnly) return
    setAdminReqs((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  // 4. Jenis Pekerjaan Berisiko (Default muncul semua)
  // Hot Work
  const [hotWorkActive, setHotWorkActive] = React.useState(
    safety.hotWork ? Boolean(safety.hotWork.active) : true
  )
  const [hotWorkItems, setHotWorkItems] = React.useState<Record<string, boolean>>(() =>
    parseBooleanMap(safety.hotWork?.items)
  )
  const [hotWorkLainnya, setHotWorkLainnya] = React.useState(safety.hotWork?.lainnya || "")

  // Work Height & Excavation
  const [heightActive, setHeightActive] = React.useState(
    safety.workHeight ? Boolean(safety.workHeight.active) : true
  )
  const [heightItems, setHeightItems] = React.useState<Record<string, boolean>>(() =>
    parseBooleanMap(safety.workHeight?.items)
  )
  const [heightLainnya, setHeightLainnya] = React.useState(safety.workHeight?.lainnya || "")

  // Confine Space
  const [confineActive, setConfineActive] = React.useState(
    safety.confinedSpace ? Boolean(safety.confinedSpace.active) : true
  )
  const [confineItems, setConfineItems] = React.useState<Record<string, boolean>>(() =>
    parseBooleanMap(safety.confinedSpace?.items)
  )
  const [confineLainnya, setConfineLainnya] = React.useState(safety.confinedSpace?.lainnya || "")

  // High Voltage Electrical
  const [electricalActive, setElectricalActive] = React.useState(
    safety.electrical ? Boolean(safety.electrical.active) : true
  )
  const [electricalItems, setElectricalItems] = React.useState<Record<string, boolean>>(() =>
    parseBooleanMap(safety.electrical?.items)
  )
  const [electricalLainnya, setElectricalLainnya] = React.useState(safety.electrical?.lainnya || "")

  // 5. APD & Fire Protection (Default uncheck / kosong sesuai template asli FRM_MED_003)
  const [apdItems, setApdItems] = React.useState<Record<string, boolean>>(() =>
    parseBooleanMap(safety.apd?.items, {})
  )
  const [apdLainnya, setApdLainnya] = React.useState(safety.apd?.lainnya || "")

  const [fireProtectionItems, setFireProtectionItems] = React.useState<
    Record<string, boolean>
  >(() =>
    parseBooleanMap(safety.fireProtection?.items, {})
  )
  const [fireLainnya, setFireLainnya] = React.useState(safety.fireProtection?.lainnya || "")

  // 6. Catatan Pasca Pekerjaan
  const [catatanPasca, setCatatanPasca] = React.useState(initialData?.catatanPasca || "")
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isReadOnly) return
    setIsSubmitting(true)

    const durationText =
      jamMulai && jamSelesai ? `${jamMulai} - ${jamSelesai}` : jamMulai || jamSelesai || "1 Hari"

    // Save permit to database (V14.6G.3: a revision updates the same permit)
    const input = {
      kegiatan,
      lokasi,
      picSat,
      kontraktor,
      workDate: tanggal,
      workEndDate: tanggalSelesai,
      duration: durationText,
      targetPeriod,
      workers: workers.filter((w) => w.trim().length > 0),
      adminReqs,
      adminLainnyaText,
      hotWork: { active: hotWorkActive, items: hotWorkItems, lainnya: hotWorkLainnya },
      workHeight: { active: heightActive, items: heightItems, lainnya: heightLainnya },
      confinedSpace: { active: confineActive, items: confineItems, lainnya: confineLainnya },
      electrical: { active: electricalActive, items: electricalItems, lainnya: electricalLainnya },
      apd: { items: apdItems, lainnya: apdLainnya },
      fireProtection: { items: fireProtectionItems, lainnya: fireLainnya },
      catatanPasca,
    }
    // V14.6K: one progress notification from "loading" to success/error.
    const notice = startActionToast(revision ? "Mengirim ulang izin kerja…" : "Menyimpan izin kerja…")
    let result: Awaited<ReturnType<typeof submitWorkPermitAction>>
    try {
      result = revision
        ? await resubmitWorkPermitAction(revision.id, revision.version, input)
        : await submitWorkPermitAction(input)
    } catch {
      notice.error("Izin kerja belum tersimpan. Periksa koneksi lalu coba lagi.")
      setIsSubmitting(false)
      return
    }
    if (!result.ok) {
      notice.error(result.error || "Izin kerja belum dapat disimpan.")
      setIsSubmitting(false)
      return
    }
    notice.success(revision
      ? "Revisi izin kerja dikirim. Persetujuan dimulai lagi dari Manager."
      : "Izin kerja tersimpan dan menunggu persetujuan Manager.")

    // Also sync permit to sessionStorage for immediate client availability
    const permitData = {
      userNik,
      permitCode: "workPermit" in result ? result.workPermit?.permitCode : undefined,
      formNo: "SAT/FRM/MED/003_Rev:000_180225",
      kegiatan,
      lokasi,
      picSat,
      kontraktor,
      tanggal,
      targetPeriod,
      lamaPekerjaan: durationText,
      duration: durationText,
      jamMulai,
      jamSelesai,
      workers: workers.filter((w) => w.trim().length > 0),
      status: "workPermit" in result ? result.workPermit?.status : "PENDING_MANAGER",
      submittedAt: new Date().toISOString(),
    }

    try {
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem("sparta_work_permit", JSON.stringify(permitData))
        if (userNik) {
          window.sessionStorage.setItem(`sparta_work_permit_${userNik}`, JSON.stringify(permitData))
        }
      }
    } catch {
      // ignore session storage error
    }

    // Redirect back based on entry context
    if (isFromNonRoutine || targetNext === "select") {
      router.push("/dashboard/reports/new?permit=done")
    } else {
      router.push("/dashboard?permitSubmitted=true")
    }
  }

  // Standard input class with subtle light grey border
  const inputClass = isReadOnly
    ? "h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground cursor-not-allowed select-none font-medium"
    : "h-10 w-full rounded-xl border border-border bg-white px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:ring-2 focus:ring-brand/20 outline-none transition-all"

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {/* Top Banner */}
      {isReadOnly && initialData ? (
        <div
          className={cn(
            "rounded-2xl border p-4 shadow-xs",
            initialData.status === "APPROVED"
              ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
              : initialData.status === "PENDING_MANAGER"
              ? "border-amber-200 bg-amber-50/70 text-amber-950"
              : initialData.status === "REJECTED"
              ? "border-red-200 bg-red-50/70 text-red-950"
              : "border-stone-200 bg-stone-50 text-stone-900"
          )}
        >
          <div className="flex items-start gap-3">
            <ShieldCheck
              className={cn(
                "size-5 shrink-0 mt-0.5",
                initialData.status === "APPROVED"
                  ? "text-emerald-600"
                  : initialData.status === "REJECTED"
                  ? "text-red-600"
                  : "text-brand-strong"
              )}
            />
            <div className="text-sm flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-stone-900">
                  Form Izin Kerja (SAT/FRM/MED/003)
                </span>
                <span
                  className={cn(
                    "text-[10px] font-bold px-2 py-0.5 rounded border",
                    initialData.status === "APPROVED"
                      ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                      : initialData.status === "PENDING_MANAGER"
                      ? "bg-amber-100 text-amber-900 border-amber-200"
                      : initialData.status === "PENDING_P2K3"
                      ? "bg-orange-100 text-orange-900 border-orange-200"
                      : initialData.status === "PENDING_SECRETARY"
                      ? "bg-stone-100 text-stone-900 border-stone-200"
                      : initialData.status === "NEEDS_REVISION"
                      ? "bg-amber-100 text-amber-900 border-amber-200"
                      : initialData.status === "REJECTED"
                      ? "bg-red-100 text-red-900 border-red-200"
                      : "bg-stone-100 text-stone-800 border-stone-200"
                  )}
                >
                  {initialData.status === "APPROVED"
                    ? "Disetujui Lengkap"
                    : initialData.status === "PENDING_MANAGER"
                    ? "Menunggu Approval Manager"
                    : initialData.status === "PENDING_P2K3"
                    ? "Menunggu Approval P2K3 / Delegate"
                    : initialData.status === "PENDING_SECRETARY"
                    ? "Menunggu Approval Sekretaris P2K3"
                    : initialData.status === "NEEDS_REVISION"
                    ? "Perlu Revisi"
                    : initialData.status === "REJECTED"
                    ? "Ditolak Permanen"
                    : "Selesai"}
                </span>
                <span className="font-mono text-xs font-semibold text-stone-500">
                  {initialData.permitCode}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                {initialData.status === "APPROVED"
                  ? `Izin kerja disahkan oleh ${initialData.manager?.name || "Manager"}${
                      initialData.managerSignedAt
                        ? ` pada ${new Date(initialData.managerSignedAt).toLocaleString("id-ID", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}`
                        : ""
                    }. Tampilan ini berstatus Read-Only.`
                  : "Dokumen formulir izin kerja K3 tersimpan (Mode Read-Only)."}
              </p>
            </div>
          </div>
        </div>
      ) : revision ? (
        <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-xs">
          <div className="flex items-start gap-3">
            <ShieldCheck className="size-5 shrink-0 text-amber-600 mt-0.5" />
            <div className="text-sm">
              <span className="font-semibold block">
                Revisi Izin Kerja {initialData?.permitCode}
              </span>
              <p className="mt-1 text-xs leading-relaxed">
                <strong>Diminta revisi oleh {revision.actorLabel}:</strong> {revision.reason || "-"}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-800">
                Nomor izin dan periode tetap. Setelah dikirim ulang, persetujuan dimulai lagi dari Manager, lalu P2K3/Delegate dan Sekretaris P2K3.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-amber-900 shadow-xs">
          <div className="flex items-start gap-3">
            <ShieldCheck className="size-5 shrink-0 text-brand-strong mt-0.5" />
            <div className="text-sm">
              <span className="font-semibold text-amber-950 block">
                Form Izin Kerja (SAT/FRM/MED/003)
              </span>
              <p className="mt-1 text-xs leading-relaxed text-amber-800">
                Reff: SAT/KEB/MED/001 Kebijakan Persyaratan Kerja Aman (SMK3). Setiap pekerjaan inspeksi & perbaikan non-rutin wajib melengkapi form izin kerja ini.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Bagian 1: Informasi Pokok Pekerjaan */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <span className="grid size-6 place-items-center rounded-full bg-ink text-xs font-bold text-white">
            1
          </span>
          <h2 className="font-semibold text-foreground">Informasi Pokok Pekerjaan</h2>
        </div>

        {/* Periode Masa Berlaku Izin Kerja (Full-Width Highlight Banner) */}
        <div className="mt-4 rounded-xl border border-amber-200/90 bg-amber-50/70 p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <Label className="inline-block leading-normal gap-0 select-text block text-xs sm:text-sm font-bold text-stone-900">
                Periode Masa Berlaku Izin Kerja <span className="text-red-500">*</span>
              </Label>
              <p className="mt-0.5 text-[11px] sm:text-xs text-stone-600">
                Izin kerja berlaku selama 1 bulan kalender penuh untuk seluruh checklist rutin.
              </p>
            </div>
            <span className="shrink-0 rounded-lg bg-amber-100 border border-amber-300 px-3 py-1.5 text-xs sm:text-sm font-bold text-amber-900 shadow-2xs">
              {(() => {
                try {
                  const [y, m] = targetPeriod.split("-").map(Number)
                  const d = new Date(y, m - 1, 1)
                  return d.toLocaleDateString("id-ID", { month: "long", year: "numeric" })
                } catch {
                  return targetPeriod
                }
              })()}
            </span>
          </div>

          {!isReadOnly && !revision && (
            <div className="mt-3 flex items-center gap-2 pt-2.5 border-t border-amber-200/60 flex-wrap">
              <span className="text-[11px] sm:text-xs font-semibold text-stone-700">Pilihan Periode:</span>
              <Button variant="ghost"
                type="button"
                onClick={() => {
                  setTargetPeriod(currentPeriod)
                  setTanggal(today)
                  setTanggalSelesai(lastDayOfWorkPermitPeriod(currentPeriod))
                }}
                className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                  "rounded-lg px-2.5 py-1 text-xs font-bold transition-all border cursor-pointer",
                  targetPeriod === currentPeriod
                    ? "bg-amber-600 text-white border-amber-600 shadow-2xs"
                    : "bg-white text-stone-700 border-stone-300 hover:bg-stone-50"
                )].filter(Boolean).join(" ")}
              >
                Bulan Berjalan ({(() => {
                  try {
                    const [y, m] = currentPeriod.split("-").map(Number)
                    return new Date(y, m - 1, 1).toLocaleDateString("id-ID", { month: "short", year: "numeric" })
                  } catch {
                    return currentPeriod
                  }
                })()})
              </Button>
              <Button variant="ghost"
                type="button"
                onClick={() => {
                  setTargetPeriod(nextPeriod)
                  setTanggal(`${nextPeriod}-01`)
                  setTanggalSelesai(lastDayOfWorkPermitPeriod(nextPeriod))
                }}
                className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                  "rounded-lg px-2.5 py-1 text-xs font-bold transition-all border cursor-pointer",
                  targetPeriod === nextPeriod
                    ? "bg-amber-600 text-white border-amber-600 shadow-2xs"
                    : "bg-white text-stone-700 border-stone-300 hover:bg-stone-50"
                )].filter(Boolean).join(" ")}
              >
                Bulan Depan (H- {(() => {
                  try {
                    const [y, m] = nextPeriod.split("-").map(Number)
                    return new Date(y, m - 1, 1).toLocaleDateString("id-ID", { month: "short", year: "numeric" })
                  } catch {
                    return nextPeriod
                  }
                })()})
              </Button>
            </div>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-semibold text-muted-foreground">
              Kegiatan / Pekerjaan <span className="text-red-500">*</span>
            </Label>
            <Input
              required
              readOnly
              disabled={isReadOnly}
              value={kegiatan}
              placeholder="Contoh: Checklist & Pemeliharaan Panel Listrik"
              className={cn(inputClass, "bg-background text-muted-foreground cursor-not-allowed select-none")}
            />
          </div>

          <div>
            <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-semibold text-muted-foreground">
              PIC / Pengawas SAT <span className="text-red-500">*</span>
            </Label>
            <Input
              required
              readOnly
              disabled={isReadOnly}
              value={picSat}
              placeholder="Nama PIC SAT"
              className={cn(inputClass, "bg-background text-muted-foreground cursor-not-allowed select-none")}
            />
          </div>

          <div>
            <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-semibold text-muted-foreground">
              Lokasi Pekerjaan <span className="text-red-500">*</span>
            </Label>
            <Input
              required
              readOnly={isReadOnly}
              disabled={isReadOnly}
              value={lokasi}
              onChange={(e) => setLokasi(e.target.value)}
              placeholder="Contoh: HEAD OFFICE / Warehouse Balaraja"
              className={inputClass}
            />
          </div>

          <div>
            <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-semibold text-muted-foreground">
              Internal / Rekanan / Kontraktor <span className="text-red-500">*</span>
            </Label>
            <Select
              disabled={isReadOnly}
              value={kontraktor}
              onValueChange={(val) => setKontraktor(val || "Internal")}
            >
              <SelectTrigger
                className={cn(
                  "w-full !h-10 h-10 rounded-xl border border-border px-3 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20 outline-none transition-all font-medium",
                  isReadOnly
                    ? "bg-background text-foreground cursor-not-allowed select-none"
                    : "bg-white text-foreground cursor-pointer"
                )}
              >
                <span className="flex-1 text-left font-medium">
                  {kontraktor || "Pilih"}
                </span>
              </SelectTrigger>
              <SelectContent
                alignItemWithTrigger={false}
                className="rounded-xl border border-border bg-white p-1 shadow-lg"
              >
                <SelectItem
                  value="Internal"
                  className="rounded-lg text-sm font-medium text-foreground hover:bg-brand-soft focus:bg-brand-soft focus:text-brand-strong data-[state=checked]:bg-brand-soft data-[state=checked]:text-brand-strong py-2 px-3 cursor-pointer"
                >
                  Internal
                </SelectItem>
                <SelectItem
                  value="Eksternal"
                  className="rounded-lg text-sm font-medium text-foreground hover:bg-brand-soft focus:bg-brand-soft focus:text-brand-strong data-[state=checked]:bg-brand-soft data-[state=checked]:text-brand-strong py-2 px-3 cursor-pointer"
                >
                  Eksternal
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <fieldset className="min-w-0 space-y-2">
            <legend className="text-sm font-medium">
              Tanggal Pekerjaan
              <span className="text-destructive"> *</span>
            </legend>

            <div className="grid grid-cols-2 gap-2">
              <Field className="min-w-0 gap-1.5">
                <FieldLabel htmlFor="med003-work-date" className="text-xs text-muted-foreground">
                  Tanggal Mulai
                </FieldLabel>
                <SpartaDatePicker
                  id="med003-work-date"
                  value={tanggal}
                  onChange={changeTanggalMulai}
                  required
                  disabled={isReadOnly}
                  readOnly={isReadOnly}
                />
              </Field>
              <Field className="min-w-0 gap-1.5">
                <FieldLabel htmlFor="med003-work-end-date" className="text-xs text-muted-foreground">
                  Tanggal Selesai
                </FieldLabel>
                <SpartaDatePicker
                  id="med003-work-end-date"
                  value={tanggalSelesai}
                  onChange={setTanggalSelesai}
                  required
                  disabled={isReadOnly}
                  readOnly={isReadOnly}
                />
              </Field>
            </div>
          </fieldset>

          <fieldset className="min-w-0 space-y-2">
            <legend className="text-sm font-medium">
              Lama Pekerjaan / Jam
              <span className="text-destructive"> *</span>
            </legend>

            <div className="grid grid-cols-2 gap-2">
              <Field className="min-w-0 gap-1.5">
                <FieldLabel
                  htmlFor="med003-start-time"
                  className="text-xs text-muted-foreground"
                >
                  Jam Mulai
                </FieldLabel>

                <SpartaTimePicker
                  id="med003-start-time"
                  value={jamMulai}
                  onChange={setJamMulai}
                  required
                  disabled={isReadOnly}
                  readOnly={isReadOnly}
                />
              </Field>

              <Field className="min-w-0 gap-1.5">
                <FieldLabel
                  htmlFor="med003-end-time"
                  className="text-xs text-muted-foreground"
                >
                  Jam Selesai
                </FieldLabel>

                <SpartaTimePicker
                  id="med003-end-time"
                  value={jamSelesai}
                  onChange={setJamSelesai}
                  required
                  disabled={isReadOnly}
                  readOnly={isReadOnly}
                />
              </Field>
            </div>
          </fieldset>
        </div>
      </section>

      {/* Bagian 2: Pekerja & Persyaratan Administrasi */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <span className="grid size-6 place-items-center rounded-full bg-ink text-xs font-bold text-white">
            2
          </span>
          <h2 className="font-semibold text-foreground">
            Informasi Pekerja & Persyaratan Administrasi
          </h2>
        </div>

        {/* Daftar Pekerja */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-2">
            <Label className="inline-block leading-normal gap-0 select-text text-xs font-semibold text-muted-foreground">
              Nama Pekerja Pelaksana (Maks. 5 orang)
            </Label>
            {!isReadOnly && workers.length < 5 && (
              <Button variant="ghost"
                type="button"
                onClick={addWorker}
                className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit h-7 px-2.5 rounded-lg border border-border bg-white text-xs font-semibold text-foreground hover:bg-background hover:border-input flex items-center gap-1 transition-colors shadow-xs"
              >
                <Plus className="size-3 text-brand-strong" /> Tambah Pekerja
              </Button>
            )}
          </div>

          <div className="space-y-2.5">
            {workers.map((worker, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="w-5 text-center text-xs font-semibold text-muted-foreground">
                  {idx + 1}.
                </span>
                <Input
                  required
                  readOnly={isReadOnly}
                  disabled={isReadOnly}
                  value={worker}
                  onChange={(e) => updateWorker(idx, e.target.value)}
                  placeholder={`Nama pekerja ke-${idx + 1}`}
                  className={inputClass}
                />
                {!isReadOnly && workers.length > 1 && (
                  <Button variant="ghost"
                    type="button"
                    onClick={() => removeWorker(idx)}
                    className="inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit h-10 w-10 shrink-0 rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 flex items-center justify-center transition-colors"
                    title="Hapus pekerja"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Persyaratan Administrasi */}
        <div className="mt-5 border-t border-border pt-4">
          <Label className="inline-block leading-normal gap-0 select-text mb-2 block text-xs font-semibold text-muted-foreground">
            Persyaratan Kompetensi & Administrasi:
          </Label>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {[
              { id: "sertifikat", label: "Sertifikat Kompetensi" },
              { id: "safetyInduction", label: "Safety Induction" },
              { id: "jsa", label: "Job Safety Analysis (JSA)" },
              {
                id: "mentalPhobia",
                label: "Konfirmasi Kondisi Mental Pekerja (Phobia)",
              },
            ].map((item) => (
              <Label
                key={item.id}
                className={["inline-block leading-normal gap-0 select-text", cn(
                  "flex items-center gap-2.5 rounded-xl border p-2.5 text-xs font-medium transition-colors",
                  isReadOnly ? "cursor-not-allowed opacity-90" : "cursor-pointer",
                  adminReqs[item.id]
                    ? "border-brand bg-brand-soft text-foreground"
                    : "border-border bg-white text-muted-foreground hover:bg-background"
                )].filter(Boolean).join(" ")}
              >
                <input
                  type="checkbox"
                  disabled={isReadOnly}
                  checked={Boolean(adminReqs[item.id])}
                  onChange={() => toggleAdminReq(item.id)}
                  className="size-4 rounded accent-brand disabled:cursor-not-allowed"
                />
                <span>{item.label}</span>
              </Label>
            ))}
          </div>

          <div className="mt-3 flex items-center gap-2">
            <Label className="inline-block leading-normal gap-0 select-text flex items-center gap-2 text-xs font-medium text-muted-foreground shrink-0">
              <input
                type="checkbox"
                disabled={isReadOnly}
                checked={Boolean(adminReqs.lainnya)}
                onChange={() => toggleAdminReq("lainnya")}
                className="size-4 rounded accent-brand disabled:cursor-not-allowed"
              />
              <span>Lainnya:</span>
            </Label>
            <Input
              disabled={isReadOnly || !adminReqs.lainnya}
              readOnly={isReadOnly}
              value={adminLainnyaText}
              onChange={(e) => setAdminLainnyaText(e.target.value)}
              placeholder="Sebutkan persyaratan administrasi lainnya"
              className={cn(
                "h-9 w-full rounded-xl border border-border bg-white px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-brand outline-none disabled:bg-muted disabled:text-muted-foreground",
                isReadOnly && "cursor-not-allowed select-none bg-background text-foreground"
              )}
            />
          </div>
        </div>
      </section>

      {/* Bagian 3: Jenis Pekerjaan Berisiko & APD/APK Khusus */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <span className="grid size-6 place-items-center rounded-full bg-ink text-xs font-bold text-white">
            3
          </span>
          <h2 className="font-semibold text-foreground">
            Jenis Pekerjaan Berisiko (Hot Work, Ketinggian, Listrik, dsb)
          </h2>
        </div>

        <p className="mt-2 text-xs text-muted-foreground">
          {isReadOnly
            ? "Status kategori pekerjaan khusus dan APD/APK yang diverifikasi:"
            : "Aktifkan kategori pekerjaan di bawah ini jika terdapat pekerjaan khusus, dan centang APD/APK yang diwajibkan:"}
        </p>

        <div className="mt-4 space-y-3.5">
          {/* 1. Hot Work */}
          <div className="rounded-xl border border-border bg-white p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="size-4 text-brand-strong" />
                <span className="text-sm font-semibold text-foreground">
                  Hot Work (Kerja Api)
                </span>
              </div>
              <Button variant="ghost"
                type="button"
                disabled={isReadOnly}
                onClick={() => !isReadOnly && setHotWorkActive(!hotWorkActive)}
                className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                  "h-7 px-3 rounded-lg text-xs font-semibold transition-colors shadow-xs",
                  isReadOnly && "cursor-not-allowed opacity-90",
                  hotWorkActive
                    ? "bg-brand text-foreground hover:bg-brand-hover"
                    : "border border-border bg-white text-muted-foreground hover:bg-background hover:text-foreground"
                )].filter(Boolean).join(" ")}
              >
                {hotWorkActive ? "Aktif" : "Tidak Ada"}
              </Button>
            </div>

            {hotWorkActive && (
              <div className="mt-3 border-t border-border pt-3">
                <span className="mb-2 block text-xs font-semibold text-muted-foreground">
                  APD / Peralatan yang Digunakan:
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {[
                    "Lock Out",
                    "Barikade",
                    "Ventilasi",
                    "Welding Cutting Torch",
                    "Acetylene",
                    "Grinding Machine",
                    "Cutting Disk",
                    "Fire Blanket",
                    "Oxygen",
                  ].map((it) => (
                    <Label
                      key={it}
                      className={["inline-block leading-normal gap-0 select-text", cn(
                        "flex items-center gap-2 text-xs text-secondary-foreground",
                        isReadOnly ? "cursor-not-allowed" : "cursor-pointer"
                      )].filter(Boolean).join(" ")}
                    >
                      <input
                        type="checkbox"
                        disabled={isReadOnly}
                        checked={Boolean(hotWorkItems[it])}
                        onChange={(e) =>
                          !isReadOnly &&
                          setHotWorkItems({
                            ...hotWorkItems,
                            [it]: e.target.checked,
                          })
                        }
                        className="size-3.5 rounded accent-brand disabled:cursor-not-allowed"
                      />
                      <span>{it}</span>
                    </Label>
                  ))}
                </div>
                <Input
                  readOnly={isReadOnly}
                  disabled={isReadOnly}
                  value={hotWorkLainnya}
                  onChange={(e) => setHotWorkLainnya(e.target.value)}
                  placeholder="Lainnya (Hot Work)..."
                  className={cn("mt-2.5 h-8 text-xs", inputClass)}
                />
              </div>
            )}
          </div>

          {/* 2. Work Height & Excavation */}
          <div className="rounded-xl border border-border bg-white p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HardHat className="size-4 text-brand-strong" />
                <span className="text-sm font-semibold text-foreground">
                  Work Height & Excavation (Kerja Ketinggian & Galian)
                </span>
              </div>
              <Button variant="ghost"
                type="button"
                disabled={isReadOnly}
                onClick={() => !isReadOnly && setHeightActive(!heightActive)}
                className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                  "h-7 px-3 rounded-lg text-xs font-semibold transition-colors shadow-xs",
                  isReadOnly && "cursor-not-allowed opacity-90",
                  heightActive
                    ? "bg-brand text-foreground hover:bg-brand-hover"
                    : "border border-border bg-white text-muted-foreground hover:bg-background hover:text-foreground"
                )].filter(Boolean).join(" ")}
              >
                {heightActive ? "Aktif" : "Tidak Ada"}
              </Button>
            </div>

            {heightActive && (
              <div className="mt-3 border-t border-border pt-3">
                <span className="mb-2 block text-xs font-semibold text-muted-foreground">
                  APD / Peralatan yang Digunakan:
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {[
                    "Handrail",
                    "Platform/Alas",
                    "Alat Komunikasi",
                    "Scaffolding",
                    "Lampu Penerangan",
                    "Crane",
                    "Safety Line",
                    "Safety Sign",
                    "Safety Net",
                  ].map((it) => (
                    <Label
                      key={it}
                      className={["inline-block leading-normal gap-0 select-text", cn(
                        "flex items-center gap-2 text-xs text-secondary-foreground",
                        isReadOnly ? "cursor-not-allowed" : "cursor-pointer"
                      )].filter(Boolean).join(" ")}
                    >
                      <input
                        type="checkbox"
                        disabled={isReadOnly}
                        checked={Boolean(heightItems[it])}
                        onChange={(e) =>
                          !isReadOnly &&
                          setHeightItems({
                            ...heightItems,
                            [it]: e.target.checked,
                          })
                        }
                        className="size-3.5 rounded accent-brand disabled:cursor-not-allowed"
                      />
                      <span>{it}</span>
                    </Label>
                  ))}
                </div>
                <Input
                  readOnly={isReadOnly}
                  disabled={isReadOnly}
                  value={heightLainnya}
                  onChange={(e) => setHeightLainnya(e.target.value)}
                  placeholder="Lainnya (Ketinggian/Galian)..."
                  className={cn("mt-2.5 h-8 text-xs", inputClass)}
                />
              </div>
            )}
          </div>

          {/* 3. Confined Space */}
          <div className="rounded-xl border border-border bg-white p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="size-4 text-brand-strong" />
                <span className="text-sm font-semibold text-foreground">
                  Confine Space Area (Area Terbatas)
                </span>
              </div>
              <Button variant="ghost"
                type="button"
                disabled={isReadOnly}
                onClick={() => !isReadOnly && setConfineActive(!confineActive)}
                className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                  "h-7 px-3 rounded-lg text-xs font-semibold transition-colors shadow-xs",
                  isReadOnly && "cursor-not-allowed opacity-90",
                  confineActive
                    ? "bg-brand text-foreground hover:bg-brand-hover"
                    : "border border-border bg-white text-muted-foreground hover:bg-background hover:text-foreground"
                )].filter(Boolean).join(" ")}
              >
                {confineActive ? "Aktif" : "Tidak Ada"}
              </Button>
            </div>

            {confineActive && (
              <div className="mt-3 border-t border-border pt-3">
                <span className="mb-2 block text-xs font-semibold text-muted-foreground">
                  APK yang Digunakan:
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {[
                    "Ventilasi Udara",
                    "Proteksi Area",
                    "Oxygen",
                    "Breathing Apparatus",
                    "Log Out",
                  ].map((it) => (
                    <Label
                      key={it}
                      className={["inline-block leading-normal gap-0 select-text", cn(
                        "flex items-center gap-2 text-xs text-secondary-foreground",
                        isReadOnly ? "cursor-not-allowed" : "cursor-pointer"
                      )].filter(Boolean).join(" ")}
                    >
                      <input
                        type="checkbox"
                        disabled={isReadOnly}
                        checked={Boolean(confineItems[it])}
                        onChange={(e) =>
                          !isReadOnly &&
                          setConfineItems({
                            ...confineItems,
                            [it]: e.target.checked,
                          })
                        }
                        className="size-3.5 rounded accent-brand disabled:cursor-not-allowed"
                      />
                      <span>{it}</span>
                    </Label>
                  ))}
                </div>
                <Input
                  readOnly={isReadOnly}
                  disabled={isReadOnly}
                  value={confineLainnya}
                  onChange={(e) => setConfineLainnya(e.target.value)}
                  placeholder="Lainnya (Confined Space)..."
                  className={cn("mt-2.5 h-8 text-xs", inputClass)}
                />
              </div>
            )}
          </div>

          {/* 4. High Voltage Electrical */}
          <div className="rounded-xl border border-border bg-white p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="size-4 text-brand-strong" />
                <span className="text-sm font-semibold text-foreground">
                  High Voltage Electrical (Listrik Tegangan Tinggi)
                </span>
              </div>
              <Button variant="ghost"
                type="button"
                disabled={isReadOnly}
                onClick={() => !isReadOnly && setElectricalActive(!electricalActive)}
                className={["inline-block h-auto shrink gap-0 whitespace-normal rounded-none border-0 bg-transparent p-0 font-normal text-inherit shadow-none hover:bg-transparent hover:text-inherit", cn(
                  "h-7 px-3 rounded-lg text-xs font-semibold transition-colors shadow-xs",
                  isReadOnly && "cursor-not-allowed opacity-90",
                  electricalActive
                    ? "bg-brand text-foreground hover:bg-brand-hover"
                    : "border border-border bg-white text-muted-foreground hover:bg-background hover:text-foreground"
                )].filter(Boolean).join(" ")}
              >
                {electricalActive ? "Aktif" : "Tidak Ada"}
              </Button>
            </div>

            {electricalActive && (
              <div className="mt-3 border-t border-border pt-3">
                <span className="mb-2 block text-xs font-semibold text-muted-foreground">
                  APK yang Digunakan:
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {[
                    "Instalasi Listrik",
                    "Proteksi Terminal",
                    "Proteksi Arus",
                    "Proteksi Tegangan",
                    "Alat Komunikasi",
                    "Ampere Meter",
                    "Lock Out",
                    "Proteksi Area",
                    "Proteksi Panel",
                  ].map((it) => (
                    <Label
                      key={it}
                      className={["inline-block leading-normal gap-0 select-text", cn(
                        "flex items-center gap-2 text-xs text-secondary-foreground",
                        isReadOnly ? "cursor-not-allowed" : "cursor-pointer"
                      )].filter(Boolean).join(" ")}
                    >
                      <input
                        type="checkbox"
                        disabled={isReadOnly}
                        checked={Boolean(electricalItems[it])}
                        onChange={(e) =>
                          !isReadOnly &&
                          setElectricalItems({
                            ...electricalItems,
                            [it]: e.target.checked,
                          })
                        }
                        className="size-3.5 rounded accent-brand disabled:cursor-not-allowed"
                      />
                      <span>{it}</span>
                    </Label>
                  ))}
                </div>
                <Input
                  readOnly={isReadOnly}
                  disabled={isReadOnly}
                  value={electricalLainnya}
                  onChange={(e) => setElectricalLainnya(e.target.value)}
                  placeholder="Lainnya (Tegangan Tinggi)..."
                  className={cn("mt-2.5 h-8 text-xs", inputClass)}
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bagian 4: Standar APD & Fire Protection */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <span className="grid size-6 place-items-center rounded-full bg-ink text-xs font-bold text-white">
            4
          </span>
          <h2 className="font-semibold text-foreground">
            Standar APD & Proteksi Kebakaran (Fire Protection)
          </h2>
        </div>

        {/* APD Grid */}
        <div className="mt-4">
          <Label className="inline-block leading-normal gap-0 select-text mb-2 block text-xs font-semibold text-muted-foreground">
            Alat Pelindung Diri (APD) Wajib:
          </Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { id: "topiHelm", label: "Topi / Helm" },
              { id: "kacamata", label: "Kacamata" },
              { id: "masker", label: "Masker" },
              { id: "faceshield", label: "Faceshield" },
              { id: "weldingFacer", label: "Welding Facer" },
              { id: "apron", label: "Apron" },
              { id: "earPlug", label: "Ear Plug / Muff" },
              { id: "safetyVest", label: "Safety Vest" },
              { id: "sarungBahan", label: "Sarung Tangan Bahan" },
              { id: "sarungKulit", label: "Sarung Tangan Kulit" },
              { id: "sarungKaret", label: "Sarung Tangan Karet" },
              { id: "safetyShoes", label: "Safety Shoes" },
              { id: "weldingGloves", label: "Welding Gloves" },
              { id: "dustMask", label: "Dust Mask" },
              { id: "bodyHarness", label: "Body Harness" },
            ].map((apd) => (
              <Label
                key={apd.id}
                className={["inline-block leading-normal gap-0 select-text", cn(
                  "flex items-center gap-2 rounded-xl border p-2 text-xs font-medium transition-colors",
                  isReadOnly ? "cursor-not-allowed opacity-90" : "cursor-pointer",
                  apdItems[apd.id]
                    ? "border-brand bg-brand-soft text-foreground"
                    : "border-border bg-white text-muted-foreground hover:bg-background"
                )].filter(Boolean).join(" ")}
              >
                <input
                  type="checkbox"
                  disabled={isReadOnly}
                  checked={Boolean(apdItems[apd.id])}
                  onChange={(e) =>
                    !isReadOnly &&
                    setApdItems({ ...apdItems, [apd.id]: e.target.checked })
                  }
                  className="size-3.5 rounded accent-brand disabled:cursor-not-allowed"
                />
                <span className="truncate">{apd.label}</span>
              </Label>
            ))}
          </div>
          <Input
            readOnly={isReadOnly}
            disabled={isReadOnly}
            value={apdLainnya}
            onChange={(e) => setApdLainnya(e.target.value)}
            placeholder="APD lainnya..."
            className={cn("mt-2.5 h-8 text-xs", inputClass)}
          />
        </div>

        {/* Fire Protection Grid */}
        <div className="mt-5 border-t border-border pt-4">
          <Label className="inline-block leading-normal gap-0 select-text mb-2 block text-xs font-semibold text-muted-foreground">
            Peralatan Fire Protection yang Standby:
          </Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              { id: "aparPowder", label: "APAR Dry Chemical Powder" },
              { id: "aparCo2", label: "APAR CO2" },
              { id: "aparFoam", label: "APAR Foam" },
              { id: "air", label: "Air" },
              { id: "pasir", label: "Pasir" },
            ].map((fp) => (
              <Label
                key={fp.id}
                className={["inline-block leading-normal gap-0 select-text", cn(
                  "flex items-center gap-2 rounded-xl border p-2 text-xs font-medium transition-colors",
                  isReadOnly ? "cursor-not-allowed opacity-90" : "cursor-pointer",
                  fireProtectionItems[fp.id]
                    ? "border-brand bg-brand-soft text-foreground"
                    : "border-border bg-white text-muted-foreground hover:bg-background"
                )].filter(Boolean).join(" ")}
              >
                <input
                  type="checkbox"
                  disabled={isReadOnly}
                  checked={Boolean(fireProtectionItems[fp.id])}
                  onChange={(e) =>
                    !isReadOnly &&
                    setFireProtectionItems({
                      ...fireProtectionItems,
                      [fp.id]: e.target.checked,
                    })
                  }
                  className="size-3.5 rounded accent-brand disabled:cursor-not-allowed"
                />
                <span>{fp.label}</span>
              </Label>
            ))}
          </div>
          <Input
            readOnly={isReadOnly}
            disabled={isReadOnly}
            value={fireLainnya}
            onChange={(e) => setFireLainnya(e.target.value)}
            placeholder="Fire protection lainnya..."
            className={cn("mt-2.5 h-8 text-xs", inputClass)}
          />
        </div>
      </section>

      {/* Bagian 5: Pengesahan & Catatan Pasca Pekerjaan */}
      <section className="rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <span className="grid size-6 place-items-center rounded-full bg-ink text-xs font-bold text-white">
            5
          </span>
          <h2 className="font-semibold text-foreground">
            Catatan Pemeriksaan Pasca Pekerjaan & Pengesahan
          </h2>
        </div>

        {initialData?.managerNotes && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950">
            <span className="font-bold block mb-1">Catatan / Arahan Manager:</span>
            <p className="leading-relaxed">{initialData.managerNotes}</p>
          </div>
        )}

        <div className="mt-4">
          <Label className="inline-block leading-normal gap-0 select-text mb-1.5 block text-xs font-semibold text-muted-foreground">
            Catatan Hasil Pemeriksaan Pasca Pekerjaan:
          </Label>
          <Textarea
            rows={3}
            readOnly={isReadOnly}
            disabled={isReadOnly}
            value={catatanPasca}
            onChange={(e) => setCatatanPasca(e.target.value)}
            placeholder="Catatan kondisi area setelah pekerjaan selesai, kebersihan, isolasi, dan keselamatan..."
            className={["field-sizing-fixed min-h-0", cn(
              "w-full rounded-xl border border-border p-3 text-sm resize-y outline-none transition-all",
              isReadOnly
                ? "bg-background text-foreground cursor-not-allowed select-none font-medium"
                : "bg-white text-foreground placeholder:text-muted-foreground focus:border-brand focus:ring-2 focus:ring-brand/20"
            )].filter(Boolean).join(" ")}
          />
        </div>

        <div className="mt-4 rounded-xl bg-background border border-border p-3 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">Alur Persetujuan (Approval):</p>
          <ul className="mt-1 list-disc pl-4 space-y-0.5">
            <li>Pemohon: Branch Engineering Support ({picSat || "ES"})</li>
            <li>Penyetujui 1: Branch Building & Maintenance Manager</li>
            <li>Penyetujui 2: P2K3 / Delegate*</li>
            <li>Penyetujui 3: Sekretaris P2K3</li>
          </ul>
          <p className="mt-2 text-[11px] italic text-muted-foreground">
            * Diisi / disetujui apabila pekerjaan dilakukan di Branch (Office, Warehouse, Depo, Bulky).
          </p>
        </div>
      </section>

      {/* Action Buttons */}
      {isReadOnly ? (
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <Link
            href={historyHref ?? (isFromNonRoutine ? "/dashboard/reports/new" : "/dashboard")}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-stone-900 text-sm font-semibold text-white shadow-sm hover:bg-stone-800 transition-colors"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {historyHref ? "Kembali ke Riwayat" : "Kembali ke Dashboard"}
          </Link>
          <Link
            href="/dashboard/reports/new/work-permit?mode=new"
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white text-xs sm:text-sm font-semibold text-stone-700 hover:bg-stone-50 transition-colors"
          >
            Ajukan Izin Kerja Baru (Jika Berganti Pekerjaan)
          </Link>
        </div>
      ) : (
        <div className="pt-2">
          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-12 md:h-14 w-full bg-brand hover:bg-brand-hover text-foreground font-semibold rounded-xl gap-2 shadow-sm text-sm md:text-base cursor-pointer"
          >
            {isSubmitting ? (
              "Menyimpan Izin Kerja..."
            ) : revision ? (
              <>
                Kirim Ulang Izin Kerja <ArrowRight className="size-4" />
              </>
            ) : (
              <>
                Simpan & Lanjut ke Pilih Area <ArrowRight className="size-4" />
              </>
            )}
          </Button>
        </div>
      )}
    </form>
  )
}
