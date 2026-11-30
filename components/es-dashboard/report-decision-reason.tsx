import type { EsReportDecisionInfo } from "@/lib/reports/es-navigation-data"

function formatDecisionTime(value: string | null) {
  if (!value) return ""
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })
}

/** Reason, reviewer and time of a revision request or a permanent rejection (V14.6C). */
export function ReportDecisionReason({
  kind,
  info,
}: {
  kind: "revision" | "rejection"
  info: EsReportDecisionInfo
}) {
  const isRevision = kind === "revision"
  const time = formatDecisionTime(info.decidedAt)
  return (
    <div
      className={
        isRevision
          ? "rounded-lg border border-orange-200 bg-orange-50 p-2.5 text-xs text-orange-950"
          : "rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-950"
      }
    >
      <p className="font-semibold">
        {isRevision ? "Revisi diminta" : "Ditolak permanen"} oleh {info.reviewerRole} · {info.reviewerName}
        {time && ` · ${time}`}
      </p>
      <p className="mt-0.5 line-clamp-3 whitespace-pre-wrap break-words">{info.reason}</p>
      {!isRevision && <p className="mt-1">Laporan ini tidak dapat diedit atau dikirim ulang.</p>}
    </div>
  )
}
