import { wibCalendar } from "./wib-time"

/** V14.6O: periods follow the WIB calendar, not the server clock (UTC on Vercel/Docker). */
export function getCurrentPeriodKey(
  period: "WEEKLY" | "MONTHLY" | "QUARTERLY" | "SEMESTER",
  date: Date = new Date(),
): string {
  const { year, month, day } = wibCalendar(date)

  if (period === "MONTHLY") {
    return `${year}-${String(month).padStart(2, "0")}`
  }

  if (period === "QUARTERLY") {
    return `${year}-Q${Math.floor((month - 1) / 3) + 1}`
  }

  if (period === "SEMESTER") {
    return `${year}-S${month <= 6 ? 1 : 2}`
  }

  // WEEKLY (ISO 8601 week number)
  const d = new Date(Date.UTC(year, month - 1, day))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  const weekString = String(weekNo).padStart(2, "0")

  return `${year}-W${weekString}`
}


// ChecklistTask weekly periods use YYYY-MM-Wn, while the manual route uses ISO weeks.
export function getScheduledChecklistWeek(periodKey: string) {
  return periodKey.match(/^\d{4}-(?:0[1-9]|1[0-2])-W([1-4])$/)?.[1] as "1" | "2" | "3" | "4" | undefined
}
