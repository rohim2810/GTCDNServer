import { redirect } from "next/navigation"
import { Suspense } from "react"

import AdminClient from "@/app/admin/admin-client"
import { normalizePath } from "@/lib/admin-page"
import { getAdminPageData } from "@/lib/admin"
import { requireSession } from "@/lib/session"

type AdminPageProps = {
  searchParams?: Promise<{ path?: string | string[] }>
}

// @note server-side auth gate — redirects to /login before any HTML streams
export default async function AdminPage({ searchParams }: AdminPageProps) {
  await requireSession("/login")

  const params = (await searchParams) ?? {}
  const rawPath = Array.isArray(params.path) ? params.path[0] : params.path
  const currentPath = normalizePath(rawPath ?? "")

  const initialData = await getAdminPageData(currentPath)

  // @note session disappeared between requireSession and listFiles — bounce to login
  if (!initialData) {
    redirect("/login")
  }

  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-background px-4">
          <p className="text-sm text-muted-foreground">Loading dashboard...</p>
        </main>
      }
    >
      <AdminClient initialData={initialData} />
    </Suspense>
  )
}
