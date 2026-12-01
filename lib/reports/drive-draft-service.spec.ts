import assert from "node:assert/strict"
import { test } from "node:test"

import {
  reserveChecklistDraft,
  type ChecklistDraftRepository,
  type CreateChecklistDraftInput,
  type ChecklistDraft,
} from "./drive-draft-service"

const reservation = {
  authorId: "ES001",
  areaId: "area-office",
  areaCode: "office",
  roomId: "room-1",
  formCode: "FRM_TSM_003",
  period: "MONTHLY",
  periodKey: "2026-09",
} as const

const roomDraft: ChecklistDraft = {
  ...reservation,
  id: "report-1",
  reportCode: "ENG-OFFICE-202609-001",
  status: "DRAFT",
  updatedAt: new Date("2026-09-03"),
  taskId: null,
  equipmentId: null,
  canRebind: true,
  pendingFollowUp: false,
}

class FakeRepository implements ChecklistDraftRepository {
  candidates: ChecklistDraft[] = []
  created: CreateChecklistDraftInput[] = []
  rebound: CreateChecklistDraftInput[] = []

  async findCandidates() {
    return this.candidates
  }

  async generateReportCode() {
    return "ENG-OFFICE-202609-002"
  }

  async createDraft(input: CreateChecklistDraftInput) {
    this.created.push(input)
    return true
  }

  async rebindDraft(_draft: ChecklistDraft, input: CreateChecklistDraftInput) {
    this.rebound.push(input)
    return true
  }

  replaced: { rejectedId: string; input: CreateChecklistDraftInput }[] = []
  async createReplacementDraft(rejected: ChecklistDraft, input: CreateChecklistDraftInput) {
    this.replaced.push({ rejectedId: rejected.id, input })
    return true
  }
}

test("reuses a matching draft with saved answers", async () => {
  const repository = new FakeRepository()
  repository.candidates = [{ ...roomDraft, canRebind: false }]
  assert.deepEqual(await reserveChecklistDraft(repository, reservation), { reportCode: roomDraft.reportCode })
  assert.deepEqual(repository.created, [])
  assert.deepEqual(repository.rebound, [])
})

test("recovers an empty task draft using the assigned form and period", async () => {
  const repository = new FakeRepository()
  repository.candidates = [{ ...roomDraft, taskId: "task-1", formCode: "FRM_TSM_002", periodKey: "2026-W37" }]
  const input = { ...reservation, taskId: "task-1", period: "WEEKLY" as const, periodKey: "2026-09-W2" }
  assert.deepEqual(await reserveChecklistDraft(repository, input), { reportCode: roomDraft.reportCode })
  assert.deepEqual(repository.rebound, [{ ...input, reportCode: roomDraft.reportCode }])
  assert.deepEqual(repository.created, [])
})

test("does not overwrite a legacy draft if the target is occupied or if the draft has saved data", async () => {
  const repository = new FakeRepository()
  const oldTask = { ...roomDraft, id: "report-old", periodKey: "2026-08", taskId: "task-1" }
  const input = { ...reservation, taskId: "task-1" }
  repository.candidates = [oldTask, roomDraft]
  assert.deepEqual(await reserveChecklistDraft(repository, input), { unavailable: "conflict" })
  repository.candidates = [{ ...oldTask, canRebind: false }]
  assert.deepEqual(await reserveChecklistDraft(repository, input), { unavailable: "legacy" })
  assert.deepEqual(repository.rebound, [])
  assert.deepEqual(repository.created, [])
})

test("keeps an existing room draft private and recognizes a submitted report", async () => {
  const repository = new FakeRepository()
  repository.candidates = [{ ...roomDraft, authorId: "ES002" }]
  assert.deepEqual(await reserveChecklistDraft(repository, reservation), { unavailable: "conflict" })
  repository.candidates = [{ ...roomDraft, status: "PENDING_COORD" }]
  assert.deepEqual(await reserveChecklistDraft(repository, reservation), { unavailable: "submitted", existingReportCode: roomDraft.reportCode })
})

test("resumes a submitted checklist with an unfinished follow-up for its owner", async () => {
  const repository = new FakeRepository()
  repository.candidates = [{ ...roomDraft, status: "PENDING_COORD", pendingFollowUp: true }]
  assert.deepEqual(await reserveChecklistDraft(repository, reservation), {
    unavailable: "follow-up",
    existingReportCode: roomDraft.reportCode,
  })
  assert.deepEqual(await reserveChecklistDraft(repository, { ...reservation, authorId: "ES002" }), { unavailable: "conflict" })
  assert.deepEqual(repository.created, [])
})

