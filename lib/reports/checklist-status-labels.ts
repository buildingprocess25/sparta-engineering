import { isForm065WithoutParts } from "./checklist-follow-up"

export const CHECKLIST_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  NEEDS_REVISION: "Perlu Revisi",
  PENDING_COORD: "Review Coord",
  PENDING_MANAGER: "Review Manager",
  PENDING_REQUESTER: "Review Requester",
  WAITING_PJU: "Menunggu PJU",
  WAITING_PB: "Menunggu PB",
  WAITING_PARTS: "Menunggu Part",
  IN_PROGRESS: "Sedang Dikerjakan",
  COMPLETED: "Selesai",
  REJECTED: "Ditolak Permanen",
}

/** V14.6N: a Form 065 repair without spare parts waits for nothing, so WAITING_PARTS reads "Siap Dikerjakan". */
export const READY_TO_WORK_LABEL = "Siap Dikerjakan"

export function getChecklistStatusLabel(status: string, payload?: unknown) {
  if (status === "WAITING_PARTS" && payload !== undefined && isForm065WithoutParts(payload)) return READY_TO_WORK_LABEL
  return Object.prototype.hasOwnProperty.call(CHECKLIST_STATUS_LABELS, status) ? CHECKLIST_STATUS_LABELS[status] : status
}
