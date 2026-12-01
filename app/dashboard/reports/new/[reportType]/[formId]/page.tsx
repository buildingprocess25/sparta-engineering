import Link from "next/link"
import { notFound, redirect } from "next/navigation"

import { SharedChecklistForm } from "@/components/es-dashboard/shared-checklist-form"
import { FrmTsm004Form } from "@/components/es-dashboard/frm-tsm-004-form"
import { FrmTs016Form } from "@/components/es-dashboard/frm-ts-016-form"
import { FrmTsm001Form } from "@/components/es-dashboard/frm-tsm-001-form"
import { FrmTsm006Form } from "@/components/es-dashboard/frm-tsm-006-form"
import { FrmTsm007Form } from "@/components/es-dashboard/frm-tsm-007-form"
import { FrmTs062Form } from "@/components/es-dashboard/frm-ts-062-form"
import { FrmTs043Form } from "@/components/es-dashboard/frm-ts-043-form"
import { FrmTs045Form } from "@/components/es-dashboard/frm-ts-045-form"
import { FrmTs029Form } from "@/components/es-dashboard/frm-ts-029-form"
import { FrmTs022Form } from "@/components/es-dashboard/frm-ts-022-form"
import { FrmTsm013Form } from "@/components/es-dashboard/frm-tsm-013-form"
import { FrmTs064Form } from "@/components/es-dashboard/frm-ts-064-form"
import { FrmTsm008Form } from "@/components/es-dashboard/frm-tsm-008-form"
import { FrmTs063Form } from "@/components/es-dashboard/frm-ts-063-form"
import { FrmTs041Form } from "@/components/es-dashboard/frm-ts-041-form"
import { FrmTs028Form } from "@/components/es-dashboard/frm-ts-028-form"
import { ReportFlowShell } from "@/components/es-dashboard/report-flow-shell"
import { CHECKLIST_PERIODS, getChecklistFormConfig, getFormsForRoom } from "@/lib/checklist-config"
import type { ChecklistPeriodType } from "@/lib/es-dashboard-types"
import { getCurrentPeriodKey } from "@/lib/date-utils"
import { getPrisma } from "@/lib/prisma"
import { reserveChecklistDraft } from "@/lib/reports/drive-draft-service"
import { createPrismaChecklistDraftRepository } from "@/lib/reports/drive-draft-prisma-repository"
import { submitChecklistAction, submitChecklistRevisionAction } from "@/lib/actions/checklist"
import type { ChecklistPayload } from "@/lib/checklists/payload"
import { isFrmTsm001Payload } from "@/lib/checklists/payload-001"
import { isFrmTsm004Payload } from "@/lib/checklists/payload-004"
import { asPayloadRecord } from "@/lib/reports/checklist-follow-up"
import { editableChecklistOwner } from "@/lib/reports/checklist-submission"
import { findRevisionWorkLog, reviewerRequiresFieldWork } from "@/lib/reports/revision-permit"
import { getActiveWorkPermit } from "@/lib/work-permits/active-permit"
import { getWorkPermitUser } from "@/lib/work-permits/current-user"
import { buttonVariants } from "@/components/ui/button"

export const dynamic = "force-dynamic"
// V14.6M: Google Drive uploads and PDF generation can exceed the platform default on a cold start.
export const maxDuration = 60

type DynamicFormPageProps = {
  params: Promise<{
    reportType: string
    formId: string
  }>
  searchParams: Promise<{
    areaId?: string
    roomId?: string
    period?: string
    taskId?: string
    revision?: string
    fieldWork?: string
  }>
}

