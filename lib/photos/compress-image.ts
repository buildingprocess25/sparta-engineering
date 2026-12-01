/**
 * V14.6M: shrink gallery photos in the browser before upload, like the in-app camera does.
 * Phone photos are often 3-8 MB, above the 4 MB server limit and Vercel's ~4.5 MB request limit.
 * Images the browser cannot decode (e.g. HEIC outside Safari) are returned unchanged so the server
 * can answer with a clear "format" message.
 */
const MAX_EDGE = 1600
const SKIP_BELOW_BYTES = 1.2 * 1024 * 1024

export async function compressImageForUpload(file: File): Promise<File> {
  if (typeof window === "undefined" || !file.type.startsWith("image/")) return file
  let bitmap: ImageBitmap | null = null
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    return file
  }
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    if (scale === 1 && file.size <= SKIP_BELOW_BYTES && file.type === "image/jpeg") return file
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85))
    if (!blob) return file
    const name = file.name.replace(/\.[^.]+$/, "") || "foto"
    return new File([blob], `${name}.jpg`, { type: "image/jpeg", lastModified: Date.now() })
  } finally {
    bitmap.close()
  }
}
