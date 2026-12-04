import type { AreaFilter, PeriodFilter } from "@/components/manager-dashboard/mock-data"
import { wibCalendar } from "./wib-time"

/**
 * Manager dashboard summary filters (docs/02_Features/ManagerDashboard/00_Spec.md,
 * "Filter Area & Periode Ringkasan"). Filters live in the URL and are applied on the server.
 */
export type ManagerDashboardQuery = { area: AreaFilter; period: PeriodFilter }

const one = (value: unknown) => (Array.isArray(value) ? value[0] : value)
const WIB_OFFSET_HOURS = 7
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]

export function parseManagerDashboardQuery(params: Record<string, string | string[] | undefined> = {}): ManagerDashboardQuery {
  const area = one(params.area)
  const period = one(params.period)
  return {
    area: area === "OFFICE" || area === "WAREHOUSE" ? area : "ALL",
    period: period === "MONTHLY" || period === "QUARTERLY" ? period : "YTD",
  }
}

/** Query string for the dashboard, omitting defaults; keeps `view=manager` when it was requested. */
export function managerDashboardSearch(query: ManagerDashboardQuery, view?: string): string {
  const params = new URLSearchParams()
  if (view === "manager") params.set("view", view)
  if (query.area !== "ALL") params.set("area", query.area)
  if (query.period !== "YTD") params.set("period", query.period)
  const text = params.toString()
  return text ? `?${text}` : ""
}

/** 00:00 WIB on the first day of the current WIB month, quarter or year. */
export function managerPeriodStart(period: PeriodFilter, now: Date = new Date()): Date {
  const { year, month } = wibCalendar(now)
  const startMonth = period === "MONTHLY" ? month : period === "QUARTERLY" ? Math.floor((month - 1) / 3) * 3 + 1 : 1
  return new Date(Date.UTC(year, startMonth - 1, 1, -WIB_OFFSET_HOURS))
}

/** Human label of the active period, e.g. "bulan ini (Desember 2026)". */
export function managerPeriodLabel(period: PeriodFilter, now: Date = new Date()): string {
  const { year, month } = wibCalendar(now)
  if (period === "MONTHLY") return `bulan ini (${MONTHS[month - 1]} ${year})`
  if (period === "QUARTERLY") return `kuartal ini (Q${Math.floor((month - 1) / 3) + 1} ${year})`
  return `tahun ini (${year})`
}
