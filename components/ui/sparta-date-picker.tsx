"use client"

import * as React from "react"
import { CalendarDays } from "lucide-react"
import { id as indonesia } from "react-day-picker/locale"

import { Calendar } from "@/components/ui/calendar"
import { Button } from "@/components/ui/button"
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
import { cn } from "@/lib/utils"

type SpartaDatePickerProps = {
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

function formatDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0")
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")

  return [year, month, day].join("-")
}

function parseDate(value: string): Date | undefined {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) {
    return undefined
  }

  const [year, month, day] = value.split("-").map(Number)

  if (year < 1) return undefined

  const date = new Date(0)
  date.setFullYear(year, month - 1, day)
  date.setHours(12, 0, 0, 0)

  return formatDate(date) === value ? date : undefined
}

export function SpartaDatePicker({
  id,
  value,
  onChange,
  name,
  required,
  disabled,
  readOnly,
  pickerOnly = false,
  className,
}: SpartaDatePickerProps) {
  const [open, setOpen] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)

  const selected = parseDate(value)
  const locked = disabled || readOnly

  React.useEffect(() => {
    inputRef.current?.setCustomValidity(
      value && !parseDate(value)
        ? "Masukkan tanggal yang valid (YYYY-MM-DD)."
        : ""
    )
  }, [value])

  return (
    <Popover
      open={open && !locked}
      onOpenChange={setOpen}
    >
      <InputGroup
        className={cn("h-10 bg-card", className)}
      >
        <InputGroupInput
          ref={inputRef}
          id={id}
          name={name}
          type="text"
          value={value}
          required={required && !pickerOnly}
          disabled={disabled}
          readOnly={readOnly || pickerOnly}
          onClick={() => {
            if (pickerOnly && !locked) setOpen(true)
          }}
          placeholder="YYYY-MM-DD"
          autoComplete="off"
          pattern="[0-9]{4}-[0-9]{2}-[0-9]{2}"
          maxLength={10}
          className="h-full"
          onChange={(event) => {
            const next = event.target.value

            event.currentTarget.setCustomValidity(
              next && !parseDate(next)
                ? "Masukkan tanggal yang valid (YYYY-MM-DD)."
                : ""
            )

            onChange(next)
          }}
        />

        <InputGroupAddon align="inline-end">
          <PopoverTrigger
            disabled={locked}
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Buka kalender"
              />
            }
          >
            <CalendarDays className="size-4" />
          </PopoverTrigger>
        </InputGroupAddon>
      </InputGroup>

      <PopoverContent
        align="start"
        className="w-auto max-w-[calc(100vw-2rem)] p-2"
      >
        <Calendar
          mode="single"
          locale={indonesia}
          selected={selected}
          defaultMonth={selected}
          onSelect={(date) => {
            if (!date || locked) return

            inputRef.current?.setCustomValidity("")
            onChange(formatDate(date))
            setOpen(false)
          }}
        />

        {!required && (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => {
              if (locked) return
              inputRef.current?.setCustomValidity("")
              onChange("")
              setOpen(false)
            }}
          >
            Hapus tanggal
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}
