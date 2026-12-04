import { getPrisma } from "@/lib/prisma"
import type { AreaFilter } from "@/components/manager-dashboard/mock-data"
import { managerPeriodLabel, managerPeriodStart, type ManagerDashboardQuery } from "./manager-dashboard-query"
export type { RealReportItem } from "./manager-dashboard-types"
export { mapRealStatsToDashboardData } from "./manager-dashboard-types"
import type { RealReportItem } from "./manager-dashboard-types"
import type { Prisma } from "@/generated/prisma"
import { AWAITING_WORK_STATUSES } from "@/lib/reports/report-status-groups"
import { REPAIR_TANPA_BIAYA, REPAIR_TANPA_BIAYA_LABEL } from "@/lib/reports/checklist-follow-up"

export async function getDashboardReportScope(userId: unknown): Promise<Prisma.ChecklistReportWhereInput> {
  const user = typeof userId === "string" ? await getPrisma().user.findUnique({
    where: { NIK: userId }, select: { role: true, branchName: true },
  }) : null
  if (user?.role === "ADMIN_HO" || user?.role === "SUPER_ADMIN") return {}
  if (user?.branchName.trim()) {
    const author = { branchName: { equals: user.branchName, mode: "insensitive" as const } }
    if (user.role === "REQUESTER") return {
      author,
      OR: [
        { status: "PENDING_REQUESTER" },
        { status: "COMPLETED", approvalHistory: { array_contains: [{ role: "REQUESTER", decision: "approve" }] } },
      ],
    }
    if (user.role === "COORD" || user.role === "MANAGER") return { author }
  }
  return { id: { in: [] } }
}

const reportAuthor = { select: { NIK: true, name: true, email: true, branchName: true, role: true } } as const

const QUEUE_STATUSES = ["PENDING_COORD", "PENDING_MANAGER", "PENDING_REQUESTER", "NEEDS_REVISION"] as const

/** Area filter for reports inside the viewer's scope. */
export function managerAreaWhere(reportScope: Prisma.ChecklistReportWhereInput, area: AreaFilter): Prisma.ChecklistReportWhereInput {
  return area === "ALL" ? reportScope : { AND: [reportScope, { area: { type: area } }] }
}

/**
 * Manager summary (ManagerDashboard spec, "Filter Area & Periode Ringkasan"): work results count
 * reports created in the WIB period; queues (approval, revision, SLA) always count every waiting report.
 */
export async function getRealDashboardStats(
  reportScope: Prisma.ChecklistReportWhereInput,
  query: ManagerDashboardQuery,
  now: Date = new Date(),
) {
  const prisma = getPrisma()
  const areaWhere = managerAreaWhere(reportScope, query.area)
  const periodWhere: Prisma.ChecklistReportWhereInput = {
    AND: [areaWhere, { createdAt: { gte: managerPeriodStart(query.period, now) } }],
  }

  const [technicianTotal, totalReports, equipmentReportCount, periodStatusGroup, queueStatusGroup, queueCategoryGroup, repairCompletedCount] =
    await Promise.all([
      prisma.user.count({ where: { role: "ES" } }),
      prisma.checklistReport.count({ where: periodWhere }),
      prisma.checklistReport.count({ where: { AND: [periodWhere, { equipmentId: { not: null } }] } }),
      prisma.checklistReport.groupBy({ by: ["status"], _count: true, where: periodWhere }),
      prisma.checklistReport.groupBy({
        by: ["status"],
        _count: true,
        where: { AND: [areaWhere, { status: { in: [...QUEUE_STATUSES] } }] },
      }),
      prisma.checklistReport.groupBy({
        by: ["category"],
        _count: true,
        where: { AND: [areaWhere, { status: { in: ["PENDING_COORD", "PENDING_MANAGER", "PENDING_REQUESTER"] } }] },
      }),
      // V14.6H: COMPLETED with a recorded FINISH_WORK = repair finished; otherwise checklist final only.
      // V14.6D: an approved "Repair Tanpa Biaya" (Coord → Manager, no work order) is also a finished repair.
      prisma.checklistReport.count({
        where: {
          AND: [periodWhere, { status: "COMPLETED" }, {
            OR: [
              { executionHistory: { array_contains: [{ action: "FINISH_WORK" }] } },
              { checklistPayload: { path: ["items"], array_contains: [{ repairForm: REPAIR_TANPA_BIAYA }] } },
              { checklistPayload: { path: ["items"], array_contains: [{ repairFormName: REPAIR_TANPA_BIAYA_LABEL }] } },
            ],
          }],
        },
      }),
    ])

  const countBy = (groups: { status: string; _count: number }[]) => {
    const counts: Record<string, number> = {}
    for (const group of groups) counts[group.status] = group._count
    return counts
  }
  const periodCounts = countBy(periodStatusGroup)
  const queueCounts = countBy(queueStatusGroup)

  const statusCounts: Record<string, number> = {
    PENDING_COORD: queueCounts.PENDING_COORD ?? 0,
    PENDING_MANAGER: queueCounts.PENDING_MANAGER ?? 0,
    PENDING_REQUESTER: queueCounts.PENDING_REQUESTER ?? 0,
    NEEDS_REVISION: queueCounts.NEEDS_REVISION ?? 0,
  }
  const categoryCounts: Record<string, number> = { PREVENTIVE: 0, INCIDENTAL: 0 }
  for (const group of queueCategoryGroup) categoryCounts[group.category] = group._count

  const activeReportsCount = statusCounts.PENDING_COORD + statusCounts.PENDING_MANAGER + statusCounts.PENDING_REQUESTER
  const completedCount = periodCounts.COMPLETED ?? 0
  const repairCompleted = Math.min(repairCompletedCount, completedCount)

  return {
    areaFilter: query.area,
    period: query.period,
    periodLabel: managerPeriodLabel(query.period, now),
    technicianTotal,
    totalReports,
    equipmentReportCount,
    roomReportCount: totalReports - equipmentReportCount,
    activeReportsCount,
    completedCount,
    checklistCompletedCount: completedCount - repairCompleted,
    repairCompletedCount: repairCompleted,
    awaitingWorkCount: AWAITING_WORK_STATUSES.reduce((sum, status) => sum + (periodCounts[status] ?? 0), 0),
    needsRevisionCount: statusCounts.NEEDS_REVISION,
    rejectedCount: periodCounts.REJECTED ?? 0,
    draftCount: periodCounts.DRAFT ?? 0,
    completionPercentage: totalReports > 0 ? Math.round((completedCount / totalReports) * 100) : 0,
    statusCounts,
    categoryCounts,
  }
}

