"use client"

import type { ReactNode } from "react"
import { AlertTriangle, CheckCircle2, XCircle, Shield } from "lucide-react"

import { AlertDialog, AlertDialogContent } from "@/components/ui/alert-dialog"

type Tone = "confirm" | "success" | "warning" | "error" | "info"

const tones = {
  confirm: { Icon: Shield, className: "bg-brand-soft text-brand-strong" },
  success: { Icon: CheckCircle2, className: "bg-emerald-50 text-emerald-700" },
  warning: { Icon: AlertTriangle, className: "bg-amber-50 text-amber-700" },
  error: { Icon: XCircle, className: "bg-red-50 text-red-700" },
  info: { Icon: Shield, className: "bg-muted text-muted-foreground" },
} as const

export function SpartaAlertDialog({
  open,
  onOpenChange,
  busy = false,
  tone = "confirm",
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  busy?: boolean
  tone?: Tone
  children: ReactNode
}) {
  const { Icon, className } = tones[tone]
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next) }}>
      <AlertDialogContent
        className="z-[70] max-h-[90dvh] overflow-y-auto rounded-lg bg-white p-5 text-foreground sm:max-w-md"
        aria-busy={busy}
      >
        <div className={`mx-auto grid size-16 place-items-center rounded-full ${className}`}>
          <Icon className="size-9" aria-hidden="true" />
        </div>
        {children}
      </AlertDialogContent>
    </AlertDialog>
  )
}
