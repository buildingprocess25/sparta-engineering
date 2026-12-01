import { daysInMonth, monthKey, shiftMonth, wibCalendar, wibEndOfDay } from "@/lib/wib-time"

/**
 * V14.6O: which ChecklistTask rows must exist for a PIC assignment, in WIB.
 * Kalendar CEKLIST: Weekly 1–4 end on day 7/14/21/28; Monthly ends on the last day of the month;
 * Quarterly/Semester end on the last day of their final month.
 * Current and previous periods are scheduled so a missed week/month is recorded (and counted
 * as Terlewat) even when the BES did not open the app. Weeks that have not started are not created,
 * and nothing due before the assignment existed is created.
 */
export type SchedulablePeriod = "WEEKLY" | "MONTHLY" | "QUARTERLY" | "SEMESTER"
export type SchedulableAssignment = { id: string; period: SchedulablePeriod; createdAt: Date }
export type PlannedTask = { assignmentId: string; periodKey: string; targetDate: Date }

const WEEK_END_DAYS = [7, 14, 21, 28] as const

function weeklyTasks(year: number, month: number, uptoWeek: number) {
  return WEEK_END_DAYS.slice(0, uptoWeek).map((endDay, index) => ({
    periodKey: `${monthKey(year, month)}-W${index + 1}`,
    targetDate: wibEndOfDay(year, month, endDay),
  }))
}

function monthlyTask(year: number, month: number) {
  return { periodKey: monthKey(year, month), targetDate: wibEndOfDay(year, month, daysInMonth(year, month)) }
}

function spanTask(year: number, index: number, months: 3 | 6, label: "Q" | "S") {
  const lastMonth = index * months
  return { periodKey: `${year}-${label}${index}`, targetDate: wibEndOfDay(year, lastMonth, daysInMonth(year, lastMonth)) }
}

function periodTasks(period: SchedulablePeriod, now: Date) {
  const { year, month, day } = wibCalendar(now)
  const previous = shiftMonth(year, month, -1)
  switch (period) {
    case "WEEKLY": {
      // Days 29–31 belong to Monthly only, so Weekly 4 stays the active week.
      const activeWeek = Math.min(Math.floor((day - 1) / 7), 3) + 1
      return [...weeklyTasks(previous.year, previous.month, 4), ...weeklyTasks(year, month, activeWeek)]
    }
    case "MONTHLY":
      return [monthlyTask(previous.year, previous.month), monthlyTask(year, month)]
    case "QUARTERLY": {
      const quarter = Math.floor((month - 1) / 3) + 1
      const prev = quarter === 1 ? { year: year - 1, index: 4 } : { year, index: quarter - 1 }
      return [spanTask(prev.year, prev.index, 3, "Q"), spanTask(year, quarter, 3, "Q")]
    }
    case "SEMESTER": {
      const semester = month <= 6 ? 1 : 2
      const prev = semester === 1 ? { year: year - 1, index: 2 } : { year, index: 1 }
      return [spanTask(prev.year, prev.index, 6, "S"), spanTask(year, semester, 6, "S")]
    }
  }
}

export function planChecklistTasks(assignments: readonly SchedulableAssignment[], now: Date = new Date()): PlannedTask[] {
  return assignments.flatMap((assignment) =>
    periodTasks(assignment.period, now)
      .filter((task) => task.targetDate.getTime() >= assignment.createdAt.getTime())
      .map((task) => ({ assignmentId: assignment.id, ...task })),
  )
}
