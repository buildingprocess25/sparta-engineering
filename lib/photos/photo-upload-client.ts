/** Common API contract for checklist photo uploads; no browser-specific logic. */
export type UploadedChecklistPhoto = {
  fileId: string
  url: string
  reportVersion?: string
}

export async function readPhotoUploadResponse(
  response: Response,
): Promise<UploadedChecklistPhoto> {
  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error(
      response.ok
        ? "Respons server upload foto tidak valid. Hubungi admin."
        : `Upload foto gagal (HTTP ${response.status}). Periksa server SPARTA.`,
    )
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Respons server upload foto tidak valid. Hubungi admin.")
  }

  const data = payload as Record<string, unknown>
  if (!response.ok) {
    throw new Error(
      typeof data.error === "string" && data.error.trim()
        ? data.error
        : `Upload foto gagal (HTTP ${response.status}).`,
    )
  }

  if (
    typeof data.fileId !== "string" ||
    !data.fileId.trim() ||
    typeof data.url !== "string" ||
    !data.url.trim()
  ) {
    throw new Error("Server tidak mengirim ID dan alamat foto yang valid.")
  }

  const reportVersion =
    typeof data.reportVersion === "string" && data.reportVersion.trim()
      ? data.reportVersion.trim()
      : undefined

  return reportVersion
    ? { fileId: data.fileId, url: data.url, reportVersion }
    : { fileId: data.fileId, url: data.url }
}

export type ChecklistItemPhotoContext = {
  reportCode?: string | null
  formCode: string
  itemId: string
  /** 1-based position of this photo for the item (existing photo count + 1). */
  sequence: number
}

/**
 * U5b: the single upload request used by every checklist form (previously copied into 16 forms).
 * The form keeps its own state; this only builds the CHECKLIST_ITEM request and validates the reply.
 */
export async function uploadChecklistItemPhoto(
  file: File,
  context: ChecklistItemPhotoContext,
  fetchImpl: typeof fetch = fetch,
): Promise<UploadedChecklistPhoto> {
  const formData = new FormData()
  formData.set("file", file)
  formData.set(
    "context",
    JSON.stringify({
      kind: "CHECKLIST_ITEM",
      reportCode: context.reportCode,
      formCode: context.formCode,
      itemId: context.itemId,
      sequence: context.sequence,
    }),
  )
  const response = await fetchImpl("/api/photos/upload", { method: "POST", body: formData })
  return readPhotoUploadResponse(response)
}
