import { redirect } from "next/navigation"

import { ReviewerShell } from "@/components/reviewer/reviewer-shell"
import { getManagerWorkPermits } from "@/lib/actions/work-permit"
import { WorkPermitsView } from "@/components/manager-dashboard/work-permits-view"
import { getWorkPermitUser } from "@/lib/work-permits/current-user"

export const dynamic = "force-dynamic"

export default async function WorkPermitsPage({ searchParams }: { searchParams: Promise<{ permitCode?: string }> }) {
  const [user, query] = await Promise.all([getWorkPermitUser(), searchParams])

  if (!user) {
    redirect("/login")
  }

  // Jika teknisi ES masuk ke rute ini, arahkan ke form pengisian izin kerja mereka
  if (user.role === "ES") {
    redirect("/dashboard/reports/new/work-permit")
  }

  if (user.role !== "MANAGER") redirect("/dashboard")

  const permitCode = typeof query.permitCode === "string" ? query.permitCode : undefined
  const permits = await getManagerWorkPermits()

  return (
    <ReviewerShell
      userEmail={user.email ?? undefined}
      userRole={user.role}
      breadcrumbs={[{ label: "Izin Kerja K3" }]}
    >
      <WorkPermitsView
        key={permitCode ?? "list"}
        initialPermits={permits}
        initialPermitCode={permitCode}
        viewerRole={user.role}
        userEmail={user.email ?? undefined}
      />
    </ReviewerShell>
  )
}
