"use client"

import * as React from "react"
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"

const months = [
  "Januari", "Februari", "Maret",
  "April", "Mei", "Juni",
  "Juli", "Agustus", "September",
  "Oktober", "November", "Desember",
]

type SpartaMonthPickerProps = {
  id: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  readOnly?: boolean
  className?: string
}

function currentYear() {
  return Number(
    new Intl.DateTimeFormat("en", {
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(new Date())
  )
}

function validMonth(value: string) {
  return /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(value)
    && Number(value.slice(0, 4)) > 0
}

export function SpartaMonthPicker({
  id,
  value,
  onChange,
  disabled,
  readOnly,
  className,
}: SpartaMonthPickerProps) {
  const [open, setOpen] = React.useState(false)
  const [year, setYear] = React.useState(
    () => validMonth(value)
      ? Number(value.slice(0, 4))
      : currentYear()
  )

  const locked = disabled || readOnly

  const display = validMonth(value)
    ? months[Number(value.slice(5)) - 1]
      + " " + value.slice(0, 4)
    : "Pilih bulan"

  function handleOpenChange(next: boolean) {
    if (next && locked) return

    if (next) {
      setYear(
        validMonth(value)
          ? Number(value.slice(0, 4))
          : currentYear()
      )
    }

    setOpen(next)
  }

  return (
    <Popover
      open={open && !locked}
      onOpenChange={handleOpenChange}
    >
      <PopoverTrigger
        disabled={locked}
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            className={cn(
              "h-10 w-full min-w-0 justify-start bg-card",
              !value && "text-muted-foreground",
              className,
            )}
          />
        }
      >
        <CalendarDays
          data-icon="inline-start"
          aria-hidden="true"
        />
        <span className="truncate">{display}</span>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-72 max-w-[calc(100vw-2rem)] gap-3 p-3"
      >
        <p className="font-medium">Pilih Bulan</p>

        <div className="flex items-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Tahun sebelumnya"
            disabled={year <= 1}
            onClick={() => setYear(y => y - 1)}
          >
            <ChevronLeft />
          </Button>

          <div className="min-w-0 flex-1 space-y-1">
            <Label htmlFor={id + "-year"}>Tahun</Label>

            <Input
              id={id + "-year"}
              type="number"
              min={1}
              max={9999}
              value={year}
              className="text-center"
              onChange={(event) => {
                const next = Number(event.target.value)

                if (
                  Number.isInteger(next) &&
                  next >= 1 &&
                  next <= 9999
                ) {
                  setYear(next)
                }
              }}
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Tahun berikutnya"
            disabled={year >= 9999}
            onClick={() => setYear(y => y + 1)}
          >
            <ChevronRight />
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {months.map((month, index) => {
            const next =
              String(year).padStart(4, "0") +
              "-" +
              String(index + 1).padStart(2, "0")

            return (
              <Button
                key={month}
                type="button"
                variant={value === next ? "default" : "outline"}
                aria-pressed={value === next}
                className="h-10 min-w-0 px-1 text-xs"
                onClick={() => {
                  if (locked) return
                  onChange(next)
                  setOpen(false)
                }}
              >
                {month}
              </Button>
            )
          })}
        </div>

        <Button
          type="button"
          variant="ghost"
          className="w-full text-muted-foreground"
          onClick={() => {
            if (locked) return
            onChange("")
            setOpen(false)
          }}
        >
          Hapus pilihan
        </Button>
      </PopoverContent>
    </Popover>
  )
}
