"use client"

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select"
import type { ChecklistCondition } from "@/lib/checklists/payload"
import { cn } from "@/lib/utils"

export type ChecklistConditionSelectOption = {
  value: ChecklistCondition
  code: string
  label: string
}

type ChecklistConditionSelectProps = {
  value?: ChecklistCondition | ""
  onValueChange: (value: ChecklistCondition | undefined) => void
  options: readonly ChecklistConditionSelectOption[]
  ariaLabel: string
  placeholder?: string
  allowClear?: boolean
  clearLabel?: string
  className?: string
  disabled?: boolean
}

const CLEAR_VALUE = "__CLEAR__"

function getTriggerStyle(value?: ChecklistCondition | "") {
  switch (value) {
    case "BAIK":
      return "border-emerald-300 bg-emerald-50/70 text-emerald-800"
    case "RUSAK":
      return "border-red-300 bg-red-50/70 text-red-800"
    case "URGENT":
      return "border-red-400 bg-red-50 text-red-900"
    case "ADJUST_OR_ADD":
    case "REPAIR":
      return "border-amber-300 bg-amber-50/80 text-amber-900"
    case "TIDAK_ADA":
      return "border-stone-300 bg-stone-100 text-stone-700"
    default:
      return "border-border bg-white text-foreground"
  }
}

/** Shared SPARTA shadcn Select for checklist item condition choices. */
export function ChecklistConditionSelect({
  value,
  onValueChange,
  options,
  ariaLabel,
  placeholder = "Pilih kondisi",
  allowClear = false,
  clearLabel = "Batalkan pilihan",
  className,
  disabled,
}: ChecklistConditionSelectProps) {
  const selected = options.find((opt) => opt.value === value)

  return (
    <Select
      value={value || ""}
      disabled={disabled}
      onValueChange={(next) => {
        if (!next || next === CLEAR_VALUE) {
          onValueChange(undefined)
          return
        }
        onValueChange(next as ChecklistCondition)
      }}
    >
      <SelectTrigger
        aria-label={ariaLabel}
        className={cn(
          "!h-10 h-10 w-full rounded-xl border px-3 text-xs font-semibold shadow-none transition-colors outline-none",
          "focus:border-brand focus:ring-2 focus:ring-brand/20 focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/20",
          getTriggerStyle(value),
          className,
        )}
      >
        <span className={cn("flex-1 truncate text-left", !selected && "font-medium text-muted-foreground")}>
          {selected ? selected.label : placeholder}
        </span>
      </SelectTrigger>
      <SelectContent
        alignItemWithTrigger={false}
        sideOffset={4}
        className="rounded-xl border border-border bg-white p-1 shadow-xl ring-1 ring-black/5"
      >
        <SelectGroup>
          {allowClear && value ? (
            <SelectItem
              value={CLEAR_VALUE}
              className="cursor-pointer rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-stone-100 focus:bg-stone-100"
            >
              {clearLabel}
            </SelectItem>
          ) : null}
          {options.map((opt) => (
            <SelectItem
              key={opt.value}
              value={opt.value}
              className="cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold text-foreground hover:bg-brand-soft hover:text-brand-strong focus:bg-brand-soft focus:text-brand-strong data-[state=checked]:bg-brand-soft data-[state=checked]:text-brand-strong"
            >
              {opt.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
