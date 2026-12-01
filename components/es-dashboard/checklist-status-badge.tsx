import {
  SpartaStatusBadge,
  type SpartaStatusTone,
} from "@/components/shared/sparta-status-badge"

import { getChecklistStatusLabel } from "@/lib/reports/checklist-status-labels"

const statusTones: Record<string, SpartaStatusTone> = {
  DRAFT: "neutral",
  NEEDS_REVISION: "revision",
  PENDING_COORD: "coordinator",
  PENDING_MANAGER: "manager",
  PENDING_REQUESTER: "requester",
  WAITING_PJU: "warning",
  WAITING_PB: "warning",
  WAITING_PARTS: "warning",
  IN_PROGRESS: "info",
  COMPLETED: "success",
  REJECTED: "danger",
  OVERDUE: "danger",
}

export function ChecklistStatusBadge({
  status,
  payload,
}: {
  status: string
  /** V14.6N: optional report payload so WAITING_PARTS without spare parts reads "Siap Dikerjakan". */
  payload?: unknown
}) {
  const label = status === "OVERDUE" ? "Terlewat" : getChecklistStatusLabel(status, payload)

  const tone = Object.prototype.hasOwnProperty.call(
    statusTones, status
  )
    ? statusTones[status]
    : "neutral"

  return (
    <SpartaStatusBadge
      label={label}
      tone={tone}
      showCheck={status === "COMPLETED"}
    />
  )
}
