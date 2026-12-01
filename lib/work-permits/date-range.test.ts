import assert from "node:assert/strict"
import { test } from "node:test"
import { formatWorkPermitDateRange, lastDayOfWorkPermitPeriod, resolveWorkPermitEndDate } from "./date-range"

const start = new Date("2026-12-01T00:00:00.000Z")

test("work permit end date: missing means one day, otherwise not before start and inside the period", () => {
  assert.equal(resolveWorkPermitEndDate(start, undefined, "2026-12").ok, true)
  const same = resolveWorkPermitEndDate(start, undefined, "2026-12")
  assert.equal(same.ok && same.date.toISOString(), start.toISOString())

  const range = resolveWorkPermitEndDate(start, "2026-12-05", "2026-12")
  assert.equal(range.ok && range.date.toISOString().slice(0, 10), "2026-12-05")

  assert.equal(resolveWorkPermitEndDate(start, "2026-11-30", "2026-12").ok, false) // before start
  assert.equal(resolveWorkPermitEndDate(start, "2027-01-02", "2026-12").ok, false) // outside the permit month
  assert.equal(resolveWorkPermitEndDate(start, "2026-02-30", "2026-02").ok, false) // not a calendar date
  assert.equal(resolveWorkPermitEndDate(start, "5-12-2026", "2026-12").ok, false)
})

test("a monthly permit defaults to the last day of its period", () => {
  assert.equal(lastDayOfWorkPermitPeriod("2026-12"), "2026-12-31")
  assert.equal(lastDayOfWorkPermitPeriod("2027-02"), "2027-02-28")
  assert.equal(lastDayOfWorkPermitPeriod("2028-02"), "2028-02-29")
  assert.equal(lastDayOfWorkPermitPeriod("invalid"), "")
})

test("work permit dates display as a range, legacy permits as one date", () => {
  assert.equal(formatWorkPermitDateRange(start, null), "1 Desember 2026")
  assert.equal(formatWorkPermitDateRange(start, start), "1 Desember 2026")
  assert.equal(formatWorkPermitDateRange("2026-12-01T00:00:00.000Z", "2026-12-05T00:00:00.000Z"), "1 Desember 2026 – 5 Desember 2026")
})
