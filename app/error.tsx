"use client"

import Link from "next/link"
import { useEffect } from "react"
import { RotateCcw, TriangleAlert } from "lucide-react"

import { StatusScreen } from "@/components/shared/status-screen"
import { Button, buttonVariants } from "@/components/ui/button"

export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <StatusScreen
      icon={TriangleAlert}
      code={error.digest ? `Kode kesalahan: ${error.digest}` : undefined}
      title="Halaman gagal dimuat"
      description="Terjadi kesalahan saat memuat data. Coba muat ulang. Bila masih gagal, kirim kode kesalahan di atas ke tim Engineering."
    >
      <Button size="lg" className="min-h-11" onClick={() => unstable_retry()}>
        <RotateCcw data-icon="inline-start" />
        Coba lagi
      </Button>
      <Link href="/dashboard" className={buttonVariants({ variant: "outline", size: "lg", className: "min-h-11" })}>
        Ke Dashboard
      </Link>
    </StatusScreen>
  )
}
