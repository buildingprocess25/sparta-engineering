import { asPayloadRecord, FORM_014, FORM_065, getReportItems } from "./checklist-follow-up"
import {
  ATS_TRANSFER_MAX_MINUTES,
  formatAtsMinutes,
  isFrmTsm001Payload,
  parseAtsTransferMinutes,
} from "@/lib/checklists/payload-001"
import { normalizeApprovalHistory } from "./report-display"

export type ReportNoteSection = "ADMIN" | "ITEM" | "FOLLOW_UP"

export type ReportNote = {
  key: string
  section: ReportNoteSection
  label: string
  text: string
  /** "warning" marks a value outside the SOP limit (e.g. ATS transfer > 5 minutes). */
  tone?: "warning"
}

export type ReviewerNote = {
  key: string
  roleLabel: string
  actorName: string
  decision: string
  decisionLabel: string
  stage: string
  decidedAt: string
  reportVersion: number | null
  text: string
}

export type ReportNotesSummary = {
  reportNotes: ReportNote[]
  reviewerNotes: ReviewerNote[]
}

const REVIEWER_ROLE_LABELS: Record<string, string> = {
  COORD: "BEC",
  MANAGER: "BNM Manager",
  REQUESTER: "Requester",
  ES: "BES",
}

const REVIEW_DECISION_LABELS: Record<string, string> = {
  approve: "Disetujui",
  reject_revision: "Minta Revisi",
  reject: "Tolak Permanen",
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : ""
}

/** Extract every BES-authored note stored in a checklist payload, in display order. */
export function extractReportNotes(payload: unknown): ReportNote[] {
  const data = asPayloadRecord(payload)
  const notes: ReportNote[] = []
  const add = (key: string, section: ReportNoteSection, label: string, value: unknown) => {
    const note = text(value)
    if (note) notes.push({ key, section, label, text: note })
  }

  add("generalNotes", "ADMIN", "Catatan umum", data.generalNotes)
  if (isFrmTsm001Payload(payload)) {
    add("catatanKeterangan", "ADMIN", "Catatan / keterangan genset", data.catatanKeterangan)
    const minutes = parseAtsTransferMinutes(payload.atsTest.transferDurationMinutes)
    if (minutes !== null) {
      const exceeds = minutes > ATS_TRANSFER_MAX_MINUTES
      notes.push({
        key: "atsTransferDuration",
        section: "ADMIN",
        label: "Durasi Test ATS (PLN ke Genset)",
        text: `${formatAtsMinutes(minutes)} menit — ${exceeds ? "MELEBIHI" : "sesuai"} batas SOP ${ATS_TRANSFER_MAX_MINUTES} menit`,
        ...(exceeds ? { tone: "warning" as const } : {}),
      })
    }
  }
  if (typeof data.formCode === "string" && data.formCode.replace(/_REPAIR$/, "") === "FRM_TSM_004") {
    add("keterangan", "ADMIN", "Keterangan pengukuran panel", data.keterangan)
  }

  getReportItems(payload).forEach((item, index) => {
    const unit = item.unitNo ? ` (Unit ${item.unitNo})` : ""
    const label = `${item.label || `Item ${index + 1}`}${unit}`
    add(`item-${index}-notes`, "ITEM", label, item.notes)
    const legacy = item.followUpData
    add(`item-${index}-014`, "FOLLOW_UP", `Estimasi Form 014 · ${label}`,
      item.followUp014?.catatan ?? (item.repairForm === FORM_014 ? legacy?.catatan : undefined))
    // V14.6H: Form 065 has no "catatan" field; its free-text analysis and action are the BES notes.
    const form065 = item.followUp065 ?? (item.repairForm === FORM_065 ? legacy : undefined)
    add(`item-${index}-065-analisa`, "FOLLOW_UP", `Analisa Form 065 · ${label}`, form065?.analisa)
    add(`item-${index}-065-tindakan`, "FOLLOW_UP", `Tindakan Form 065 · ${label}`, form065?.tindakan)
  })

  return notes
}

/** Extract reviewer decisions that carry notes (approval notes, revision and rejection reasons). */
export function extractReviewerNotes(approvalHistory: unknown): ReviewerNote[] {
  return normalizeApprovalHistory(approvalHistory).flatMap((entry, index) => entry.notes
    ? [{
        key: `approval-${index}`,
        roleLabel: REVIEWER_ROLE_LABELS[entry.role] ?? (entry.role || "Reviewer"),
        actorName: entry.actorName,
        decision: entry.decision,
        decisionLabel: REVIEW_DECISION_LABELS[entry.decision] ?? (entry.decision || "Keputusan"),
        stage: entry.stage,
        decidedAt: entry.decidedAt,
        reportVersion: entry.reportVersion,
        text: entry.notes,
      }]
    : [])
}

export function extractReportNotesSummary(input: { checklistPayload: unknown; approvalHistory?: unknown }): ReportNotesSummary {
  return {
    reportNotes: extractReportNotes(input.checklistPayload),
    reviewerNotes: extractReviewerNotes(input.approvalHistory),
  }
}
