import { NextRequest, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { getPrisma } from "@/lib/prisma"
import { ACTIVE_WORK_PERMIT_REQUIRED, getActiveWorkPermit } from "@/lib/work-permits/active-permit"
import { getWorkPermitUser } from "@/lib/work-permits/current-user"
import { REVISION_ROUTE_ERRORS, saveChecklistFollowUp } from "@/lib/reports/checklist-submission"
import { generateAndUploadReportPdf } from "@/lib/reports/drive-pdf-service"

// V14.6M: Google Drive uploads and PDF generation can exceed the platform default on a cold start.
export const maxDuration = 60

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ reportCode: string }> }
) {
  try {
    const { reportCode } = await params
    const user = await getWorkPermitUser()
    if (user?.role !== "ES") {
      return NextResponse.json({ message: "Sesi tidak valid." }, { status: 401 })
    }

    const body = await req.json().catch(() => null)
    const { items, version } = body ?? {}

    if (!Array.isArray(items) || typeof version !== "string") {
      return NextResponse.json(
        { message: "Data items tidak valid." },
        { status: 400 }
      )
    }

    // V14.6F: the service decides whether this save needs a permit (initial follow-up or field-work revision).
    const permit = await getActiveWorkPermit(user)
    const result = await saveChecklistFollowUp(getPrisma(), {
      reportCode, authorId: user.NIK, permitId: permit?.id ?? null, permitCode: permit?.permitCode ?? null, version, items,
    })
    if (result === "PERMIT_REQUIRED") {
      return NextResponse.json({ message: ACTIVE_WORK_PERMIT_REQUIRED }, { status: 403 })
    }
    if (result === "NOT_FOUND") {
      return NextResponse.json(
        { message: "Laporan tidak ditemukan." },
        { status: 404 }
      )
    }

    if (result === "CONFLICT") {
      return NextResponse.json({ message: "Laporan sudah berubah. Muat ulang sebelum menyimpan." }, { status: 409 })
    }
    if (result === "INVALID") {
      return NextResponse.json({ message: "Periksa kembali jenis tindak lanjut, jumlah, dan harga yang diisi." }, { status: 400 })
    }
    if (result === "INVALID_REVISION_HISTORY" || result === "REQUESTER_NOT_REQUIRED") {
      return NextResponse.json({ message: REVISION_ROUTE_ERRORS[result] }, { status: 409 })
    }

    try {
      await generateAndUploadReportPdf(reportCode)
    } catch (error) {
      console.error(`[PDF Auto-Generate Error] on report ${reportCode}:`, error)
    }

    revalidatePath("/dashboard")
    revalidatePath("/dashboard/reports")
    revalidatePath("/dashboard/activity")
    revalidatePath(`/dashboard/reports/${reportCode}`)
    revalidatePath(`/dashboard/reports/${reportCode}/follow-up`)

    const saved = await getPrisma().checklistReport.findUnique({ where: { reportCode }, select: { status: true } })
    return NextResponse.json({ ok: true, status: saved?.status })
  } catch (error) {
    console.error("Error saving follow-up form:", error)
    return NextResponse.json(
      { message: "Gagal menyimpan form tindak lanjut." },
      { status: 500 }
    )
  }
}
