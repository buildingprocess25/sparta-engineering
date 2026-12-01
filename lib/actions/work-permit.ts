"use server"

import { revalidatePath } from "next/cache"
import { WorkPermitStatus, type Prisma } from "@/generated/prisma"
import { getPrisma } from "@/lib/prisma"
import { getApplicantWorkPermitScope } from "@/lib/work-permits/access"
import { getWorkPermitPeriod, hasRequiredApprovals } from "@/lib/work-permits/active-period"
import {
  getNextWorkPermitPeriod,
  getWorkPermitCalendarPeriod,
  resolveRequestedWorkPermitDate,
} from "@/lib/work-permits/calendar"
import { getActiveWorkPermit } from "@/lib/work-permits/active-permit"
import { getWorkPermitUser } from "@/lib/work-permits/current-user"
import { getFinalWorkPermitApproval } from "@/lib/work-permits/final-approval"
import { getWorkPermitHistoryHref } from "@/lib/work-permits/history"
import { sendApprovalEmail } from "@/lib/work-permits/email-approval"
import {
  latestWorkPermitReturn,
  nextWorkPermitStatus,
  WORK_PERMIT_APPROVER_LABELS,
  PERIOD_BLOCKING_PERMIT_STATUSES,
  WORK_PERMIT_RESUBMITTED,
  workPermitDecisionNotesError,
  type WorkPermitDecision,
} from "@/lib/work-permits/revision"
import { WORK_PERMIT_STATUS_LABELS } from "@/lib/work-permits/status-labels"
import { resolveWorkPermitEndDate } from "@/lib/work-permits/date-range"

export type WorkPermitInput = {
  kegiatan: string
  lokasi: string
  picSat: string
  kontraktor?: string
  workDate?: string
  /** Tanggal selesai pekerjaan (YYYY-MM-DD); missing = same as workDate. */
  workEndDate?: string
  duration?: string
  targetPeriod?: string
  workers: string[]
  adminReqs?: Record<string, boolean> | string[]
  adminLainnyaText?: string
  hotWork?: { active: boolean; items: Record<string, boolean> | string[]; lainnya?: string }
  workHeight?: { active: boolean; items: Record<string, boolean> | string[]; lainnya?: string }
  confinedSpace?: { active: boolean; items: Record<string, boolean> | string[]; lainnya?: string }
  electrical?: { active: boolean; items: Record<string, boolean> | string[]; lainnya?: string }
  apd?: { items: Record<string, boolean> | string[]; lainnya?: string }
  fireProtection?: { items: Record<string, boolean> | string[]; lainnya?: string }
  catatanPasca?: string
}

