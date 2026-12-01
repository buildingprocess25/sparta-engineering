import Link from "next/link"
import { SearchX } from "lucide-react"

import { StatusScreen } from "@/components/shared/status-screen"
import { buttonVariants } from "@/components/ui/button"

export default function NotFound() {
  return (
    <StatusScreen
      icon={SearchX}
      code="404"
      title="Halaman tidak ditemukan"
      description="Alamat ini tidak ada, atau laporan dan izin kerja yang dicari tidak tersedia untuk akun Anda."
    >
      <Link href="/dashboard" className={buttonVariants({ size: "lg", className: "min-h-11" })}>
        Ke Dashboard
      </Link>
    </StatusScreen>
  )
}
