import assert from "node:assert/strict"
import { test } from "node:test"
import { hasRequiredApprovals } from "./active-period"
import { getFinalWorkPermitApproval } from "./final-approval"
import {
  currentApprovalRound,
  latestWorkPermitReturn,
  nextWorkPermitStatus,
  PERIOD_BLOCKING_PERMIT_STATUSES,
  workPermitDecisionNotesError,
} from "./revision"

const approve = (stage: string, approvalRole: string, actorName: string, decidedAt: string) =>
  ({ stage, approvalRole, actorName, decision: "APPROVED", decidedAt })

// Round 1: Manager approves, P2K3 asks for a revision. Round 2: full re-approval from the Manager.
const round1 = [
  approve("PENDING_MANAGER", "MANAGER", "Manager Lama", "2026-12-01T01:00:00Z"),
  { stage: "PENDING_P2K3", approvalRole: "P2K3", actorName: "Bu P2K3", decision: "NEEDS_REVISION", notes: "Tambah full body harness", decidedAt: "2026-12-01T02:00:00Z" },
  { stage: "NEEDS_REVISION", approvalRole: "APPLICANT", actorName: "Budi", decision: "RESUBMITTED", decidedAt: "2026-12-01T03:00:00Z" },
]
const round2 = [
  approve("PENDING_MANAGER", "MANAGER", "Manager Baru", "2026-12-01T04:00:00Z"),
  approve("PENDING_P2K3", "P2K3", "Bu P2K3", "2026-12-01T05:00:00Z"),
  approve("PENDING_SECRETARY", "SECRETARY", "Pak Sekretaris", "2026-12-01T06:00:00Z"),
]

test("V14.6G.3 each stage can approve, request a revision, or reject permanently", () => {
  assert.equal(nextWorkPermitStatus("PENDING_MANAGER", "APPROVED"), "PENDING_P2K3")
  assert.equal(nextWorkPermitStatus("PENDING_P2K3", "APPROVED"), "PENDING_SECRETARY")
  assert.equal(nextWorkPermitStatus("PENDING_SECRETARY", "APPROVED"), "APPROVED")
  for (const stage of ["PENDING_MANAGER", "PENDING_P2K3", "PENDING_SECRETARY"]) {
    assert.equal(nextWorkPermitStatus(stage, "NEEDS_REVISION"), "NEEDS_REVISION")
    assert.equal(nextWorkPermitStatus(stage, "REJECTED"), "REJECTED")
  }
})

test("V14.6G.3 a reason is required for Minta Revisi and Tolak Permanen, optional for approval", () => {
  assert.ok(workPermitDecisionNotesError("NEEDS_REVISION", ""))
  assert.ok(workPermitDecisionNotesError("REJECTED", ""))
  assert.equal(workPermitDecisionNotesError("APPROVED", ""), null)
  assert.equal(workPermitDecisionNotesError("NEEDS_REVISION", "Tambah APD"), null)
})

test("V14.6G.3 approvals from a round ended by Minta Revisi do not activate the permit", () => {
  // Resubmitted and approved again by the Manager only: round-1 entries must not fill the gaps.
  assert.equal(hasRequiredApprovals({ status: "APPROVED", approvalHistory: [...round1, round2[0]] }), false)

  // An old full round followed by a resubmission is not enough either.
  const oldFullRound = [
    approve("PENDING_MANAGER", "MANAGER", "M", "2026-11-01T01:00:00Z"),
    approve("PENDING_P2K3", "P2K3", "P", "2026-11-01T02:00:00Z"),
    approve("PENDING_SECRETARY", "SECRETARY", "S", "2026-11-01T03:00:00Z"),
    { decision: "RESUBMITTED", decidedAt: "2026-11-02T00:00:00Z" },
  ]
  assert.equal(hasRequiredApprovals({ status: "APPROVED", approvalHistory: oldFullRound }), false)

  // A complete new round activates it.
  assert.equal(hasRequiredApprovals({ status: "APPROVED", approvalHistory: [...round1, ...round2] }), true)
})

test("V14.6G.3 the PDF prints only the approvers of the final round", () => {
  const final = getFinalWorkPermitApproval({ status: "APPROVED", approvalHistory: [...round1, ...round2] })
  assert.deepEqual(final?.approvals.map((a) => a.name), ["Manager Baru", "Bu P2K3", "Pak Sekretaris"])
  assert.equal(getFinalWorkPermitApproval({ status: "APPROVED", approvalHistory: round1 }), null)
})

test("V14.6G.3 current round and latest return reason are read from history", () => {
  assert.equal(currentApprovalRound([...round1, ...round2]).length, 3)
  assert.equal(currentApprovalRound(round2).length, 3)
  assert.deepEqual(currentApprovalRound(null), [])
  const returned = latestWorkPermitReturn(round1)
  assert.equal(returned?.decision, "NEEDS_REVISION")
  assert.equal(returned?.notes, "Tambah full body harness")
  assert.equal(returned?.approvalRole, "P2K3")
  assert.equal(latestWorkPermitReturn(round2), null)
})

test("V14.6G.3 only a permanently rejected permit frees the period for a new permit", () => {
  assert.ok(PERIOD_BLOCKING_PERMIT_STATUSES.includes("NEEDS_REVISION"))
  assert.ok(PERIOD_BLOCKING_PERMIT_STATUSES.includes("APPROVED"))
  assert.ok(!(PERIOD_BLOCKING_PERMIT_STATUSES as readonly string[]).includes("REJECTED"))
})