export async function submitWorkPermitAction(data: WorkPermitInput) {
  const user = await getWorkPermitUser()
  if (!user) {
    return { ok: false, error: "Sesi tidak valid. Silakan login kembali." }
  }
  if (user.role !== "ES") {
    return { ok: false, error: "Hanya teknisi ES yang dapat mengajukan izin kerja." }
  }

  const requestedDate = resolveRequestedWorkPermitDate(
    data.workDate,
    data.targetPeriod
  )
  if (!requestedDate) {
    return { ok: false, error: "Tanggal kerja atau periode izin tidak valid." }
  }

  const { date: workDateToSave, targetPeriod, codeDate } = requestedDate
  const branchCode = (user.branchName || "SAT").substring(0, 3).toUpperCase()
  const randomSuffix = Math.floor(1000 + Math.random() * 9000)
  const permitCode = `WP-${branchCode}-${codeDate}-${randomSuffix}`

  const safetyPayload = buildSafetyPayload(data, targetPeriod)
  const endDate = resolveWorkPermitEndDate(workDateToSave, data.workEndDate, targetPeriod)
  if (!endDate.ok) return { ok: false, error: endDate.error }

  // V14.6G.3: one permit per applicant per period. A permanently rejected permit does not block.
  const existing = await findPeriodBlockingPermit(user.NIK, targetPeriod)
  if (existing) {
    const label = WORK_PERMIT_STATUS_LABELS[existing.status as keyof typeof WORK_PERMIT_STATUS_LABELS] ?? existing.status
    return {
      ok: false,
      error: existing.status === "NEEDS_REVISION"
        ? `Izin ${existing.permitCode} untuk periode ini sedang diminta revisi. Buka izin tersebut dan kirim ulang, bukan mengajukan izin baru.`
        : `Sudah ada izin ${existing.permitCode} untuk periode ini (${label}). Satu periode hanya boleh memiliki satu izin kerja.`,
    }
  }

  try {
    const permit = await getPrisma().workPermit.create({
      data: {
        permitCode,
        formCode: "SAT/FRM/MED/003_Rev:000_180225",
        kegiatan: data.kegiatan || "Pemeliharaan & Checklist Rutin",
        lokasi: data.lokasi || "Branch",
        picSat: data.picSat || user.NIK,
        kontraktor: data.kontraktor || "INTERNAL",
        workDate: workDateToSave,
        workEndDate: endDate.date,
        duration: data.duration || "1 Hari",
        workers: data.workers || [],
        safetyPayload,
        catatanPasca: data.catatanPasca || null,
        status: "PENDING_MANAGER",
        applicantNik: user.NIK,
        applicantName: user.name,
        approvalHistory: [],
      },
    })

    revalidatePath("/dashboard")
    revalidatePath("/dashboard/work-permits")
    revalidatePath(getWorkPermitHistoryHref())

    return {
      ok: true,
      workPermit: {
        id: permit.id,
        permitCode: permit.permitCode,
        status: permit.status,
      },
    }
  } catch (err) {
    console.error("Failed to submit work permit:", err)
    return { ok: false, error: "Gagal menyimpan form izin kerja ke database." }
  }
}

function buildSafetyPayload(data: WorkPermitInput, targetPeriod: string) {
  return {
    targetPeriod,
    adminReqs: data.adminReqs || [],
    adminLainnyaText: data.adminLainnyaText || "",
    hotWork: data.hotWork || { active: false, items: [] },
    workHeight: data.workHeight || { active: false, items: [] },
    confinedSpace: data.confinedSpace || { active: false, items: [] },
    electrical: data.electrical || { active: false, items: [] },
    apd: data.apd || { items: [] },
    fireProtection: data.fireProtection || { items: [] },
  }
}

async function findPeriodBlockingPermit(applicantNik: string, period: string) {
  const candidates = await getPrisma().workPermit.findMany({
    where: { applicantNik, status: { in: [...PERIOD_BLOCKING_PERMIT_STATUSES] } },
    select: { id: true, permitCode: true, status: true, safetyPayload: true, workDate: true },
    orderBy: { createdAt: "desc" },
  })
  return candidates.find((permit) => getWorkPermitPeriod(permit) === period) ?? null
}

/**
 * V14.6G.3: the applicant resubmits a permit returned with "Minta Revisi".
 * Same permit number, same period; approval restarts from the Manager.
 */
