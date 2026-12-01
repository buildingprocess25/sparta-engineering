import {
  AppWindow,
  BrickWall,
  DoorClosed,
  Droplet,
  Fence,
  Home,
  Lightbulb,
  Map,
  Recycle,
  Server,
  Waves,
  Zap,
} from "lucide-react"

import { conditionRequiresPhoto } from "@/lib/checklists/photo-state"
import type { ChecklistConfig } from "@/components/es-dashboard/shared-checklist-form"

/** V14.6J: the paper template checks these items once every 3 months ("3 bulan 1x"). */
export const TSM_005_QUARTERLY_ITEM_IDS: readonly string[] = ["panel_listrik", "water_torn", "water_recycle"]
export const TSM_005_QUARTER_MONTHS: readonly number[] = [3, 6, 9, 12]

/**
 * Quarterly items are optional outside March/June/September/December.
 * An unreadable periodKey keeps every item required.
 */
export function isTsm005ItemOptional(itemId: string, periodKey?: string) {
  if (!TSM_005_QUARTERLY_ITEM_IDS.includes(itemId)) return false
  const match = /^\d{4}-(\d{2})(?:$|-)/.exec(periodKey ?? "")
  if (!match) return false
  return !TSM_005_QUARTER_MONTHS.includes(Number(match[1]))
}

export const FRM_TSM_005_CONFIG: ChecklistConfig = {
  formCode: "FRM_TSM_005",
  formName: "Form Checklist Fisik Bangunan Utama & Penunjang",
  items: [
    { id: "atap_zincalume", label: "Atap Zincalume / dak beton", icon: Home },
    { id: "dinding_partisi", label: "Dinding / partisi / Cladding", icon: BrickWall },
    { id: "aspalt_paving", label: "Aspalt / Paving / Cor", icon: Map },
    { id: "pintu_gerbang", label: "Pintu Gerbang", icon: Fence },
    { id: "pintu", label: "Pintu", icon: DoorClosed },
    { id: "jendela", label: "Jendela", icon: AppWindow },
    { id: "grounding", label: "Grounding", icon: Zap },
    { id: "lampu_pju", label: "Lampu PJU", icon: Lightbulb },
    { id: "panel_listrik", label: "Panel Listrik", icon: Server },
    { id: "water_torn", label: "Water Torn / Ground Tank", icon: Droplet },
    { id: "water_recycle", label: "Water Recycle", icon: Recycle },
    { id: "saluran_air_bersih", label: "Saluran air bersih", icon: Droplet },
    { id: "saluran_air_kotor", label: "Saluran air kotor (Drainase)", icon: Waves },
  ],
  conditionOptions: [
    "ADJUST_OR_ADD",
    "CLEAN",
    "REPAIR",
    "URGENT",
    "BAIK",
    "RUSAK",
    "TIDAK_ADA",
  ],
  conditionLabels: {
    ADJUST_OR_ADD: "Adjust/Add (A)",
    CLEAN: "Clean (C)",
    REPAIR: "Repair (R)",
    URGENT: "Urgent (U)",
    BAIK: "Baik (V)",
    RUSAK: "Rusak (X)",
    TIDAK_ADA: "Tidak Ada (T)",
  },
  conditionRequiresPhoto,
  isItemOptional: isTsm005ItemOptional,
  optionalItemHint: "Opsional bulan ini · wajib Maret, Juni, September, Desember",
}
