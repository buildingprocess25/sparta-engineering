import {
  SpartaStatusBadge,
  type SpartaStatusTone,
} from "@/components/shared/sparta-status-badge"

import { CHECKLIST_STATUS_LABELS } from "@/lib/reports/checklist-status-labels"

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
}: {
  status: string
}) {
  const label = status === "OVERDUE"
    ? "Terlewat"
    : Object.prototype.hasOwnProperty.call(
        CHECKLIST_STATUS_LABELS, status
      )
      ? CHECKLIST_STATUS_LABELS[status]
      : status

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