export async function resubmitWorkPermitAction(permitId: string, version: string, data: WorkPermitInput) {
  const user = await getWorkPermitUser()
  if (!user) return { ok: false, error: "Sesi tidak valid. Silakan login kembali." }
  if (user.role !== "ES") return { ok: false, error: "Hanya teknisi ES yang dapat mengirim ulang izin kerja." }
  if (typeof permitId !== "string" || !permitId || typeof version !== "string" || !version) {
    return { ok: false, error: "Data revisi izin kerja tidak valid." }
  }

  const prisma = getPrisma()
  try {
    const result = await prisma.$transaction(async (tx) => {
      const permit = await tx.workPermit.findUnique({ where: { id: permitId } })
      if (!permit || permit.applicantNik !== user.NIK) {
        return { ok: false as const, error: "Izin kerja tidak ditemukan." }
      }
      if (permit.status !== "NEEDS_REVISION") {
        return { ok: false as const, error: "Izin kerja ini tidak sedang diminta revisi." }
      }
      if (permit.updatedAt.toISOString() !== version) {
        return { ok: false as const, error: "Izin kerja sudah berubah. Muat ulang halaman lalu coba lagi." }
      }

      // The period is fixed: a revision corrects the content, it does not move the permit to another month.
      const period = getWorkPermitPeriod(permit)
      const requested = resolveRequestedWorkPermitDate(data.workDate, period)
      if (!requested || (data.targetPeriod && data.targetPeriod !== period)) {
        return { ok: false as const, error: "Periode izin kerja tidak dapat diubah saat revisi." }
      }
      const endDate = resolveWorkPermitEndDate(requested.date, data.workEndDate, period)
      if (!endDate.ok) return { ok: false as const, error: endDate.error }

      const now = new Date()
      const history = Array.isArray(permit.approvalHistory)
        ? (permit.approvalHistory as Array<Record<string, unknown>>)
        : []
      const resubmitEntry = {
        actorNik: user.NIK,
        actorName: user.name,
        accountRole: user.role,
        approvalRole: "APPLICANT",
        stage: "NEEDS_REVISION",
        decision: WORK_PERMIT_RESUBMITTED,
        notes: "",
        decidedAt: now.toISOString(),
      }

      const { count } = await tx.workPermit.updateMany({
        where: { id: permit.id, status: "NEEDS_REVISION", updatedAt: permit.updatedAt },
        data: {
          kegiatan: data.kegiatan || permit.kegiatan,
          lokasi: data.lokasi || permit.lokasi,
          picSat: data.picSat || permit.picSat,
          kontraktor: data.kontraktor || permit.kontraktor,
          workDate: requested.date,
          workEndDate: endDate.date,
          duration: data.duration || permit.duration,
          workers: data.workers || [],
          safetyPayload: buildSafetyPayload(data, period),
          catatanPasca: data.catatanPasca || null,
          status: "PENDING_MANAGER",
          managerNik: null,
          managerSignedAt: null,
          managerNotes: null,
          applicantNotificationReadAt: null,
          approvalHistory: [...history, resubmitEntry] as Prisma.InputJsonValue,
          updatedAt: now,
        },
      })
      if (!count) return { ok: false as const, error: "Izin kerja sudah berubah. Muat ulang halaman lalu coba lagi." }

      // Links from the previous round must never be reusable, even when the permit reaches that stage again.
      await tx.workPermitApprovalToken.updateMany({
        where: { permitId: permit.id, usedAt: null },
        data: { expiresAt: now },
      })

      return { ok: true as const, workPermit: { id: permit.id, permitCode: permit.permitCode, status: "PENDING_MANAGER" as const } }
    })

    revalidatePath("/dashboard")
    revalidatePath("/dashboard/work-permits")
    revalidatePath(getWorkPermitHistoryHref())
    return result
  } catch (err) {
    console.error("Failed to resubmit work permit:", err)
    return { ok: false, error: "Gagal mengirim ulang izin kerja." }
  }
}

export async function approveWorkPermitAction(permitId: string, managerNotes?: string) {
  return decideWorkPermit(permitId, "APPROVED", managerNotes)
}

/** V14.6G.3: "Minta Revisi" keeps the permit number and returns it to the applicant. */
export async function requestWorkPermitRevisionAction(permitId: string, reason: string) {
  return decideWorkPermit(permitId, "NEEDS_REVISION", reason)
}

/** "Tolak Permanen" closes the permit. */
export async function rejectWorkPermitAction(permitId: string, reason: string) {
  return decideWorkPermit(permitId, "REJECTED", reason)
}

