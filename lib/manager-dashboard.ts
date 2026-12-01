import { getPrisma } from "@/lib/prisma"
import type { AreaFilter, PeriodFilter } from "@/components/manager-dashboard/mock-data"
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

export async function getRealDashboardStats(areaFilter: AreaFilter, reportScope: Prisma.ChecklistReportWhereInput) {
  const prisma = getPrisma()

  const areaWhere =
    areaFilter === "ALL"
      ? reportScope
      : {
          ...reportScope,
          area: {
            type: areaFilter,
          },
        }

  const [
    equipmentTotal,
    roomTotal,
    technicianTotal,
    totalReports,
    statusGroup,
    categoryGroup,
    recentReports,
    repairCompletedCount,
  ] = await Promise.all([
    prisma.equipment.count({
      where:
        areaFilter === "ALL"
          ? undefined
          : {
              area: {
                type: areaFilter,
              },
            },
    }),
    prisma.room.count({
      where:
        areaFilter === "ALL"
          ? undefined
          : {
              area: {
                type: areaFilter,
              },
            },
    }),
    prisma.user.count({
      where: {
        role: "ES",
      },
    }),
    prisma.checklistReport.count({
      where: areaWhere,
    }),
    prisma.checklistReport.groupBy({
      by: ["status"],
      _count: true,
      where: areaWhere,
    }),
    prisma.checklistReport.groupBy({
      by: ["category"],
      _count: true,
      where: areaWhere,
    }),
    prisma.checklistReport.findMany({
      where: areaWhere,
      take: 10,
      orderBy: {
        createdAt: "desc",
      },
      include: {
        author: reportAuthor,
        area: true,
        room: true,
        equipment: true,
        items: true,
        task: { select: { assignment: { select: { room: true } } } },
      },
    }),
    // V14.6H: COMPLETED with a recorded FINISH_WORK = repair finished; otherwise checklist final only.
    // V14.6D: an approved "Repair Tanpa Biaya" (Coord → Manager, no work order) is also a finished repair.
    prisma.checklistReport.count({
      where: {
        AND: [areaWhere, { status: "COMPLETED" }, {
          OR: [
            { executionHistory: { array_contains: [{ action: "FINISH_WORK" }] } },
            { checklistPayload: { path: ["items"], array_contains: [{ repairForm: REPAIR_TANPA_BIAYA }] } },
            { checklistPayload: { path: ["items"], array_contains: [{ repairFormName: REPAIR_TANPA_BIAYA_LABEL }] } },
          ],
        }],
      },
    }),
  ])

  // Count by status
  const statusCounts: Record<string, number> = {
    PENDING_COORD: 0,
    PENDING_MANAGER: 0,
    PENDING_REQUESTER: 0,
    COMPLETED: 0,
    REJECTED: 0,
    DRAFT: 0,
    NEEDS_REVISION: 0,
  }

  statusGroup.forEach((g) => {
    statusCounts[g.status] = g._count
  })

  // Count by category
  const categoryCounts: Record<string, number> = {
    PREVENTIVE: 0,
    INCIDENTAL: 0,
  }

  categoryGroup.forEach((g) => {
    categoryCounts[g.category] = g._count
  })

  const activeReportsCount =
    statusCounts.PENDING_COORD +
    statusCounts.PENDING_MANAGER +
    statusCounts.PENDING_REQUESTER

  const completedCount = statusCounts.COMPLETED
  const repairCompleted = Math.min(repairCompletedCount, completedCount)
  const checklistCompletedCount = completedCount - repairCompleted
  const awaitingWorkCount = AWAITING_WORK_STATUSES.reduce((sum, status) => sum + (statusCounts[status] ?? 0), 0)
  const needsRevisionCount = statusCounts.NEEDS_REVISION ?? 0
  const rejectedCount = statusCounts.REJECTED
  const draftCount = statusCounts.DRAFT

  const completionPercentage =
    totalReports > 0 ? Math.round((completedCount / totalReports) * 100) : 0

  return {
    areaFilter,
    equipmentTotal,
    roomTotal,
    technicianTotal,
    totalReports,
    activeReportsCount,
    completedCount,
    checklistCompletedCount,
    repairCompletedCount: repairCompleted,
    awaitingWorkCount,
    needsRevisionCount,
    rejectedCount,
    draftCount,
    completionPercentage,
    statusCounts,
    categoryCounts,
    recentReports: recentReports.map((r) => {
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
        itemsCount: itemsList.length > 0 ? itemsList.length : r.items.length,
        defectCount,
      } as RealReportItem
    }),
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

