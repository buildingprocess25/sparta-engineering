import { toast } from "sonner"

/**
 * V14.6K: one progress notification per server action (same pattern as the Manager work-permit queue).
 * The same toast moves from "loading" to success or error, so the user sees the outcome wherever
 * they are on the page. Buttons keep their own disabled/"Menyimpan…" state.
 */
export function startActionToast(loadingMessage: string) {
  const id = toast.loading(loadingMessage)
  return {
    success(message: string) {
      toast.success(message, { id })
    },
    error(message: string) {
      toast.error(message, { id })
    },
    /** Server answered with validation errors: show the first one, the form lists the rest. */
    errors(messages: readonly string[] | undefined, fallback = "Data belum dapat disimpan.") {
      const list = (messages ?? []).filter(Boolean)
      toast.error(list[0] ?? fallback, {
        id,
        description: list.length > 1 ? `dan ${list.length - 1} kesalahan lain, lihat di form.` : undefined,
      })
    },
    dismiss() {
      toast.dismiss(id)
    },
  }
}

export const CHECKLIST_SUBMIT_MESSAGES = {
  loading: "Mengirim laporan checklist… Mohon tunggu, PDF sedang dibuat.",
  success: "Laporan checklist terkirim.",
  error: "Laporan belum terkirim. Periksa koneksi lalu coba lagi.",
} as const