async function decideWorkPermit(permitId: string, decision: WorkPermitDecision, notes?: string) {
  const user = await getWorkPermitUser()
  if (!user) {
    return { ok: false, error: "Sesi tidak valid." }
  }

  if (user.role !== "MANAGER") {
    return { ok: false, error: "Hanya Manager cabang pemohon yang berwenang." }
  }

  const decisionNotes = typeof notes === "string" ? notes.trim() : ""
  const notesError = workPermitDecisionNotesError(decision, decisionNotes)
  if (notesError) return { ok: false, error: notesError }

  const prisma = getPrisma()
  try {
    const result = await prisma.$transaction(async (tx) => {
      const permit = await tx.workPermit.findUnique({
        where: { id: permitId },
        include: {
          applicant: { select: { NIK: true, name: true, branchName: true } },
        },
      })

      if (!permit) {
        return { ok: false as const, error: "Izin kerja tidak ditemukan atau sudah diproses." }
      }

      if (permit.applicantNik === user.NIK) {
        return { ok: false as const, error: "Pemohon tidak dapat menyetujui atau menolak izin kerjanya sendiri." }
      }

      const userBranch = (user.branchName || "").trim().toUpperCase()
      const applicantBranch = (permit.applicant?.branchName || "").trim().toUpperCase()

      if (!applicantBranch) {
        return { ok: false as const, error: "Cabang pemohon belum dikonfigurasi." }
      }

      if (userBranch !== applicantBranch) {
        return { ok: false as const, error: "Hanya Manager cabang pemohon yang berwenang." }
      }
      if (permit.status !== "PENDING_MANAGER") {
        return { ok: false as const, error: "Izin kerja tidak sedang menunggu persetujuan Manager." }
      }

      const nextStatus = nextWorkPermitStatus(permit.status, decision)

      const now = new Date()
      const currentHistory = Array.isArray(permit.approvalHistory)
        ? (permit.approvalHistory as Array<Record<string, unknown>>)
        : []

      const auditEntry = {
        actorNik: user.NIK,
        actorName: user.name,
        accountRole: user.role,
        approvalRole: "MANAGER",
        stage: permit.status,
        decision,
        notes: decisionNotes || (decision === "APPROVED" ? "Disetujui oleh Manager" : ""),
        decidedAt: now.toISOString(),
      }

      const updateData: Prisma.WorkPermitUncheckedUpdateInput = {
        status: nextStatus,
        updatedAt: now,
        approvalHistory: [...currentHistory, auditEntry] as Prisma.InputJsonValue,
        managerNik: user.NIK,
        managerSignedAt: now,
        managerNotes: decisionNotes || "Disetujui oleh Manager",
      }

      const updated = await tx.workPermit.update({
        where: { id: permitId, status: permit.status },
        data: updateData,
      })
      if (decision !== "APPROVED") {
        await tx.workPermitApprovalToken.updateMany({ where: { permitId, usedAt: null }, data: { expiresAt: now } })
      }

      return { ok: true as const, permit: updated }
    })

    if (!result.ok) return result

    if (result.permit.status === "PENDING_P2K3") {
      try {
        await sendApprovalEmail(result.permit.id, "PENDING_P2K3")
      } catch (emailErr) {
        console.error("Gagal mengirim simulasi email ke P2K3:", emailErr)
      }
    }

    revalidatePath("/dashboard")
    revalidatePath("/dashboard/work-permits")
    revalidatePath(getWorkPermitHistoryHref())

    return result
  } catch (err) {
    console.error("Failed to record work permit decision:", err)
    return { ok: false, error: "Gagal menyimpan keputusan izin kerja." }
  }
}

/** V14.6G.3: who returned/rejected the permit and why, for the applicant's card. */
function describeWorkPermitReturn(history: unknown) {
  const entry = latestWorkPermitReturn(history)
  if (!entry) return null
  const role = WORK_PERMIT_APPROVER_LABELS[entry.approvalRole] ?? "Reviewer"
  return { decision: entry.decision, notes: entry.notes, actor: [role, entry.actorName].filter(Boolean).join(" ") }
}

