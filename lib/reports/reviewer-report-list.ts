import type { Prisma, PrismaClient, ReportStatus } from "@/generated/prisma"

/**
 * U2: server-side pagination and filters for the reviewer "Laporan Maintenance" list.
 * Filters live in the URL (?filter=&area=&category=&q=&page=) and are applied inside the
 * reviewer's branch scope. The list never loads checklist payloads or items.
 */
export const REVIEWER_REPORT_PAGE_SIZE = 25
export const REVIEWER_REPORT_EXPORT_LIMIT = 5000
const OVER_SLA_DAYS = 2

export const REVIEWER_QUICK_FILTERS = [
  { key: "all", label: "Semua" },
  { key: "active", label: "Laporan aktif" },
  { key: "over_sla", label: "Lewat SLA" },
  { key: "review_coord", label: "Review Coord" },
  { key: "review_manager", label: "Review Manager" },
  { key: "review_requester", label: "Review Requester" },
  { key: "revision", label: "Revisi" },
  { key: "completed", label: "Selesai" },
  { key: "draft", label: "Draft" },
] as const

export type ReviewerQuickFilter = (typeof REVIEWER_QUICK_FILTERS)[number]["key"]
export type ReviewerReportQuery = {
  filter: ReviewerQuickFilter
  area: "ALL" | "OFFICE" | "WAREHOUSE"
  category: "ALL" | "PREVENTIVE" | "INCIDENTAL"
  q: string
  page: number
}

const PENDING: ReportStatus[] = ["PENDING_COORD", "PENDING_MANAGER", "PENDING_REQUESTER"]
const FILTER_STATUS: Partial<Record<ReviewerQuickFilter, ReportStatus[]>> = {
  active: PENDING,
  over_sla: PENDING,
  review_coord: ["PENDING_COORD"],
  review_manager: ["PENDING_MANAGER"],
  review_requester: ["PENDING_REQUESTER"],
  revision: ["NEEDS_REVISION"],
  completed: ["COMPLETED"],
  draft: ["DRAFT"],
}

const one = (value: unknown) => (Array.isArray(value) ? value[0] : value)

export function parseReviewerReportQuery(params: Record<string, string | string[] | undefined> = {}): ReviewerReportQuery {
  const filter = one(params.filter)
  const area = one(params.area)
  const category = one(params.category)
  const q = one(params.q)
  const page = Number.parseInt(String(one(params.page) ?? "1"), 10)
  return {
    filter: REVIEWER_QUICK_FILTERS.some((item) => item.key === filter) ? (filter as ReviewerQuickFilter) : "all",
    area: area === "OFFICE" || area === "WAREHOUSE" ? area : "ALL",
    category: category === "PREVENTIVE" || category === "INCIDENTAL" ? category : "ALL",
    q: typeof q === "string" ? q.trim().slice(0, 100) : "",
    page: Number.isFinite(page) && page > 0 ? page : 1,
  }
}

/** Query string for a query object, omitting defaults (used by links and router pushes). */
export function reviewerReportSearch(query: ReviewerReportQuery): string {
  const params = new URLSearchParams()
  if (query.filter !== "all") params.set("filter", query.filter)
  if (query.area !== "ALL") params.set("area", query.area)
  if (query.category !== "ALL") params.set("category", query.category)
  if (query.q) params.set("q", query.q)
  if (query.page > 1) params.set("page", String(query.page))
  const text = params.toString()
  return text ? `?${text}` : ""
}

export function reviewerReportWhere(
  scope: Prisma.ChecklistReportWhereInput,
  query: ReviewerReportQuery,
  now: Date = new Date(),
): Prisma.ChecklistReportWhereInput {
  const and: Prisma.ChecklistReportWhereInput[] = [scope]
  const statuses = FILTER_STATUS[query.filter]
  if (statuses) and.push({ status: { in: statuses } })
  if (query.filter === "over_sla") {
    and.push({ createdAt: { lt: new Date(now.getTime() - OVER_SLA_DAYS * 24 * 60 * 60 * 1000) } })
  }
  if (query.area !== "ALL") and.push({ area: { type: query.area } })
  if (query.category !== "ALL") and.push({ category: query.category })
  if (query.q) {
    const contains = { contains: query.q, mode: "insensitive" as const }
    and.push({
      OR: [
        { reportCode: contains },
        { author: { name: contains } },
        { author: { NIK: contains } },
        { area: { name: contains } },
        { room: { name: contains } },
        { equipment: { name: contains } },
      ],
    })
  }
  return { AND: and }
}

const rowSelect = {
  id: true,
  reportCode: true,
  status: true,
  category: true,
  createdAt: true,
  updatedAt: true,
  area: { select: { name: true, code: true, type: true } },
  room: { select: { name: true } },
  equipment: { select: { name: true, code: true, branchName: true } },
  author: { select: { name: true, NIK: true, branchName: true } },
  task: { select: { assignment: { select: { room: { select: { name: true } } } } } },
} satisfies Prisma.ChecklistReportSelect

type RawRow = Prisma.ChecklistReportGetPayload<{ select: typeof rowSelect }>

export type ReviewerReportRow = Omit<RawRow, "task" | "createdAt" | "updatedAt"> & {
  createdAt: string
  updatedAt: string
}

function toRow({ task, createdAt, updatedAt, ...row }: RawRow): ReviewerReportRow {
  return {
    ...row,
    room: row.room ?? task?.assignment.room ?? null,
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  }
}

export type ReviewerReportPage = {
  rows: ReviewerReportRow[]
  total: number
  page: number
  pageCount: number
  pageSize: number
}

export async function getReviewerReportPage(
  prisma: PrismaClient,
  scope: Prisma.ChecklistReportWhereInput,
  query: ReviewerReportQuery,
  now: Date = new Date(),
): Promise<ReviewerReportPage> {
  const where = reviewerReportWhere(scope, query, now)
  const total = await prisma.checklistReport.count({ where })
  const pageCount = Math.max(1, Math.ceil(total / REVIEWER_REPORT_PAGE_SIZE))
  const page = Math.min(query.page, pageCount)
  const rows = await prisma.checklistReport.findMany({
    where,
    select: rowSelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * REVIEWER_REPORT_PAGE_SIZE,
    take: REVIEWER_REPORT_PAGE_SIZE,
  })
  return { rows: rows.map(toRow), total, page, pageCount, pageSize: REVIEWER_REPORT_PAGE_SIZE }
}

export async function getReviewerReportExportRows(
  prisma: PrismaClient,
  scope: Prisma.ChecklistReportWhereInput,
  query: ReviewerReportQuery,
  now: Date = new Date(),
): Promise<ReviewerReportRow[]> {
  const rows = await prisma.checklistReport.findMany({
    where: reviewerReportWhere(scope, query, now),
    select: rowSelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: REVIEWER_REPORT_EXPORT_LIMIT,
  })
  return rows.map(toRow)
}
