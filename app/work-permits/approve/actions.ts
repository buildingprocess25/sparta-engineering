"use server"

import { revalidatePath } from "next/cache"
import { submitTokenDecision } from "@/lib/work-permits/email-approval"
import type { WorkPermitDecision } from "@/lib/work-permits/revision"

export async function submitTokenDecisionAction(
  token: string,
  decision: WorkPermitDecision,
  notes?: string
) {
  const res = await submitTokenDecision({ token, decision, notes })
  revalidatePath("/dashboard")
  revalidatePath("/dashboard/work-permits")
  revalidatePath("/demo/outbox")
  return res
}