export async function getTodayWorkPermitStatus(userNik?: string) {
  try {
    const user = await getWorkPermitUser()
    const where = getApplicantWorkPermitScope(user, userNik)
    if (!where) return null

    const now = new Date()
    const currentPeriod = getWorkPermitCalendarPeriod(now)

    // Bulan berikutnya (H- pengajuan bulan depan, dibuka kapan saja tanpa batas tanggal 20)
    const nextPeriod = getNextWorkPermitPeriod(currentPeriod)
    const isHMinusWindow = true

    const [approvedCurrent, candidatePermits] = await Promise.all([
      getActiveWorkPermit(user, now),
      getPrisma().workPermit.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          manager: { select: { name: true, NIK: true } },
        },
      }),
    ])

    const userPermits = candidatePermits.filter(
      (permit) => permit.status !== "APPROVED" || hasRequiredApprovals(permit)
    )

    if (!approvedCurrent && userPermits.length === 0) {
      return {
        id: "",
        permitCode: "",
        status: null,
        kegiatan: "",
        lokasi: "",
        targetPeriod: currentPeriod,
        isHMinusWindow,
        nextMonthPeriod: nextPeriod,
        nextMonthPermit: null,
      }
    }

    const nextMonthPermit = userPermits.find(
      (p) => getWorkPermitPeriod(p) === nextPeriod
    )

    const nextMonthPermitData = nextMonthPermit
      ? {
          id: nextMonthPermit.id,
          permitCode: nextMonthPermit.permitCode,
          status: nextMonthPermit.status,
          targetPeriod: nextPeriod,
        }
      : null

    // 3. Jika izin bulan berjalan SUDAH APPROVED -> Status aktif untuk bulan berjalan!
    if (approvedCurrent) {
      return {
        id: approvedCurrent.id,
        permitCode: approvedCurrent.permitCode,
        status: approvedCurrent.status,
        pdfAvailable: Boolean(getFinalWorkPermitApproval(approvedCurrent)),
        kegiatan: approvedCurrent.kegiatan,
        lokasi: approvedCurrent.lokasi,
        managerNotes: approvedCurrent.managerNotes,
        managerName: approvedCurrent.manager?.name,
        createdAt: approvedCurrent.createdAt.toISOString(),
        managerSignedAt: approvedCurrent.managerSignedAt?.toISOString() || null,
        targetPeriod: currentPeriod,
        isHMinusWindow,
        nextMonthPeriod: nextPeriod,
        nextMonthPermit: nextMonthPermitData,
      }
    }

    // 4. Jika belum ada yang APPROVED di bulan berjalan, cek apakah ada pengajuan bulan berjalan (PENDING / REJECTED)
    const latestCurrent = userPermits.find(
      (p) => getWorkPermitPeriod(p) === currentPeriod
    )

    if (latestCurrent) {
      return {
        id: latestCurrent.id,
        permitCode: latestCurrent.permitCode,
        status: latestCurrent.status,
        pdfAvailable: Boolean(getFinalWorkPermitApproval(latestCurrent)),
        kegiatan: latestCurrent.kegiatan,
        lokasi: latestCurrent.lokasi,
        managerNotes: latestCurrent.managerNotes,
        returnReason: describeWorkPermitReturn(latestCurrent.approvalHistory),
        managerName: latestCurrent.manager?.name,
        createdAt: latestCurrent.createdAt.toISOString(),
        managerSignedAt: latestCurrent.managerSignedAt?.toISOString() || null,
        targetPeriod: currentPeriod,
        isHMinusWindow,
        nextMonthPeriod: nextPeriod,
        nextMonthPermit: nextMonthPermitData,
      }
    }

    // 5. Jika tidak ada izin bulan berjalan, tetapi teknisi pernah punya izin APPROVED di bulan sebelumnya -> EXPIRED
    const pastApproved = userPermits.find((p) => p.status === "APPROVED")
    if (pastApproved) {
      const pastPeriod = getWorkPermitPeriod(pastApproved)
      return {
        id: pastApproved.id,
        permitCode: pastApproved.permitCode,
        status: "EXPIRED" as const,
        kegiatan: pastApproved.kegiatan,
        lokasi: pastApproved.lokasi,
        managerNotes: pastApproved.managerNotes,
        managerName: pastApproved.manager?.name,
        createdAt: pastApproved.createdAt.toISOString(),
        managerSignedAt: pastApproved.managerSignedAt?.toISOString() || null,
        targetPeriod: currentPeriod,
        pastPeriod,
        isHMinusWindow,
        nextMonthPeriod: nextPeriod,
        nextMonthPermit: nextMonthPermitData,
      }
    }

    // 6. Fallback jika ada pengajuan lain
    const fallbackLatest = userPermits[0]
    return {
      id: fallbackLatest.id,
      permitCode: fallbackLatest.permitCode,
      status: fallbackLatest.status,
      pdfAvailable: Boolean(getFinalWorkPermitApproval(fallbackLatest)),
      kegiatan: fallbackLatest.kegiatan,
      lokasi: fallbackLatest.lokasi,
      managerNotes: fallbackLatest.managerNotes,
      returnReason: describeWorkPermitReturn(fallbackLatest.approvalHistory),
      managerName: fallbackLatest.manager?.name,
      createdAt: fallbackLatest.createdAt.toISOString(),
      managerSignedAt: fallbackLatest.managerSignedAt?.toISOString() || null,
      targetPeriod: getWorkPermitPeriod(fallbackLatest),
      isHMinusWindow,
      nextMonthPeriod: nextPeriod,
      nextMonthPermit: nextMonthPermitData,
    }
  } catch (err) {
    console.error("Error fetching work permit status:", err)
    return null
  }
}

