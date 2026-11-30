import assert from "node:assert/strict"
import test from "node:test"
import { FORM_065 } from "./checklist-follow-up"
import { getCompletionKind, isInReviewQueue, isPendingReview, reviewStagesForRole } from "./report-status-groups"

const ready = { formCode: "FRM_TS_016", items: [] }
const pendingFollowUp = { formCode: "FRM_TS_016", items: [{ id: "a", label: "A", condition: "RUSAK", photos: [], repairForm: FORM_065 }] }

test("review queue is role-specific with no fallback to other stages", () => {
  assert.deepEqual(reviewStagesForRole("COORD"), ["PENDING_COORD"])
  assert.deepEqual(reviewStagesForRole("MANAGER"), ["PENDING_MANAGER"])
  assert.deepEqual(reviewStagesForRole("REQUESTER"), ["PENDING_REQUESTER"])
  assert.equal(reviewStagesForRole("ADMIN_HO").length, 3)
  assert.deepEqual(reviewStagesForRole("ES"), [])

  assert.equal(isInReviewQueue({ status: "PENDING_COORD", checklistPayload: ready }, "COORD"), true)
  assert.equal(isInReviewQueue({ status: "PENDING_MANAGER", checklistPayload: ready }, "COORD"), false)
  assert.equal(isInReviewQueue({ status: "COMPLETED", checklistPayload: ready }, "MANAGER"), false)
  assert.equal(isInReviewQueue({ status: "NEEDS_REVISION", checklistPayload: ready }, "MANAGER"), false)
  // A report whose Form 014/065 is still incomplete cannot be decided, so it is not queued.
  assert.equal(isInReviewQueue({ status: "PENDING_COORD", checklistPayload: pendingFollowUp }, "COORD"), false)
  assert.equal(isPendingReview("PENDING_REQUESTER"), true)
  assert.equal(isPendingReview("NEEDS_REVISION"), false)
})

test("Selesai distinguishes checklist approved final from finished repair work", () => {
  assert.equal(getCompletionKind({ status: "COMPLETED", executionHistory: [] }), "CHECKLIST_COMPLETED")
  assert.equal(getCompletionKind({
    status: "COMPLETED",
    executionHistory: [{ action: "START_WORK", actorNik: "E1" }, { action: "FINISH_WORK", actorNik: "E1", performedAt: "2026-11-20T00:00:00Z" }],
  }), "REPAIR_COMPLETED")
  assert.equal(getCompletionKind({ status: "IN_PROGRESS", executionHistory: [] }), null)
  // Repair Tanpa Biaya: approved final by Coord → Manager without a work order, still a finished repair.
  assert.equal(getCompletionKind({ status: "COMPLETED", executionHistory: [], checklistPayload: { formCode: "FRM_TS_016", items: [
    { id: "a", label: "A", condition: "RUSAK", photos: [], repairForm: "REPAIR_TANPA_BIAYA" }] } }), "REPAIR_COMPLETED")
  assert.equal(getCompletionKind({ status: "COMPLETED", checklistPayload: { items: [
    { id: "a", label: "A", condition: "RUSAK", photos: [], repairFormName: "Repair Tanpa Biaya" }] } }), "REPAIR_COMPLETED")
})
