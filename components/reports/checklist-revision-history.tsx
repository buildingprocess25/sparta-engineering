import type { ChecklistRevisionHistory } from "@/lib/reports/checklist-revision-history"

const STAGE_LABELS: Record<string, string> = {
  PENDING_COORD: "BEC",
  PENDING_MANAGER: "BNM Manager",
  PENDING_REQUESTER: "Requester",
}

function workScopeLabel(workScope: ChecklistRevisionHistory["workScope"]) {
  if (!workScope) return null
  if (workScope.scope === "ADMINISTRATIVE") return "Revisi administratif · tanpa izin kerja baru"
  const source = workScope.requiredBy === "REVIEWER" ? "diminta reviewer" : "dinyatakan BES"
  return `Pemeriksaan ulang / pekerjaan fisik (${source}) · izin tambahan ${workScope.permitCode ?? "tidak tercatat"}`
}

export function RevisionHistory({ revisions }: { revisions: ChecklistRevisionHistory[] }) {
  if (!revisions.length) return null

  const formatDate = (date: string) => new Date(date).toLocaleString("id-ID", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta",
  })

  return (
    <section className="space-y-3" aria-labelledby="revision-history-title">
      <h3 id="revision-history-title" className="text-sm font-bold text-foreground">Riwayat Revisi</h3>
      {revisions.map((revision) => (
        <article key={revision.id} className="space-y-2 rounded-lg border border-border bg-white p-4 text-sm">
          <p className="font-semibold text-foreground">
            {revision.reviewerName ? `${revision.reviewerName} (${revision.reviewerId})` : "Reviewer tidak tercatat"}
            {revision.reviewStage && ` · ${STAGE_LABELS[revision.reviewStage] ?? revision.reviewStage}`}
            {revision.requestedAt && ` · ${formatDate(revision.requestedAt)}`}
          </p>
          <p className="whitespace-pre-wrap break-words text-muted-foreground">{revision.reason ?? "Alasan revisi sebelumnya tidak tersimpan."}</p>
          {workScopeLabel(revision.workScope) && (
            <p className="text-xs font-medium text-muted-foreground">{workScopeLabel(revision.workScope)}</p>
          )}
          {revision.resubmittedAt && (
            <details>
              <summary className="cursor-pointer font-semibold text-foreground">
                Dikirim ulang {formatDate(revision.resubmittedAt)} · {revision.changes.length} perubahan
              </summary>
              {revision.changes.length > 0 && (
                <dl className="mt-2 divide-y divide-border">
                  {revision.changes.map((change, index) => (
                    <div key={`${change.field}-${index}`} className="grid gap-1 py-2 sm:grid-cols-3">
                      <dt className="font-medium text-foreground">{change.field}</dt>
                      <dd className="break-words text-muted-foreground">Sebelum {change.before}</dd>
                      <dd className="break-words text-foreground">Sesudah {change.after}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </details>
          )}
        </article>
      ))}
    </section>
  )
}
