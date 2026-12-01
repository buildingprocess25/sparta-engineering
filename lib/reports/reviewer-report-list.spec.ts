import assert from "node:assert/strict"
import { test } from "node:test"
import type { PrismaClient } from "@/generated/prisma"
import {
  getReviewerReportPage,
  parseReviewerReportQuery,
  REVIEWER_REPORT_PAGE_SIZE,
  reviewerReportSearch,
  reviewerReportWhere,
} from "./reviewer-report-list"

const scope = { author: { branchName: { equals: "WH PARUNG", mode: "insensitive" as const } } }

test("U2 query parsing keeps only known values and defaults the rest", () => {
  assert.deepEqual(parseReviewerReportQuery({}), { filter: "all", area: "ALL", category: "ALL", q: "", page: 1 })
  assert.deepEqual(
    parseReviewerReportQuery({ filter: "over_sla", area: "WAREHOUSE", category: "INCIDENTAL", q: "  ENG-WH  ", page: "3" }),
    { filter: "over_sla", area: "WAREHOUSE", category: "INCIDENTAL", q: "ENG-WH", page: 3 },
  )
  assert.deepEqual(parseReviewerReportQuery({ filter: "drop table", area: "MARS", page: "-2" }), {
    filter: "all", area: "ALL", category: "ALL", q: "", page: 1,
  })
})

test("U2 URL search omits defaults and round-trips", () => {
  assert.equal(reviewerReportSearch(parseReviewerReportQuery({})), "")
  const query = parseReviewerReportQuery({ filter: "revision", q: "budi", page: "2" })
  assert.equal(reviewerReportSearch(query), "?filter=revision&q=budi&page=2")
})

test("U2 filters stay inside the reviewer scope; Lewat SLA = pending and older than 2 days", () => {
  const now = new Date("2026-12-10T00:00:00Z")
  const where = reviewerReportWhere(scope, parseReviewerReportQuery({ filter: "over_sla", area: "OFFICE" }), now)
  const and = where.AND as unknown[]
  assert.deepEqual(and[0], scope)
  assert.deepEqual(and[1], { status: { in: ["PENDING_COORD", "PENDING_MANAGER", "PENDING_REQUESTER"] } })
  assert.deepEqual(and[2], { createdAt: { lt: new Date("2026-12-08T00:00:00Z") } })
  assert.deepEqual(and[3], { area: { type: "OFFICE" } })
  assert.deepEqual((reviewerReportWhere(scope, parseReviewerReportQuery({ filter: "revision" })).AND as unknown[])[1], {
    status: { in: ["NEEDS_REVISION"] },
  })
})

test("U2 page beyond the last page is clamped and rows are lightweight", async () => {
  const calls: { skip?: number; take?: number; select?: Record<string, unknown> }[] = []
  const prisma = {
    checklistReport: {
      count: async () => 30,
      findMany: async (args: { skip?: number; take?: number; select?: Record<string, unknown> }) => {
        calls.push(args)
        return [{
          id: "r1", reportCode: "ENG-WH-202612-001", status: "PENDING_COORD", category: "PREVENTIVE",
          createdAt: new Date("2026-12-01T00:00:00Z"), updatedAt: new Date("2026-12-02T00:00:00Z"),
          area: { name: "WH", code: "wh", type: "WAREHOUSE" }, room: null, equipment: null,
          author: { name: "Budi", NIK: "ES001", branchName: "WH PARUNG" },
          task: { assignment: { room: { name: "Gudang" } } },
        }]
      },
    },
  } as unknown as PrismaClient
  const page = await getReviewerReportPage(prisma, scope, parseReviewerReportQuery({ page: "9" }))
  assert.equal(page.page, 2)
  assert.equal(page.pageCount, 2)
  assert.equal(calls[0].skip, REVIEWER_REPORT_PAGE_SIZE)
  assert.equal(calls[0].take, REVIEWER_REPORT_PAGE_SIZE)
  assert.equal("checklistPayload" in (calls[0].select ?? {}), false)
  assert.equal("items" in (calls[0].select ?? {}), false)
  assert.equal(page.rows[0].room?.name, "Gudang")
  assert.equal(page.rows[0].createdAt, "2026-12-01T00:00:00.000Z")
})