const FORM_META: Record<string, { eyebrow: string; title: string; description: string }> = {
  "frm-tsm-001": {
    eyebrow: "FRM_TSM_001",
    title: "Checklist Test ATS & Pemantauan Genset",
    description: "Pemantauan pengoperasian genset dan pengujian fungsi Automatic Transfer Switch (ATS).",
  },
  "frm-tsm-002": {
    eyebrow: "FRM_TSM_002",
    title: "Checklist Warehouse / Peralatan",
    description: "Pilih kondisi setiap item. Khusus item yang rusak wajib menyertakan foto sebagai bukti.",
  },
  "frm-tsm-003": {
    eyebrow: "FRM_TSM_003",
    title: "Checklist Ruangan",
    description: "Pilih kondisi setiap item. Khusus item yang rusak wajib menyertakan foto sebagai bukti.",
  },
  "frm-tsm-004": {
    eyebrow: "FRM_TSM_004",
    title: "Pemakaian Daya/KWH",
    description: "Isi data tegangan (R, S, T) secara akurat.",
  },
  "frm-tsm-005": {
    eyebrow: "FRM_TSM_005",
    title: "Checklist Bangunan & Penunjang / Pompa",
    description: "Pilih kondisi setiap item. Khusus item yang rusak wajib menyertakan foto sebagai bukti.",
  },
  "frm-ts-016": {
    eyebrow: "FRM_TS_016",
    title: "Checklist Pallet Mover Monthly",
    description: "Inspeksi bulanan pallet mover: 12 kategori komponen mekanikal, elektrikal, hidrolik & fungsional.",
  },
  "frm-tsm-006": {
    eyebrow: "FRM_TSM_006",
    title: "Checklist Hydrant",
    description: "Inspeksi mingguan, bulanan, dan 6-bulanan sistem proteksi kebakaran hydrant.",
  },
  "frm-ts-062": {
    eyebrow: "FRM_TS_062",
    title: "Checklist Hand Pallet",
    description: "Inspeksi bulanan hand pallet: identity unit, painting, body & structure, wheels, hydraulics, dan functional test.",
  },
  "frm-tsm-007": {
    eyebrow: "FRM_TSM_007",
    title: "Checklist Pembangkit Listrik Tenaga Surya (PLTS)",
    description: "Inspeksi 1 bulanan dan 3 bulanan sistem panel surya: panel atap, DC protection, inverter, combiner, komunikasi, pembersihan panel, dan jalur kabel.",
  },
  "frm-ts-043": {
    eyebrow: "FRM_TS_043",
    title: "Checklist Forklift Weekly",
    description: "Inspeksi mingguan unit forklift: cleaning handle, dashboard, cooling fan, traction motor, motor pump, dan wheel.",
  },
  "frm-ts-045": {
    eyebrow: "FRM_TS_045",
    title: "Checklist Pallet Mover Weekly",
    description: "Inspeksi mingguan unit pallet mover: handle operation, access modul room, cooling fan, distribution panel, traction motor, motor pump, dan wheel.",
  },
  "frm-ts-041": {
    eyebrow: "FRM_TS_041",
    title: "Checklist Conveyor",
    description: "Inspeksi pemeliharaan rutin unit conveyor.",
  },
  "frm-ts-063": {
    eyebrow: "FRM_TS_063",
    title: "Checklist Exhaust Fan",
    description: "Inspeksi pemeliharaan rutin unit exhaust fan.",
  },
  "frm-ts-022": {
    eyebrow: "FRM_TS_022",
    title: "Checklist Genset",
    description: "Inspeksi pemeliharaan operasional genset.",
  },
  "frm-ts-029": {
    eyebrow: "FRM_TS_029",
    title: "Checklist Forklift Monthly",
    description: "Inspeksi bulanan unit forklift.",
  },
  "frm-tsm-013": {
    eyebrow: "FRM_TSM_013",
    title: "Checklist Water Recycle",
    description: "Inspeksi pemeliharaan peralatan instalasi daur ulang air (water recycle).",
  },
  "frm-ts-064": {
    eyebrow: "FRM_TS_064",
    title: "Checklist Table Lifter Monthly",
    description: "Inspeksi bulanan unit table lifter gudang.",
  },
  "frm-tsm-008": {
    eyebrow: "FRM_TSM_008",
    title: "Checklist Perawatan Unit Sewa",
    description: "Inspeksi pemeliharaan rutin peralatan unit sewa di warehouse/depo/bulky.",
  },
  "frm-ts-028": {
    eyebrow: "FRM_TS_028",
    title: "Checklist Baterai Pallet Mover",
    description: "Inspeksi bulanan baterai pallet mover: 14 item inspeksi fisik dan pengukuran B.J serta tegangan statis per sel.",
  },
  "frm-ts-068": {
    eyebrow: "FRM_TS_068",
    title: "Checklist Baterai Forklift",
    description: "Inspeksi bulanan baterai forklift: 14 item inspeksi fisik dan pengukuran B.J serta tegangan statis per sel.",
  },
}