export async function getRealAdminReports(reportScope: Prisma.ChecklistReportWhereInput, params: {
  search?: string
  status?: string
  scope?: string
  areaType?: "OFFICE" | "WAREHOUSE"
}) {
  const prisma = getPrisma()

  const whereConditions: Prisma.ChecklistReportWhereInput = { AND: [reportScope] }

  if (params.areaType) {
    whereConditions.area = {
      type: params.areaType,
    }
  }

  if (params.scope) {
    if (params.scope === "active") {
      whereConditions.status = {
        in: ["PENDING_COORD", "PENDING_MANAGER", "PENDING_REQUESTER"],
      }
    } else if (params.scope === "review_coord") {
      whereConditions.status = "PENDING_COORD"
    } else if (params.scope === "review_manager") {
      whereConditions.status = "PENDING_MANAGER"
    } else if (params.scope === "completed") {
      whereConditions.status = "COMPLETED"
    } else if (params.scope === "draft") {
      whereConditions.status = "DRAFT"
    }
  } else if (params.status && params.status !== "all") {
    whereConditions.status = params.status as Prisma.EnumReportStatusFilter["equals"]
  }

  if (params.search?.trim()) {
    const q = params.search.trim()
    whereConditions.OR = [
      { reportCode: { contains: q, mode: "insensitive" } },
      { formCode: { contains: q, mode: "insensitive" } },
      { author: { name: { contains: q, mode: "insensitive" } } },
      { author: { NIK: { contains: q, mode: "insensitive" } } },
      { equipment: { name: { contains: q, mode: "insensitive" } } },
      { room: { name: { contains: q, mode: "insensitive" } } },
      { area: { name: { contains: q, mode: "insensitive" } } },
    ]
  }

  const reports = await prisma.checklistReport.findMany({
    where: whereConditions,
    orderBy: {
      createdAt: "desc",
    },
    include: {
      author: reportAuthor,
      area: true,
      room: true,
      equipment: true,
      _count: { select: { items: true } },
      task: { select: { assignment: { select: { room: true } } } },
    },
  })

  return reports.map((r) => {
    const payload = r.checklistPayload
    const itemsList = payload && typeof payload === "object" && !Array.isArray(payload) && Array.isArray(payload.items)
      ? payload.items
      : []
    const defectCount = itemsList.filter(
      (i) => i !== null && typeof i === "object" && !Array.isArray(i) &&
        (i.condition === "RUSAK" || i.condition === "REPAIR")
    ).length

    return {
      id: r.id,
      reportCode: r.reportCode,
      formCode: r.formCode,
      category: r.category,
      period: r.period,
      periodKey: r.periodKey,
      status: r.status,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      area: r.area,
      room: r.room ?? r.task?.assignment?.room ?? null,
      equipment: r.equipment,
      author: r.author,
      checklistPayload: r.checklistPayload,
      approvalHistory: r.approvalHistory,
      drivePhotoFileIds: r.drivePhotoFileIds,
      itemsCount: itemsList.length > 0 ? itemsList.length : r._count.items,
      defectCount,
    } as RealReportItem
  })
}

