import { ChecklistPeriod, TaskStatus } from "@/generated/prisma"
import { getChecklistFormConfig } from "@/lib/checklist-config"
import { getCurrentPeriodKey } from "@/lib/date-utils"
import { getPrisma } from "@/lib/prisma"
import { planChecklistTasks } from "./task-schedule"

export type UserTodoTaskItem = {
  id: string
  assignmentId: string
  targetDate: Date
  periodKey: string
  status: TaskStatus
  formCode: string
  formSlug: string | null
  period: ChecklistPeriod
  completedAt: Date | null
  objectName: string
  objectType: "EQUIPMENT" | "ROOM"
  unitNo?: number
  branchName?: string
  areaName?: string | null
  reportCode?: string | null
}

export type UserTodoSummary = {
  total: number
  pending: number
  completed: number
  overdue: number
  tasks: UserTodoTaskItem[]
}

export async function getUserTodoTasks(
  userNik: string,
  referenceDate: Date = new Date(),
): Promise<UserTodoSummary> {
  const prisma = getPrisma()
  const currentMonthKey = getCurrentPeriodKey("MONTHLY", referenceDate)

  // 1. Ambil seluruh penugasan PIC
  const assignments = await prisma.picAssignment.findMany({
    where: {
      userNik,
      isActive: true,
    },
    select: { id: true, period: true, createdAt: true },
  })

  if (assignments.length === 0) {
    return { total: 0, pending: 0, completed: 0, overdue: 0, tasks: [] }
  }

  // 2. V14.6O: record every task of the current and previous period (WIB) in one query, so missed
  // weeks/months exist and count as Terlewat even without a dashboard visit in that period.
  await prisma.checklistTask.createMany({
    data: planChecklistTasks(assignments, referenceDate).map((task) => ({ ...task, status: TaskStatus.PENDING })),
    skipDuplicates: true,
  })

  const currentQuarterKey = getCurrentPeriodKey("QUARTERLY", referenceDate)
  const currentSemesterKey = getCurrentPeriodKey("SEMESTER", referenceDate)

  // 4. Query seluruh tugas user untuk bulan/triwulan/semester aktif ini
  const rawTasks = await prisma.checklistTask.findMany({
    where: {
      assignment: {
        userNik,
      },
      OR: [
        { periodKey: { startsWith: currentMonthKey } },
        { periodKey: currentQuarterKey },
        { periodKey: currentSemesterKey },
        // V14.6G.4: a past task reopened by a permanent rejection stays visible until its
        // replacement report is submitted.
        {
          status: TaskStatus.PENDING,
          report: { is: { OR: [{ status: "REJECTED" }, { status: "DRAFT", replacesReportId: { not: null } }] } },
        },
      ],
    },
    include: {
      assignment: {
        include: {
          equipment: { include: { area: true, room: { include: { area: true } } } },
          room: { include: { area: true } },
        },
      },
      report: {
        select: {
          reportCode: true,
        },
      },
    },
    orderBy: [
      { status: "asc" },
      { targetDate: "asc" },
    ],
  })

  const now = new Date()

  // 5. Format dan mapping item
  const formattedTasks: UserTodoTaskItem[] = rawTasks.map((t) => {
    const isOverdue = t.status === TaskStatus.PENDING && t.targetDate < now
    const status = isOverdue ? TaskStatus.OVERDUE : t.status

    const equip = t.assignment.equipment
    const room = t.assignment.room

    let objectName = "Objek Checklist"
    let objectType: "EQUIPMENT" | "ROOM" = "EQUIPMENT"

    if (equip) {
      objectName = `${equip.name} ${equip.unitNo ? `Unit ${equip.unitNo}` : ""}`.trim()
      objectType = "EQUIPMENT"
    } else if (room) {
      objectName = room.name
      objectType = "ROOM"
    }

    return {
      id: t.id,
      assignmentId: t.assignmentId,
      targetDate: t.targetDate,
      periodKey: t.periodKey,
      status,
      formCode: t.assignment.formCode,
      formSlug: getChecklistFormConfig(t.assignment.formCode)?.id ?? null,
      period: t.assignment.period,
      completedAt: t.completedAt,
      objectName,
      objectType,
      unitNo: equip?.unitNo,
      branchName: equip?.branchName,
      areaName: room?.area?.name ?? equip?.room?.area?.name ?? equip?.area?.name ?? null,
      reportCode: t.report?.reportCode || null,
    }
  })

  const pending = formattedTasks.filter((t) => t.status === TaskStatus.PENDING).length
  const overdue = formattedTasks.filter((t) => t.status === TaskStatus.OVERDUE).length
  const completed = formattedTasks.filter((t) => t.status === TaskStatus.COMPLETED).length

  return {
    total: formattedTasks.length,
    pending,
    completed,
    overdue,
    tasks: formattedTasks,
  }
}
