"use client"

import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

export type RevisionFieldWorkOptionProps = {
  id: string
  checked: boolean
  onCheckedChange(checked: boolean): void
  disabled?: boolean
}

/** Reviewer option on "Minta Revisi": the fix needs re-inspection or physical work, so the BES needs an active permit. */
export function RevisionFieldWorkOption({ id, checked, onCheckedChange, disabled }: RevisionFieldWorkOptionProps) {
  return (
    <div className="flex items-start gap-2 text-left">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value === true)}
        disabled={disabled}
      />
      <Label htmlFor={id} className="flex flex-col items-start gap-0.5 text-xs font-medium leading-relaxed">
        <span>Perbaikan memerlukan pemeriksaan ulang atau pekerjaan fisik di lapangan</span>
        <span className="font-normal text-muted-foreground">
          BES wajib memiliki Izin Kerja aktif untuk mengirim ulang. Biarkan kosong untuk koreksi data, catatan, estimasi, atau foto bukti pekerjaan yang sudah dilakukan.
        </span>
      </Label>
    </div>
  )
}
