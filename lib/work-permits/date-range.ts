/** Work permit date range: `workDate` = start (unchanged), `workEndDate` = end (null on legacy permits). */

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const dayFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })

function toDate(value: Date | string | null | undefined) {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isFinite(date.getTime()) ? date : null
}

/** Last calendar day of a `YYYY-MM` period, as `YYYY-MM-DD` (default end date of a monthly permit). */
export function lastDayOfWorkPermitPeriod(period: string) {
  const [year, month] = period.split("-").map(Number)
  if (!year || !month) return ""
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
}

/** "1 Desember 2026" or "1 Desember 2026 – 5 Desember 2026"; legacy permits show one date. */
export function formatWorkPermitDateRange(start: Date | string, end?: Date | string | null) {
  const from = toDate(start)
  if (!from) return "-"
  const to = toDate(end)
  const first = dayFormatter.format(from)
  if (!to || to.toISOString().slice(0, 10) === from.toISOString().slice(0, 10)) return first
  return `${first} – ${dayFormatter.format(to)}`
}

/**
 * Server rule for the end date. Missing → same as the start date (older clients).
 * Must be a real calendar date, not before the start, and inside the permit period month.
 */
export function resolveWorkPermitEndDate(startDate: Date, endDate: string | undefined, period: string) {
  if (!endDate) return { ok: true as const, date: startDate }
  if (!DATE_PATTERN.test(endDate)) return { ok: false as const, error: "Tanggal selesai pekerjaan tidak valid." }
  const date = new Date(`${endDate}T00:00:00.000Z`)
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== endDate) {
    return { ok: false as const, error: "Tanggal selesai pekerjaan tidak valid." }
  }
  if (date.getTime() < startDate.getTime()) {
    return { ok: false as const, error: "Tanggal selesai tidak boleh sebelum tanggal mulai pekerjaan." }
  }
  if (endDate.slice(0, 7) !== period) {
    return { ok: false as const, error: "Tanggal selesai harus berada di bulan periode izin kerja." }
  }
  return { ok: true as const, date }
}
