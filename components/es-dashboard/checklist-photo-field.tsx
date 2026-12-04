"use client"

import * as React from "react"
import Image from "next/image"
import { Trash2 } from "lucide-react"

import { CameraCaptureButton } from "@/components/es-dashboard/camera-capture-button"
import { ReportPhotoPreview } from "@/components/reports/report-photo-preview"
import { Button } from "@/components/ui/button"
import type { ChecklistPhotoWatermarkLine } from "@/lib/checklists/photo-watermark"

export type ChecklistPhotoFieldPhoto = {
  fileId: string
  url: string
}

type ChecklistPhotoFieldProps<TPhoto extends ChecklistPhotoFieldPhoto> = {
  photos: readonly TPhoto[] | undefined
  uploading?: boolean
  watermarkLines: ChecklistPhotoWatermarkLine[]
  /** Alt text for every thumbnail, e.g. "Foto Kondisi baterai". */
  altText: string
  /** Title of the enlarged preview dialog; falls back to altText. */
  previewTitle?: string
  /** false keeps one photo per item: the camera hides once a photo exists (TS/043, TS/045). */
  multiple?: boolean
  onCapture(file: File): void
  onRemove(photo: TPhoto, index: number): void
}

/**
 * U5b: shared photo evidence field for checklist forms. Display only: each form keeps its own photo
 * state, upload, removal and required-photo validation (docs/02_Features/Checklist/00_Spec.md).
 */
export function ChecklistPhotoField<TPhoto extends ChecklistPhotoFieldPhoto>({
  photos,
  uploading,
  watermarkLines,
  altText,
  previewTitle,
  multiple = true,
  onCapture,
  onRemove,
}: ChecklistPhotoFieldProps<TPhoto>) {
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null)
  const camera = (
    <CameraCaptureButton
      disabled={uploading}
      uploading={uploading}
      watermarkLines={watermarkLines}
      onCapture={onCapture}
    />
  )

  if (!photos || photos.length === 0) return camera

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {photos.map((photo, index) => (
          <div key={photo.fileId} className="relative">
            <button
              type="button"
              onClick={() => setPreviewUrl(photo.url)}
              aria-label={`Perbesar ${altText}`}
              className="block cursor-zoom-in overflow-hidden rounded-lg border border-border bg-ink focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Image src={photo.url} alt={altText} width={80} height={80} className="size-20 object-cover" />
            </button>
            <Button
              variant="ghost"
              type="button"
              onClick={() => onRemove(photo, index)}
              className="absolute -right-2 -top-2 grid size-8 place-items-center rounded-full border-2 border-card bg-red-700 p-0 text-white hover:bg-red-800 hover:text-white focus-visible:outline-2 focus-visible:outline-ring"
              title="Hapus foto"
              aria-label="Hapus foto"
            >
              <Trash2 aria-hidden="true" className="size-4" />
            </Button>
          </div>
        ))}
        {multiple && camera}
      </div>
      <ReportPhotoPreview
        photo={previewUrl ? { url: previewUrl, title: previewTitle || altText } : null}
        onClose={() => setPreviewUrl(null)}
      />
    </>
  )
}