test("does not hijack a PENDING routine task when a completed detached report or incidental report exists on the same room", async () => {
  const repository = new FakeRepository()
  const completedDetached: ChecklistDraft = {
    ...roomDraft,
    id: "report-old-completed",
    reportCode: "ENG-WHP-RT-415892",
    status: "COMPLETED",
    category: "PREVENTIVE",
    taskId: null,
    canRebind: false,
  }
  const incidentalReport: ChecklistDraft = {
    ...roomDraft,
    id: "report-incidental",
    reportCode: "ENG-WHP-NR-999",
    status: "COMPLETED",
    category: "INCIDENTAL",
    formCode: "FRM_TSM_003_REPAIR",
    taskId: null,
    canRebind: false,
  }
  repository.candidates = [completedDetached, incidentalReport]

  const result = await reserveChecklistDraft(repository, {
    ...reservation,
    taskId: "task-receiving-pending",
  })

  assert.deepEqual(result, { reportCode: "ENG-OFFICE-202609-002" })
  assert.equal(repository.created.length, 1)
  assert.equal(repository.created[0]?.taskId, "task-receiving-pending")
  assert.equal(repository.created[0]?.roomId, null)
})

test("non-task routine checklist ignores INCIDENTAL _REPAIR reports on the same room", async () => {
  const repository = new FakeRepository()
  repository.candidates = [
    {
      ...roomDraft,
      id: "report-repair",
      reportCode: "ENG-WHP-NR-123",
      status: "COMPLETED",
      category: "INCIDENTAL",
      formCode: "FRM_TSM_003",
      canRebind: false,
    },
  ]

  const result = await reserveChecklistDraft(repository, reservation)
  assert.deepEqual(result, { reportCode: "ENG-OFFICE-202609-002" })
  assert.equal(repository.created.length, 1)
})

test("V14.6G.4 opening the task of a permanently rejected report creates a replacement with the task's period", async () => {
  const repository = new FakeRepository()
  repository.candidates = [{ ...roomDraft, status: "REJECTED", taskId: "task-1", periodKey: "2026-08" }]
  const input = { ...reservation, taskId: "task-1", periodKey: "2026-08" }
  assert.deepEqual(await reserveChecklistDraft(repository, input), { reportCode: "ENG-OFFICE-202609-002" })
  assert.equal(repository.replaced.length, 1)
  assert.equal(repository.replaced[0].rejectedId, roomDraft.id)
  assert.equal(repository.replaced[0].input.taskId, "task-1")
  assert.equal(repository.replaced[0].input.periodKey, "2026-08")
  assert.equal(repository.replaced[0].input.roomId, "room-1")
  assert.deepEqual(repository.created, [])
})

test("V14.6G.4 a REJECTED report no longer occupies its room/form/period slot", async () => {
  const repository = new FakeRepository()
  repository.candidates = [{ ...roomDraft, status: "REJECTED" }]
  assert.deepEqual(await reserveChecklistDraft(repository, reservation), { reportCode: "ENG-OFFICE-202609-002" })
  assert.equal(repository.created.length, 1)
  assert.equal(repository.created[0].roomId, "room-1")
  assert.deepEqual(repository.replaced, [])
})

test("V14.6G.4 a submitted (not rejected) report still blocks a second report for the slot", async () => {
  const repository = new FakeRepository()
  repository.candidates = [{ ...roomDraft, status: "PENDING_COORD" }]
  assert.deepEqual(await reserveChecklistDraft(repository, reservation), {
    unavailable: "submitted", existingReportCode: roomDraft.reportCode,
  })
})

const repairReservation = { ...reservation, formCode: "FRM_TSM_003_REPAIR" } as const
const repairReport: ChecklistDraft = {
  ...roomDraft, id: "repair-1", reportCode: "ENG-OFFICE-202609-001", formCode: "FRM_TSM_003_REPAIR", category: "INCIDENTAL",
}

test("V14.6O a submitted finding does not block a second finding in the same room and month", async () => {
  const repository = new FakeRepository()
  repository.candidates = [{ ...repairReport, status: "PENDING_COORD" }]
  assert.deepEqual(await reserveChecklistDraft(repository, repairReservation), { reportCode: "ENG-OFFICE-202609-002" })
  assert.equal(repository.created.length, 1)
  assert.equal(repository.created[0].roomId, "room-1")
})

test("V14.6O another BES's finding draft does not block a new finding", async () => {
  const repository = new FakeRepository()
  repository.candidates = [{ ...repairReport, authorId: "ES999" }]
  assert.deepEqual(await reserveChecklistDraft(repository, repairReservation), { reportCode: "ENG-OFFICE-202609-002" })
  assert.equal(repository.created[0].roomId, "room-1")
})

test("V14.6O the BES's own unsent finding draft is resumed, and an unfinished Form 014/065 is finished first", async () => {
  const repository = new FakeRepository()
  repository.candidates = [repairReport]
  assert.deepEqual(await reserveChecklistDraft(repository, repairReservation), { reportCode: repairReport.reportCode })
  assert.deepEqual(repository.created, [])

  repository.candidates = [{ ...repairReport, status: "PENDING_COORD", pendingFollowUp: true }]
  assert.deepEqual(await reserveChecklistDraft(repository, repairReservation), {
    unavailable: "follow-up", existingReportCode: repairReport.reportCode,
  })
})
