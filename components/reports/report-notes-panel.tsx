import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { ReportNote, ReportNoteSection, ReviewerNote } from "@/lib/reports/report-notes"

const SECTION_TITLES: Record<ReportNoteSection, string> = {
  ADMIN: "Catatan pengajuan BES",
  ITEM: "Catatan per item",
  FOLLOW_UP: "Catatan tindak lanjut",
}

const DECISION_VARIANTS: Record<string, "secondary" | "destructive" | "outline"> = {
  approve: "secondary",
  reject_revision: "outline",
  reject: "destructive",
}

function formatNoteTime(value: string) {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) return ""
  return `${date.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })} WIB`
}

export type ReportNotesPanelProps = {
  reportNotes: ReportNote[]
  reviewerNotes: ReviewerNote[]
  title?: string
  description?: string
  /** Hide per-item notes when the host view already shows them next to each item. */
  showItemNotes?: boolean
  emptyText?: string
}

/** Read-only list of every BES note and reviewer note (approval, revision, rejection) for one report. */
export function ReportNotesPanel({
  reportNotes,
  reviewerNotes,
  title = "Catatan Laporan",
  description = "Seluruh catatan BES dan reviewer yang tersimpan pada laporan ini.",
  showItemNotes = true,
  emptyText = "Belum ada catatan pada laporan ini.",
}: ReportNotesPanelProps) {
  const visibleNotes = showItemNotes ? reportNotes : reportNotes.filter((note) => note.section !== "ITEM")
  const sections = (Object.keys(SECTION_TITLES) as ReportNoteSection[])
    .map((section) => ({ section, notes: visibleNotes.filter((note) => note.section === section) }))
    .filter((group) => group.notes.length > 0)

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-4">
          {sections.length === 0 && reviewerNotes.length === 0 && (
            <p className="text-xs text-muted-foreground">{emptyText}</p>
          )}
          {sections.map(({ section, notes }) => (
            <section key={section} aria-label={SECTION_TITLES[section]} className="flex flex-col gap-2">
              <h4 className="text-xs font-semibold text-foreground">{SECTION_TITLES[section]}</h4>
              <ul className="flex flex-col gap-2">
                {notes.map((note) => (
                  <li
                    key={note.key}
                    className={note.tone === "warning" ? "rounded-lg border border-destructive/40 bg-destructive/10 p-3" : "rounded-lg border bg-muted/40 p-3"}
                  >
                    <p className="text-[11px] font-medium text-muted-foreground">{note.label}</p>
                    <p className={note.tone === "warning" ? "mt-1 whitespace-pre-wrap break-words text-xs font-semibold text-destructive" : "mt-1 whitespace-pre-wrap break-words text-xs text-foreground"}>{note.text}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {reviewerNotes.length > 0 && (
            <section aria-label="Catatan reviewer" className="flex flex-col gap-2">
              <h4 className="text-xs font-semibold text-foreground">Catatan reviewer</h4>
              <ol className="flex flex-col gap-2">
                {reviewerNotes.map((note) => (
                  <li key={note.key} className="rounded-lg border bg-muted/40 p-3">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="font-semibold text-foreground">{note.roleLabel}</span>
                      <span>{note.actorName}</span>
                      <Badge variant={DECISION_VARIANTS[note.decision] ?? "outline"}>{note.decisionLabel}</Badge>
                      {note.reportVersion && <span>Versi laporan {note.reportVersion}</span>}
                      {formatNoteTime(note.decidedAt) && <span>{formatNoteTime(note.decidedAt)}</span>}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-xs text-foreground">{note.text}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
