import { Check } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { WORK_PERMIT_STATUS_LABELS } from "@/lib/work-permits/status-labels"

export type SpartaStatusTone =
  | "neutral"
  | "success"
  | "danger"
  | "warning"
  | "info"
  | "revision"
  | "coordinator"
  | "manager"
  | "requester"

// V14.6L: brand palette only. Waiting stages are neutral (the label names who), the active/in-progress
// state is brand orange, and only three semantic hues remain: green done, amber needs attention, red rejected.
const toneClasses: Record<SpartaStatusTone, string> = {
  neutral: "border-stone-200 bg-stone-100 text-stone-700",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  danger: "border-red-200 bg-red-50 text-red-800",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  info: "border-orange-200 bg-brand-soft text-brand-strong",
  revision: "border-amber-300 bg-amber-50 text-amber-900",
  coordinator: "border-stone-200 bg-stone-100 text-stone-800",
  manager: "border-stone-200 bg-stone-100 text-stone-800",
  requester: "border-stone-200 bg-stone-100 text-stone-800",
}

type SpartaStatusBadgeProps = {
  label: string
  tone?: SpartaStatusTone
  showCheck?: boolean
  className?: string
}

export function SpartaStatusBadge({
  label,
  tone = "neutral",
  showCheck = false,
  className,
}: SpartaStatusBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "h-auto min-h-6 max-w-full whitespace-normal rounded-full px-2.5 py-1 text-left text-xs leading-snug",
        toneClasses[tone],
        className,
      )}
    >
      {showCheck && (
        <Check data-icon="inline-start" aria-hidden="true" />
      )}
      {label}
    </Badge>
  )
}

const permitTones: Record<string, SpartaStatusTone> = {
  PENDING_MANAGER: "manager",
  PENDING_P2K3: "manager",
  PENDING_SECRETARY: "coordinator",
  APPROVED: "success",
  COMPLETED: "success",
  NEEDS_REVISION: "warning",
  REJECTED: "danger",
  EXPIRED: "danger",
}

export function WorkPermitStatusBadge({
  status,
  className,
}: {
  status?: string | null
  className?: string
}) {
  const label = !status
    ? "Perlu diajukan"
    : Object.prototype.hasOwnProperty.call(
        WORK_PERMIT_STATUS_LABELS, status
      )
      ? WORK_PERMIT_STATUS_LABELS[
          status as keyof typeof WORK_PERMIT_STATUS_LABELS
        ]
      : status

  const tone =
    status && Object.prototype.hasOwnProperty.call(permitTones, status)
      ? permitTones[status]
      : "neutral"

  return (
    <SpartaStatusBadge
      label={label}
      tone={tone}
      showCheck={status === "APPROVED" || status === "COMPLETED"}
      className={className}
    />
  )
}