function unavailable(
  title: string,
  description: string,
  eyebrow?: string,
  existingReportCode?: string | null,
) {
  return (
    <ReportFlowShell
      eyebrow={eyebrow || "Form"}
      title={title}
      description={description}
    >
      <div className="rounded-2xl border border-border bg-white p-4 text-sm leading-6 text-muted-foreground shadow-sm">
        {existingReportCode ? (
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={`/dashboard/reports/${encodeURIComponent(existingReportCode)}`}
              className={buttonVariants({ size: "lg" })}
            >
              Lihat laporan
            </Link>
            <span>{existingReportCode}</span>
          </div>
        ) : (
          "Kembali ke pemilihan area untuk membuka form checklist yang tersedia."
        )}
      </div>
    </ReportFlowShell>
  )
}

export default async function DynamicFormPage({
  params,
  searchParams,
}: DynamicFormPageProps) {
  const [routeParams, queryParams, user] = await Promise.all([params, searchParams, getWorkPermitUser()])
  
  const { reportType, formId } = routeParams
  
  if (reportType !== "checklist" && reportType !== "repair") {
    return unavailable("Tipe laporan tidak valid", "Jalur yang Anda pilih tidak valid.")
  }
  
  const meta = FORM_META[formId]
  if (!meta) {
    return unavailable("Form tidak dikenali", "Form ID yang dipilih tidak didukung.")
  }

  if (user?.role !== "ES") {
    return unavailable(
      "Sesi tidak valid",
      "Masuk sebagai Engineering Support untuk mengisi checklist.",
      meta.eyebrow
    )
  }
  const formCode = formId.replaceAll("-", "_").toUpperCase() + (reportType === "repair" ? "_REPAIR" : "")
  if (queryParams.revision !== undefined && (typeof queryParams.revision !== "string" || !queryParams.revision.trim())) notFound()
  const revision = queryParams.revision
    ? await getPrisma().checklistReport.findUnique({
        where: { reportCode: queryParams.revision, status: "NEEDS_REVISION", ...editableChecklistOwner(user.NIK) },
        include: {
          area: true, room: true, equipment: true,
          revisions: { where: { resubmittedAt: null }, select: { id: true, reason: true }, take: 1 },
        },
      })
    : null
  if (queryParams.revision && (!revision || (revision.formCode ?? asPayloadRecord(revision.checklistPayload).formCode) !== formCode)) {
    notFound()
  }
  const activePermit = await getActiveWorkPermit(user)
  // V14.6F: an administrative revision can be edited without an active permit. Field work —
  // required by the reviewer, already declared for this revision, or declared now — still needs one.
  const openRevisionId = revision?.revisions[0]?.id
  const reviewerFieldWork = revision ? reviewerRequiresFieldWork(revision.approvalHistory) : false
  const loggedFieldWork = revision && openRevisionId
    ? findRevisionWorkLog(revision.checklistPayload, openRevisionId)?.scope === "FIELD_WORK"
    : false
  const declaredFieldWork = Boolean(revision) && queryParams.fieldWork === "1"
  const fieldWorkRevision = reviewerFieldWork || loggedFieldWork || declaredFieldWork
  if (!activePermit && (!revision || fieldWorkRevision)) {
    redirect(revision
      ? `/dashboard/reports/${queryParams.revision}`
      : queryParams.taskId ? "/dashboard" : "/dashboard/reports/new")
  }

  let area: { id: string; code: string; name: string }
  let periodKey: string
  let reportCode: string
  let roomName: string | undefined
  let checklistPeriod: ChecklistPeriodType | undefined

  if (revision && queryParams.revision) {
    const savedPeriodKey = revision.periodKey ?? asPayloadRecord(revision.checklistPayload).periodKey
    if (typeof savedPeriodKey !== "string" || !savedPeriodKey) notFound()

    area = revision.area
    periodKey = savedPeriodKey
    checklistPeriod = revision.period ?? undefined
    reportCode = queryParams.revision
    roomName = revision.equipment
      ? `${revision.equipment.name}${revision.equipment.unitNo ? ` Unit ${revision.equipment.unitNo}` : ""}`
      : revision.room?.name
  } else {
    const prisma = getPrisma()
    let roomId: string | null
    let selectedPeriod: ChecklistPeriodType
    let equipmentId: string | null = null

    if (queryParams.taskId !== undefined) {
      if (reportType !== "checklist" || typeof queryParams.taskId !== "string" || !queryParams.taskId) notFound()

      const task = await prisma.checklistTask.findUnique({
        where: {
          id: queryParams.taskId,
          status: { not: "CANCELLED" },
          assignment: { userNik: user.NIK, isActive: true },
        },
        include: {
          assignment: {
            include: {
              room: { include: { area: true } },
              equipment: { include: { area: true, room: { include: { area: true } } } },
            },
          },
        },
      })
      if (!task || getChecklistFormConfig(task.assignment.formCode)?.id !== formId) notFound()

      const { equipment, room: assignedRoom } = task.assignment
      const room = assignedRoom ?? equipment?.room
      const taskArea = room?.area ?? equipment?.area
      if (
        !taskArea?.isActive ||
        (room && !room.isActive) ||
        (equipment && (
          !equipment.isActive ||
          equipment.branchName.trim().toLowerCase() !== user.branchName.trim().toLowerCase() ||
          (equipment.areaId && equipment.areaId !== taskArea.id)
        ))
      ) {
        return unavailable(
          "Lokasi tugas belum valid",
          "Hubungi BEC untuk memeriksa area, ruangan, atau aset yang terdaftar pada tugas ini.",
          meta.eyebrow,
        )
      }

      area = taskArea
      roomId = room?.id ?? null
      equipmentId = equipment?.id ?? null
      roomName = equipment
        ? `${equipment.name}${equipment.unitNo ? ` Unit ${equipment.unitNo}` : ""}`
        : room?.name
      selectedPeriod = task.assignment.period
      periodKey = task.periodKey
    } else {
      const { areaId, roomId: selectedRoomId, period } = queryParams
      if (
        typeof areaId !== "string" || !areaId ||
        typeof selectedRoomId !== "string" || !selectedRoomId ||
        !CHECKLIST_PERIODS.includes(period as ChecklistPeriodType)
      ) {
        return unavailable(
          "Pilihan checklist belum lengkap",
          "Pilih area, periode, dan ruangan dari daftar yang tersedia.",
          meta.eyebrow,
        )
      }

      selectedPeriod = period as ChecklistPeriodType
      const room = await prisma.room.findUnique({
        where: { id: selectedRoomId, areaId, isActive: true, area: { isActive: true } },
        include: { area: true, formAvailabilities: true },
      })
      if (!room || !getFormsForRoom(room, selectedPeriod, room.area.type).some((form) => form.id === formId)) {
        return unavailable(
          "Form tidak tersedia",
          "Form ini belum terdaftar untuk area, ruangan, dan periode yang dipilih.",
          meta.eyebrow,
        )
      }

      area = room.area
      roomName = room.name
      roomId = room.id
      periodKey = getCurrentPeriodKey(selectedPeriod)
    }

    checklistPeriod = selectedPeriod

    const draft = await reserveChecklistDraft(
      createPrismaChecklistDraftRepository(),
      {
        authorId: user.NIK,
        areaId: area.id,
        roomId,
        areaCode: area.code,
        formCode: formCode,
        period: selectedPeriod,
        periodKey,
        taskId: queryParams.taskId || null,
        equipmentId: equipmentId || null,
      },
    )
    if ("unavailable" in draft) {
      if (draft.unavailable === "follow-up") {
        redirect(`/dashboard/reports/${encodeURIComponent(draft.existingReportCode)}/follow-up`)
      }
      if (draft.unavailable === "submitted") {
        return unavailable(
          "Checklist Sudah Disubmit",
          draft.existingReportCode
            ? "Laporan untuk periode ini sudah dikirim. Buka detail untuk melihat statusnya."
            : "Laporan untuk periode ini sudah dikirim. Hubungi BEC untuk memeriksa nomor laporannya.",
          meta.eyebrow,
          draft.existingReportCode,
        )
      }

      return unavailable(
        "Draft checklist perlu diperiksa",
        draft.unavailable === "legacy"
          ? "Draft lama berisi data dengan form atau periode yang berbeda. Hubungi BEC untuk meninjau draft ini."
          : "Sudah ada laporan yang memakai tugas atau kombinasi ruangan, form, dan periode ini. Hubungi BEC untuk memeriksa penugasannya.",
        meta.eyebrow,
      )
    }
    reportCode = draft.reportCode
  }

  const savedPayload = revision?.checklistPayload
  const initialChecklist = revision ? savedPayload as unknown as ChecklistPayload : undefined
  const formProps = {
    reportCode,
    areaCode: area.code,
    periodKey,
    watermarkUserLabel: `${user.name} (${user.NIK})`,
    watermarkUserRole: user.role,
    submitAction: revision
      ? submitChecklistRevisionAction.bind(null, reportCode, revision.updatedAt.toISOString(), declaredFieldWork)
      : submitChecklistAction,
  }

  const isRepair = reportType === "repair"

  return (
    <ReportFlowShell
      backHref={revision ? `/dashboard/reports/${reportCode}` : undefined}
      backLabel={revision ? "Kembali ke Detail Laporan" : undefined}
      eyebrow={
        <>
          <span>{meta.eyebrow}</span>
          {isRepair && (
            <>
              <span className="text-white font-normal"> - </span>
              <span>PERBAIKAN</span>
            </>
          )}
        </>
      }
      title={revision ? `Perbaiki Laporan ${reportCode}` : roomName ? `Checklist ${roomName}` : meta.title}
      description={isRepair && formId !== "frm-tsm-004" ? "Pilih item yang rusak dan wajib sertakan foto." : meta.description}
    >
      {revision && (
        <div className="mb-4 space-y-1 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-stone-800">
          <p className="font-semibold">{roomName || area.name} · {periodKey}</p>
          <p className="whitespace-pre-wrap break-words">{revision.revisions[0]?.reason ?? "Alasan revisi sebelumnya tidak tersimpan."}</p>
        </div>
      )}
      {revision && (
        <div className="mb-4 space-y-2 rounded-xl border border-stone-200 bg-white p-4 text-sm text-stone-800">
          {reviewerFieldWork ? (
            <p>
              <span className="font-semibold">Reviewer meminta pemeriksaan ulang atau pekerjaan fisik di lapangan.</span>{" "}
              Izin kerja aktif wajib dan dicatat sebagai izin tambahan. Izin asli laporan tetap tersimpan.
            </p>
          ) : fieldWorkRevision ? (
            <>
              <p>
                <span className="font-semibold">Revisi dengan pemeriksaan ulang atau pekerjaan fisik baru.</span>{" "}
                Izin kerja aktif dicatat sebagai izin tambahan. Izin asli laporan tetap tersimpan.
              </p>
              {!loggedFieldWork && (
                <Link href={`?revision=${encodeURIComponent(reportCode)}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  Kembali ke revisi administratif
                </Link>
              )}
            </>
          ) : (
            <>
              <p>
                <span className="font-semibold">Revisi administratif.</span>{" "}
                Koreksi catatan, kesalahan input, estimasi, atau penambahan foto bukti pekerjaan yang sudah dilakukan tidak memerlukan izin kerja baru.
              </p>
              <p className="text-stone-600">
                Jika Anda melakukan pemeriksaan ulang, pengukuran baru, atau pekerjaan fisik, pilih opsi di bawah sebelum mengubah isian. Izin kerja aktif wajib.
              </p>
              {activePermit ? (
                <Link href={`?revision=${encodeURIComponent(reportCode)}&fieldWork=1`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  Ada pemeriksaan ulang / pekerjaan fisik baru
                </Link>
              ) : (
                <Link href="/dashboard/reports/new/work-permit" className={buttonVariants({ variant: "outline", size: "sm" })}>
                  Pekerjaan fisik baru memerlukan Izin Kerja aktif
                </Link>
              )}
            </>
          )}
        </div>
      )}
      {activePermit && (!revision || fieldWorkRevision) && (
        <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-2.5 text-xs text-emerald-900 shadow-2xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-stone-700">Nomor Izin Kerja K3 (MED/003):</span>
            <span className="font-mono font-bold text-emerald-950 bg-emerald-100/90 px-2 py-0.5 rounded border border-emerald-300">
              {activePermit.permitCode}
            </span>
          </div>
          <span className="inline-flex items-center self-start sm:self-auto rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200">
            Terverifikasi (Disetujui Lengkap)
          </span>
        </div>
      )}
      {formId === "frm-tsm-001" ? (
        <FrmTsm001Form
          {...formProps}
          initialPayload={isFrmTsm001Payload(savedPayload) ? savedPayload : undefined}
          areaName={roomName ? `${area.name} - ${roomName}` : area.name}
          formCode={formCode as "FRM_TSM_001" | "FRM_TSM_001_REPAIR"}
          isRepairMode={isRepair}
        />
      ) : formId === "frm-tsm-004" ? (
        <FrmTsm004Form
          {...formProps}
          initialPayload={isFrmTsm004Payload(savedPayload) ? savedPayload : undefined}
          formCode={formCode as "FRM_TSM_004" | "FRM_TSM_004_REPAIR"}
        />
      ) : formId === "frm-ts-016" ? (
        <FrmTs016Form
          {...formProps}
          initialPayload={initialChecklist}
          areaName={roomName ? `${area.name} - ${roomName}` : area.name}
          formCode={formCode}
          isRepairMode={isRepair}
        />
      ) : formId === "frm-tsm-006" ? (
        <FrmTsm006Form
          {...formProps}
          checklistPeriod={checklistPeriod}
          initialPayload={initialChecklist}
          areaName={roomName ? `${area.name} - ${roomName}` : area.name}
          formCode={formCode}
          isRepairMode={isRepair}
        />
      ) : formId === "frm-ts-062" ? (
        <FrmTs062Form
          {...formProps}
          initialPayload={initialChecklist}
          areaName={roomName ? `${area.name} - ${roomName}` : area.name}
          formCode={formCode}
          isRepairMode={isRepair}
        />
      ) : formId === "frm-tsm-007" ? (
        <FrmTsm007Form
          {...formProps}
          checklistPeriod={checklistPeriod}
          initialPayload={initialChecklist}
          areaName={roomName ? `${area.name} - ${roomName}` : area.name}
          formCode={formCode}
          isRepairMode={isRepair}
        />
      ) : formId === "frm-ts-043" ? (
        <FrmTs043Form
          {...formProps}
          initialPayload={initialChecklist}
          areaName={roomName ? `${area.name} - ${roomName}` : area.name}
          formCode={formCode}
          isRepairMode={isRepair}
        />
      ) : formId === "frm-ts-045" ? (
        <FrmTs045Form
          {...formProps}
          initialPayload={initialChecklist}
          areaName={roomName ? `${area.name} - ${roomName}` : area.name}
          formCode={formCode}
          isRepairMode={isRepair}
        />
      ) : formId === "frm-ts-029" ? (
        <FrmTs029Form
          {...formProps}
          initialPayload={initialChecklist}
          areaName={roomName ? `${area.name} - ${roomName}` : area.name}
          formCode={formCode}
          isRepairMode={isRepair}
        />
      ) : formId === "frm-ts-022" ? (
        <FrmTs022Form
          {...formProps}
          initialPayload={initialChecklist}
          areaName={roomName ? `${area.name} - ${roomName}` : area.name}
          formCode={formCode}
          isRepairMode={isRepair}
        />
      ) : formId === "frm-tsm-013" ? (
        <FrmTsm013Form
          {...formProps}
          initialPayload={initialChecklist}
          areaName={roomName ? `${area.name} - ${roomName}` : area.name}
          formCode={formCode}
          isRepairMode={isRepair}
        />
      ) : formId === "frm-ts-064" ? (
        <FrmTs064Form
          {...formProps}
          initialPayload={initialChecklist}
          areaName={roomName ? `${area.name} - ${roomName}` : area.name}
          formCode={formCode}
          isRepairMode={isRepair}
        />
      ) : formId === "frm-tsm-008" ? (
        <FrmTsm008Form
          {...formProps}
          initialPayload={initialChecklist}
          areaName={roomName ? `${area.name} - ${roomName}` : area.name}
          formCode={formCode}
          isRepairMode={isRepair}
        />
      ) : formId === "frm-ts-063" ? (
        <FrmTs063Form
          {...formProps}
          initialPayload={initialChecklist}
          areaName={roomName ? `${area.name} - ${roomName}` : area.name}
          formCode={formCode}
          isRepairMode={isRepair}
        />
      ) : formId === "frm-ts-041" ? (
        <FrmTs041Form
          {...formProps}
          initialPayload={initialChecklist}
          areaName={roomName ? `${area.name} - ${roomName}` : area.name}
          formCode={formCode}
          isRepairMode={isRepair}
        />
      ) : formId === "frm-ts-028" || formId === "frm-ts-068" ? (
        <FrmTs028Form
          {...formProps}
          initialPayload={initialChecklist}
          areaName={roomName ? `${area.name} - ${roomName}` : area.name}
          formCode={formCode}
          isRepairMode={isRepair}
        />
      ) : (
        <SharedChecklistForm
          {...formProps}
          initialPayload={initialChecklist}
          areaName={area.name}
          roomName={roomName}
          formCode={formCode}
        />
      )}
    </ReportFlowShell>
  )
}