export const getUserWorkPermitStatus = getTodayWorkPermitStatus

export async function getUserFullWorkPermit(userNik?: string, permitCode?: string) {
  try {
    const scope = getApplicantWorkPermitScope(await getWorkPermitUser(), userNik)
    if (!scope) return null

    const prisma = getPrisma()
    const include = {
      applicant: { select: { name: true, NIK: true, branchName: true } },
      manager: { select: { name: true, NIK: true } },
    } satisfies Prisma.WorkPermitInclude
    let permit = null

    if (permitCode) {
      permit = await prisma.workPermit.findUnique({
        where: { ...scope, permitCode },
        include,
      })
    } else {
      // Prioritaskan permit APPROVED
      permit = await prisma.workPermit.findFirst({
        where: { ...scope, status: "APPROVED" },
        orderBy: { createdAt: "desc" },
        include,
      })

      // Jika belum ada yang APPROVED, ambil yang terakhir
      if (!permit) {
        permit = await prisma.workPermit.findFirst({
          where: scope,
          orderBy: { createdAt: "desc" },
          include,
        })
      }
    }

    if (!permit) return null

    return {
      ...permit,
      createdAt: permit.createdAt.toISOString(),
      updatedAt: permit.updatedAt.toISOString(),
      workDate: permit.workDate.toISOString(),
      workEndDate: permit.workEndDate?.toISOString() || null,
      applicantSignedAt: permit.applicantSignedAt.toISOString(),
      managerSignedAt: permit.managerSignedAt?.toISOString() || null,
    }
  } catch (err) {
    console.error("Error fetching full work permit:", err)
    return null
  }
}

export async function getManagerWorkPermits(filters?: {
  status?: string
  search?: string
}) {
  const user = await getWorkPermitUser()
  if (!user || user.role !== "MANAGER" || !user.branchName.trim()) return []

  const branch = user.branchName.trim().toUpperCase()
  const where: Prisma.WorkPermitWhereInput = {
    applicant: { branchName: { equals: branch, mode: "insensitive" } },
  }

  if (filters?.status && filters.status !== "ALL") {
    if (Object.values(WorkPermitStatus).includes(filters.status as WorkPermitStatus)) {
      where.status = filters.status as WorkPermitStatus
    }
  }

  if (filters?.search?.trim()) {
    const q = filters.search.trim()
    where.OR = [
      { permitCode: { contains: q, mode: "insensitive" } },
      { kegiatan: { contains: q, mode: "insensitive" } },
      { lokasi: { contains: q, mode: "insensitive" } },
      { applicant: { name: { contains: q, mode: "insensitive" } } },
      { applicantNik: { contains: q, mode: "insensitive" } },
    ]
  }

  return getPrisma().workPermit.findMany({
    where,
    orderBy: {
      createdAt: "desc",
    },
    include: {
      applicant: {
        select: {
          name: true,
          NIK: true,
          branchName: true,
        },
      },
      manager: {
        select: {
          name: true,
          NIK: true,
        },
      },
    },
  })
}
