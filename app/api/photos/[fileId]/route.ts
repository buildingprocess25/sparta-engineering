import { Readable } from "node:stream"
import { getDriveCdnClient } from "@/lib/google-drive/cdn-client"
import { getPrisma } from "@/lib/prisma"
import { getWorkPermitUser } from "@/lib/work-permits/current-user"
import { createPhotoGetHandler } from "./handler"

function toWebBody(data: unknown): ReadableStream<Uint8Array> | Uint8Array {
  if (data instanceof Uint8Array) {
    return data
  }
  if (
    data &&
    typeof data === "object" &&
    "getReader" in data &&
    typeof (data as ReadableStream<Uint8Array>).getReader === "function"
  ) {
    return data as ReadableStream<Uint8Array>
  }

  const nodeStream = data as Readable
  return new ReadableStream<Uint8Array>({
    start(controller) {
      nodeStream.on("data", (chunk: Buffer | Uint8Array | string) => {
        if (typeof chunk === "string") {
          controller.enqueue(Buffer.from(chunk))
        } else {
          controller.enqueue(new Uint8Array(chunk))
        }
      })
      nodeStream.on("end", () => {
        controller.close()
      })
      nodeStream.on("error", (error: Error) => {
        controller.error(error)
      })
    },
    cancel() {
      nodeStream.destroy()
    },
  })
}

export const GET = createPhotoGetHandler({
  async getCurrentUser() {
    return getWorkPermitUser()
  },
  async findOwningReport(fileId) {
    // Owner lookup uses drivePhotoFileIds only. The old 500-report payload scan was removed after
    // docs/04_Ops/photo-proxy-check.sql found no unrecorded payload photos (Checklist spec).
    return getPrisma().checklistReport.findFirst({
      where: {
        drivePhotoFileIds: {
          array_contains: [fileId],
        },
      },
      select: {
        authorId: true,
        author: {
          select: {
            branchName: true,
          },
        },
        equipment: {
          select: {
            branchName: true,
          },
        },
      },
    })
  },
  async fetchPhoto(fileId) {
    const { drive } = getDriveCdnClient()
    const file = await drive.files.get({
      fileId,
      fields: "mimeType",
      supportsAllDrives: true,
    })
    const mimeType = file.data.mimeType || "image/jpeg"
    const response = await drive.files.get(
      { fileId, alt: "media", supportsAllDrives: true },
      { responseType: "stream" },
    )
    return {
      mimeType,
      body: toWebBody(response.data),
    }
  },
})
