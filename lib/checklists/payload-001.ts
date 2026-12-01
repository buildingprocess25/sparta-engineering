export type FrmTsm001RunningLog = {
  operationalType: "Pemanasan" | "Pemadaman" | "Test ATS"
  timeStart: string
  timeOff: string
  hourMeterStart: string
  hourMeterOff: string
  chargerAlternatorVolt: string
  frequencyHz: string
  oilPressureKpa: string
  voltage3Phase: {
    rs: string
    st: string
    tr: string
  }
  voltageSinglePhase: {
    rn: string
    sn: string
    tn: string
  }
  loadAmpere: {
    r: string
    s: string
    t: string
  }
  fuelConsumptionLiter: string
}

export type FrmTsm001AtsTest = {
  testDate: string
  systemAtsStatus: "OK" | "NOK"
  voltageBatteryCharge: string
  voltageBatteryLoadStart: string
  transferDurationMinutes: string
  photos?: Array<{ fileId: string; url: string }>
  handler?: "BES" | "EKSTERNAL"
  repairForm?: string
  repairFormName?: string
  notes?: string
}

export type FrmTsm001Payload = {
  formCode: "FRM_TSM_001" | "FRM_TSM_001_REPAIR"
  formName: string
  areaCode: string
  period: "MONTHLY" | "WEEKLY"
  periodKey: string
  branch: string
  merk: string
  kva: string
  bulan: string
  runningLog: FrmTsm001RunningLog
  atsTest: FrmTsm001AtsTest
  catatanKeterangan: string
}

/** V14.6J: SOP limit for the PLN -> genset load transfer during the ATS test. */
export const ATS_TRANSFER_MAX_MINUTES = 5

const DURATION_PART = /(\d+(?:[.,]\d+)?)\s*(jam|j\b|menit|mnt|min|m\b|detik|dtk|det|sec|s\b)?/g

/**
 * Read an ATS transfer duration as minutes. New entries are plain numbers ("0,5");
 * legacy free text such as "15 Detik", "1 Menit" or "1 menit 30 detik" is converted.
 */
export function parseAtsTransferMinutes(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : null
  if (typeof value !== "string") return null
  const text = value.trim().toLowerCase()
  if (!text) return null
  let total = 0
  let found = false
  for (const [, amount, unit] of text.matchAll(DURATION_PART)) {
    const n = Number(amount.replace(",", "."))
    if (!Number.isFinite(n)) continue
    found = true
    if (unit && /^(detik|dtk|det|sec|s)$/.test(unit)) total += n / 60
    else if (unit && /^(jam|j)$/.test(unit)) total += n * 60
    else total += n
  }
  return found ? total : null
}

/** True when the stored value is the numeric-minutes format required for new entries. */
export function isNumericAtsTransfer(value: string) {
  return /^\d+(?:[.,]\d+)?$/.test(value.trim())
}

export function atsTransferExceedsSop(value: unknown) {
  const minutes = parseAtsTransferMinutes(value)
  return minutes !== null && minutes > ATS_TRANSFER_MAX_MINUTES
}

/** Format minutes the Indonesian way ("0,5"), trimming float noise from legacy seconds. */
export function formatAtsMinutes(minutes: number) {
  return String(Math.round(minutes * 100) / 100).replace(".", ",")
}

/** Legacy text durations become numeric minutes so a revision can be resubmitted. */
export function normalizeAtsTransferInput(value: string | undefined) {
  if (!value || isNumericAtsTransfer(value)) return value ?? ""
  const minutes = parseAtsTransferMinutes(value)
  return minutes === null ? "" : formatAtsMinutes(minutes)
}

export type FrmTsm001ValidationResult = {
  valid: boolean
  errors: string[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

export function isFrmTsm001Payload(value: unknown): value is FrmTsm001Payload {
  if (!isRecord(value)) return false

  return (
    (value.formCode === "FRM_TSM_001" || value.formCode === "FRM_TSM_001_REPAIR") &&
    typeof value.formName === "string" &&
    typeof value.areaCode === "string" &&
    (value.period === "MONTHLY" || value.period === "WEEKLY") &&
    typeof value.periodKey === "string" &&
    isRecord(value.runningLog) &&
    isRecord(value.atsTest)
  )
}

export function validateFrmTsm001Payload(
  payload: unknown
): FrmTsm001ValidationResult {
  if (!isFrmTsm001Payload(payload)) {
    return { valid: false, errors: ["Payload form FRM_TSM_001 tidak valid."] }
  }

  const errors: string[] = []

  if (!payload.merk || !payload.merk.trim()) {
    errors.push("Merk Genset wajib diisi.")
  }

  if (!payload.kva || !payload.kva.trim()) {
    errors.push("Kapasitas KVA wajib diisi.")
  }

  const duration = typeof payload.atsTest.transferDurationMinutes === "string" ? payload.atsTest.transferDurationMinutes : ""
  if (duration.trim() && !isNumericAtsTransfer(duration)) {
    errors.push("Durasi perpindahan beban ATS wajib diisi angka menit (contoh: 0,5 untuk 30 detik).")
  }

  // If ATS test is NOK, validate handler and photos
  if (payload.atsTest.systemAtsStatus === "NOK") {
    if (!payload.atsTest.handler) {
      errors.push("Penanggung jawab (Handler) wajib dipilih saat ATS berstatus NOK.")
    }
    if (!payload.atsTest.photos || payload.atsTest.photos.length === 0) {
      errors.push("Foto bukti temuan wajib dilampirkan saat ATS berstatus NOK.")
    }
  }

  return { valid: errors.length === 0, errors }
}
