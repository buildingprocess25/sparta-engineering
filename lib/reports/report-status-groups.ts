import { hasRepairWithoutCost, needsChecklistFollowUp } from "./checklist-follow-up"
import { hasExecutionAction, REVIEW_STAGES, type ReviewStage } from "./report-display"

/**
 * V14.6H — one definition of report status groups for filters, review queues, KPI and
 * notifications, so every screen counts "revisi", "antrean review" and "selesai" the same way.
 */
export const REVIEW_PENDING_STATUSES: readonly ReviewStage[] = REVIEW_STAGES
export const REVISION_STATUS = "NEEDS_REVISION"
/** Approval finished, field work (PJU/PB/parts/execution) still running. */
export const AWAITING_WORK_STATUSES = ["WAITING_PJU", "WAITING_PB", "WAITING_PARTS", "IN_PROGRESS"] as const

const ROLE_STAGE: Record<string, ReviewStage> = {
  COORD: "PENDING_COORD",
  MANAGER: "PENDING_MANAGER",
  REQUESTER: "PENDING_REQUESTER",
}
const ALL_STAGE_ROLES = new Set(["ADMIN_HO", "SUPER_ADMIN", "HO", "ADMIN", "ADMIN HO"])

/** Review stages a role acts on: its own stage, or every stage for HO/admin monitoring roles. */
export function reviewStagesForRole(role: string | null | undefined): readonly ReviewStage[] {
  if (role && ROLE_STAGE[role]) return [ROLE_STAGE[role]]
  return role && ALL_STAGE_ROLES.has(role) ? REVIEW_PENDING_STATUSES : []
}

export function isPendingReview(status: string): boolean {
  return (REVIEW_PENDING_STATUSES as readonly string[]).includes(status)
}

/**
 * A report belongs in a reviewer's queue only when it waits at that reviewer's stage and the
 * BES has completed Form 014/065 (reports with an unfinished follow-up cannot be decided yet).
 */
export function isInReviewQueue(report: { status: string; checklistPayload: unknown }, role: string | null | undefined) {
  return (reviewStagesForRole(role) as readonly string[]).includes(report.status) && !needsChecklistFollowUp(report.checklistPayload)
}

export type CompletionKind = "CHECKLIST_COMPLETED" | "REPAIR_COMPLETED"

/**
 * Distinguish what "Selesai" means for a COMPLETED report: repair work was finished
 * (FINISH_WORK recorded, or a "Repair Tanpa Biaya" approved final by Coord → Manager) or the
 * checklist was approved final without any repair.
 */
export function getCompletionKind(report: { status: string; executionHistory?: unknown; checklistPayload?: unknown }): CompletionKind | null {
  if (report.status !== "COMPLETED") return null
  return hasExecutionAction(report.executionHistory, "FINISH_WORK") || hasRepairWithoutCost(report.checklistPayload)
    ? "REPAIR_COMPLETED"
    : "CHECKLIST_COMPLETED"
}
