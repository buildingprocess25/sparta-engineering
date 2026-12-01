/**
 * V14.6O: one WIB (Asia/Jakarta, UTC+7, no DST) calendar for server-side period logic.
 * Servers run in UTC (Vercel, Docker), so `getMonth()`/`new Date(y, m, d)` must not be used
 * for periods, task targets or printed dates.
 */
const WIB_OFFSET_HOURS = 7

const calendarParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

export type WibCalendarDate = { year: number; month: number; day: number }

/** Calendar date in WIB; `month` is 1–12. */
export function wibCalendar(date: Date = new Date()): WibCalendarDate {
  const parts = calendarParts.formatToParts(date)
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return { year: part("year"), month: part("month"), day: part("day") }
}

/** 23:59:59 WIB on the given calendar day (month 1–12; day may be 0 = last day of previous month). */
export function wibEndOfDay(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, 23 - WIB_OFFSET_HOURS, 59, 59))
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/** `YYYY-MM` of the month `offset` months away from (year, month). */
export function shiftMonth(year: number, month: number, offset: number): { year: number; month: number } {
  const shifted = new Date(Date.UTC(year, month - 1 + offset, 1))
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1 }
}

export function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`
}
