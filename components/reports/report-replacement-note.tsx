import Link from "next/link"
import { ArrowLeftRight } from "lucide-react"

type LinkedReport = { reportCode: string | null } | null | undefined

/** V14.6G.4: link between a permanently rejected report and its replacement. */
export function ReportReplacementNote({ replaces, replacedBy }: { replaces?: LinkedReport; replacedBy?: LinkedReport }) {
  const items = [
    replaces?.reportCode ? { label: "Pengganti untuk", code: replaces.reportCode } : null,
    replacedBy?.reportCode ? { label: "Diganti oleh", code: replacedBy.reportCode } : null,
  ].filter((item): item is { label: string; code: string } => item !== null)
  if (!items.length) return null
  return (
    <>
      {items.map((item) => (
        <span
          key={item.label}
          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-bold text-stone-800"
        >
          <ArrowLeftRight aria-hidden="true" className="size-3.5 text-brand-strong" />
          <span>{item.label}</span>
          <Link href={`/dashboard/reports/${encodeURIComponent(item.code)}`} className="font-mono underline underline-offset-2">
            {item.code}
          </Link>
        </span>
      ))}
    </>
  )
}
