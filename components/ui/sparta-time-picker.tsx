"use client"

import * as React from "react"
import { Clock } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

type SpartaTimePickerProps = {
  id: string
  value: string
  onChange: (value: string) => void
  name?: string
  required?: boolean
  disabled?: boolean
  readOnly?: boolean
  pickerOnly?: boolean
  className?: string
}

const hours = Array.from(
  { length: 24 },
  (_, index) => String(index).padStart(2, "0"),
)

const minutes = Array.from(
  { length: 60 },
  (_, index) => String(index).padStart(2, "0"),
)

const timePattern = "([01][0-9]|2[0-3]):[0-5][0-9]"

export function SpartaTimePicker({
  id,
  value,
  onChange,
  name,
  required,
  disabled,
  readOnly,
  pickerOnly = false,
  className,
}: SpartaTimePickerProps) {
  const [open, setOpen] = React.useState(false)
  const [hour, setHour] = React.useState("00")
  const [minute, setMinute] = React.useState("00")

  const locked = disabled || readOnly

  function handleOpenChange(next: boolean) {
    if (next && locked) return

    if (next) {
      const [currentHour, currentMinute] = value.split(":")

      setHour(
        hours.includes(currentHour) ? currentHour : "00"
      )

      setMinute(
        minutes.includes(currentMinute) ? currentMinute : "00"
      )
    }

    setOpen(next)
  }

  return (
    <Popover
      open={open && !locked}
      onOpenChange={handleOpenChange}
    >
      <InputGroup
        className={cn("h-10 bg-card", className)}
      >
        <InputGroupInput
          id={id}
          name={name}
          type="text"
          value={value}
          required={required && !pickerOnly}
          disabled={disabled}
          readOnly={readOnly || pickerOnly}
          onClick={() => {
            if (pickerOnly && !locked) handleOpenChange(true)
          }}
          placeholder="HH:mm"
          autoComplete="off"
          pattern={timePattern}
          title="Masukkan waktu format 24 jam (HH:mm)"
          maxLength={5}
          className="h-full"
          onChange={(event) => onChange(event.target.value)}
        />

        <InputGroupAddon align="inline-end">
          <PopoverTrigger
            disabled={locked}
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Pilih waktu"
              />
            }
          >
            <Clock className="size-4" />
          </PopoverTrigger>
        </InputGroupAddon>
      </InputGroup>

      <PopoverContent
        align="start"
        className="w-64 space-y-3 p-4"
      >
        <div>
          <p className="font-semibold">Pilih Waktu</p>
          <p className="text-xs text-muted-foreground">
            Format 24 jam
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor={id + "-hour"}>Jam</Label>

            <Select
              value={hour}
              onValueChange={(next) => {
                if (typeof next === "string") setHour(next)
              }}
            >
              <SelectTrigger
                id={id + "-hour"}
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>

              <SelectContent alignItemWithTrigger={false}>
                {hours.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor={id + "-minute"}>Menit</Label>

            <Select
              value={minute}
              onValueChange={(next) => {
                if (typeof next === "string") setMinute(next)
              }}
            >
              <SelectTrigger
                id={id + "-minute"}
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>

              <SelectContent alignItemWithTrigger={false}>
                {minutes.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() => setOpen(false)}
          >
            Batal
          </Button>

          <Button
            type="button"
            className="flex-1"
            onClick={() => {
              if (locked) return

              onChange(hour + ":" + minute)
              setOpen(false)
            }}
          >
            Terapkan
          </Button>
        </div>

        {!required && (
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
            Hapus waktu
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}
