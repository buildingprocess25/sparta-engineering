import assert from "node:assert/strict"
import { test } from "node:test"
import type { PrismaClient, ReportStatus } from "@/generated/prisma"
import { saveChecklistReview } from "./checklist-review"

function reviewEnv(taskId: string | null) {
  const report = {
    id: "rep-1", reportCode: "ENG-WH-202611-001", status: "PENDING_MANAGER" as ReportStatus,
    updatedAt: new Date("2026-11-20T03:00:00Z"), checklistPayload: { items: [] }, approvalHistory: [],
    taskId, author: { branchName: "WH PARUNG" },
  }
  const taskUpdates: unknown[] = []
  const tx = {
    user: { findUnique: async () => ({ NIK: "M1", role: "MANAGER", branchName: "WH PARUNG", name: "Manager" }) },
    checklistReport: {
      findUnique: async () => ({ ...report }),
      updateMany: async ({ data }: { data: Partial<typeof report> }) => { Object.assign(report, data); return { count: 1 } },
    },
    checklistReportRevision: { create: async () => ({}) },
    checklistTask: { update: async (args: unknown) => { taskUpdates.push(args); return {} } },
  }
  const prisma = { $transaction: (work: (c: typeof tx) => unknown) => work(tx) } as unknown as PrismaClient
  const decide = (decision: "reject" | "reject_revision") => saveChecklistReview(prisma, {
    reportId: report.id, version: report.updatedAt.toISOString(), reviewerId: "M1", decision, notes: "Foto tidak sesuai",
  })
  return { report, taskUpdates, decide }
}

test("V14.6G.4 Tolak Permanen reopens the PIC task of a routine report", async () => {
  const env = reviewEnv("task-1")
  const result = await env.decide("reject")
  assert.equal((result as { nextStatus?: string }).nextStatus, "REJECTED")
  assert.equal(env.report.status, "REJECTED")
  assert.deepEqual(env.taskUpdates, [{ where: { id: "task-1" }, data: { status: "PENDING", completedAt: null } }])
})

test("V14.6G.4 Tolak Permanen without a PIC task touches no task", async () => {
  const env = reviewEnv(null)
  await env.decide("reject")
  assert.equal(env.report.status, "REJECTED")
  assert.deepEqual(env.taskUpdates, [])
})

test("V14.6G.4 Minta Revisi keeps the PIC task completed", async () => {
  const env = reviewEnv("task-1")
  await env.decide("reject_revision")
  assert.equal(env.report.status, "NEEDS_REVISION")
  assert.deepEqual(env.taskUpdates, [])
})
