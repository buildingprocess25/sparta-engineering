import { AlertCircle, Check, Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

export type ChecklistUploadNoticeState = {
  tone: "loading" | "success" | "error"
  message: string
}

/**
 * U5b: the floating photo-upload status shared by every checklist form (previously copied into 11 forms).
 * Failure is red, never orange (DESIGN.md Orange-Means-Act Rule).
 */
export function ChecklistUploadNotice({ notice }: { notice: ChecklistUploadNoticeState | null | undefined }) {
  if (!notice) return null
  const Icon = notice.tone === "loading" ? Loader2 : notice.tone === "success" ? Check : AlertCircle

  return (
    <div
      role={notice.tone === "error" ? "alert" : "status"}
      aria-live={notice.tone === "error" ? "assertive" : "polite"}
      className={cn(
        "fixed left-1/2 top-[max(1rem,env(safe-area-inset-top))] z-50 flex w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 items-center gap-2 rounded-lg border px-4 py-3 text-sm font-semibold",
        notice.tone === "loading" && "border-border bg-card text-foreground",
        notice.tone === "success" && "border-emerald-200 bg-emerald-50 text-emerald-800",
        notice.tone === "error" && "border-red-200 bg-red-50 text-red-800",
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "size-4 shrink-0",
          notice.tone === "loading" && "animate-spin text-brand-strong motion-reduce:animate-none",
          notice.tone === "success" && "text-emerald-700",
          notice.tone === "error" && "text-red-700",
        )}
      />
      <span>{notice.message}</span>
    </div>
  )
}
