import { test } from "node:test"
import assert from "node:assert/strict"

import {
  managerDashboardSearch,
  managerPeriodLabel,
  managerPeriodStart,
  parseManagerDashboardQuery,
} from "./manager-dashboard-query"

test("parses area and period, falling back to defaults for unknown values", () => {
  assert.deepEqual(parseManagerDashboardQuery({}), { area: "ALL", period: "YTD" })
  assert.deepEqual(parseManagerDashboardQuery({ area: "OFFICE", period: "MONTHLY" }), { area: "OFFICE", period: "MONTHLY" })
  assert.deepEqual(parseManagerDashboardQuery({ area: ["WAREHOUSE"], period: "QUARTERLY" }), { area: "WAREHOUSE", period: "QUARTERLY" })
  assert.deepEqual(parseManagerDashboardQuery({ area: "office", period: "WEEKLY" }), { area: "ALL", period: "YTD" })
})

test("search string omits defaults and keeps view=manager", () => {
  assert.equal(managerDashboardSearch({ area: "ALL", period: "YTD" }), "")
  assert.equal(managerDashboardSearch({ area: "OFFICE", period: "MONTHLY" }), "?area=OFFICE&period=MONTHLY")
  assert.equal(managerDashboardSearch({ area: "ALL", period: "QUARTERLY" }, "manager"), "?view=manager&period=QUARTERLY")
  assert.equal(managerDashboardSearch({ area: "ALL", period: "YTD" }, "other"), "")
})

test("period start is 00:00 WIB of the current WIB month, quarter or year", () => {
  // 2026-12-04 10:00 WIB
  const now = new Date("2026-12-04T03:00:00Z")
  assert.equal(managerPeriodStart("MONTHLY", now).toISOString(), "2026-11-30T17:00:00.000Z")
  assert.equal(managerPeriodStart("QUARTERLY", now).toISOString(), "2026-09-30T17:00:00.000Z")
  assert.equal(managerPeriodStart("YTD", now).toISOString(), "2025-12-31T17:00:00.000Z")
})

test("period start follows the WIB date, not the UTC date", () => {
  // 2027-01-01 03:00 WIB is still 2026-12-31 in UTC.
  const now = new Date("2026-12-31T20:00:00Z")
  assert.equal(managerPeriodStart("MONTHLY", now).toISOString(), "2026-12-31T17:00:00.000Z")
  assert.equal(managerPeriodStart("QUARTERLY", now).toISOString(), "2026-12-31T17:00:00.000Z")
  assert.equal(managerPeriodStart("YTD", now).toISOString(), "2026-12-31T17:00:00.000Z")
  // 2026-04-01 00:30 WIB starts Q2.
  assert.equal(managerPeriodStart("QUARTERLY", new Date("2026-03-31T17:30:00Z")).toISOString(), "2026-03-31T17:00:00.000Z")
})

test("period label names the active WIB period", () => {
  const now = new Date("2026-12-04T03:00:00Z")
  assert.equal(managerPeriodLabel("MONTHLY", now), "bulan ini (Desember 2026)")
  assert.equal(managerPeriodLabel("QUARTERLY", now), "kuartal ini (Q4 2026)")
  assert.equal(managerPeriodLabel("YTD", now), "tahun ini (2026)")
})

test("summary shows report-based equipment/room split and the active period", async () => {
  const { mapRealStatsToDashboardData } = await import("./manager-dashboard-types")
  const data = mapRealStatsToDashboardData({
    areaFilter: "OFFICE",
    period: "MONTHLY",
    periodLabel: "bulan ini (Desember 2026)",
    technicianTotal: 3,
    equipmentReportCount: 4,
    roomReportCount: 6,
    totalReports: 10,
    activeReportsCount: 2,
    completedCount: 5,
    rejectedCount: 1,
    draftCount: 0,
    completionPercentage: 50,
    statusCounts: { PENDING_COORD: 2 },
    categoryCounts: {},
  })
  assert.equal(data.period, "MONTHLY")
  assert.equal(data.overview.equipmentReports, 4)
  assert.equal(data.overview.roomReports, 6)
  assert.equal(data.overview.reportSubDescription, "Laporan dibuat bulan ini (Desember 2026)")
  assert.equal(data.overview.completionSubDescription, "Selesai dari laporan dibuat bulan ini (Desember 2026)")
})
