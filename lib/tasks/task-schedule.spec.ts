import assert from "node:assert/strict"
import { test } from "node:test"
import { getCurrentPeriodKey } from "@/lib/date-utils"
import { planChecklistTasks } from "./task-schedule"

const longAgo = new Date("2025-01-01T00:00:00Z")
const keys = (period: "WEEKLY" | "MONTHLY" | "QUARTERLY" | "SEMESTER", now: Date, createdAt = longAgo) =>
  planChecklistTasks([{ id: "a1", period, createdAt }], now).map((task) => task.periodKey)

test("V14.6O periods follow WIB: 1 Dec 05:00 WIB is already December on a UTC server", () => {
  const dec1EarlyWib = new Date("2026-11-30T22:00:00Z") // 1 Dec 05:00 WIB
  assert.equal(getCurrentPeriodKey("MONTHLY", dec1EarlyWib), "2026-12")
  assert.equal(getCurrentPeriodKey("QUARTERLY", dec1EarlyWib), "2026-Q4")
  assert.equal(getCurrentPeriodKey("SEMESTER", new Date("2026-06-30T18:00:00Z")), "2026-S2") // 1 Jul 01:00 WIB
})

test("V14.6O weekly tasks: every past week of this month and all four of last month, not future weeks", () => {
  const dec16 = new Date("2026-12-16T03:00:00Z")
  assert.deepEqual(keys("WEEKLY", dec16), [
    "2026-11-W1", "2026-11-W2", "2026-11-W3", "2026-11-W4", "2026-12-W1", "2026-12-W2", "2026-12-W3",
  ])
  // Days 29–31 keep Weekly 4 as the active week.
  assert.equal(keys("WEEKLY", new Date("2026-12-30T03:00:00Z")).at(-1), "2026-12-W4")
})

test("V14.6O monthly/quarterly/semester tasks: current and previous period, with WIB end-of-day targets", () => {
  const jan5 = new Date("2027-01-05T03:00:00Z")
  assert.deepEqual(keys("MONTHLY", jan5), ["2026-12", "2027-01"])
  assert.deepEqual(keys("QUARTERLY", jan5), ["2026-Q4", "2027-Q1"])
  assert.deepEqual(keys("SEMESTER", jan5), ["2026-S2", "2027-S1"])
  const [december] = planChecklistTasks([{ id: "a1", period: "MONTHLY", createdAt: longAgo }], jan5)
  assert.equal(december.targetDate.toISOString(), "2026-12-31T16:59:59.000Z") // 31 Dec 23:59:59 WIB
  const [, , week3] = planChecklistTasks([{ id: "a1", period: "WEEKLY", createdAt: longAgo }], jan5)
  assert.equal(week3.targetDate.toISOString(), "2026-12-21T16:59:59.000Z")
})

test("V14.6O nothing due before the assignment existed is created", () => {
  const assignedDec10 = new Date("2026-12-10T02:00:00Z")
  assert.deepEqual(keys("WEEKLY", new Date("2026-12-16T03:00:00Z"), assignedDec10), ["2026-12-W2", "2026-12-W3"])
  assert.deepEqual(keys("MONTHLY", new Date("2026-12-16T03:00:00Z"), assignedDec10), ["2026-12"])
})
