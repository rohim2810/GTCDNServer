import { createHash } from "node:crypto"

import { NextResponse } from "next/server"

import { getPasswordChangeStatus } from "@/lib/admin"
import { jsonError } from "@/lib/http"
import { requireRequestSession } from "@/lib/session"
import { listFiles } from "@/lib/storage-server"

// @note builds stable etag from file list signature + password change flag
function computeEtag(
  files: Array<{ key: string; size: number; uploaded: string }>,
  requiresPasswordChange: boolean
) {
  const signature = files
    .map((file) => `${file.key}:${file.size}:${file.uploaded}`)
    .join("\n")
  const hash = createHash("sha1")
    .update(`${signature}|${requiresPasswordChange ? 1 : 0}`)
    .digest("hex")
  return `"${hash}"`
}

export async function GET(request: Request) {
  try {
    const session = await requireRequestSession(request)
    const { searchParams } = new URL(request.url)
    const path = searchParams.get("path") ?? ""
    const [files, requiresPasswordChange] = await Promise.all([
      listFiles(path),
      getPasswordChangeStatus(session.user.id),
    ])

    const etag = computeEtag(files, requiresPasswordChange)
    const ifNoneMatch = request.headers.get("if-none-match")

    if (ifNoneMatch && ifNoneMatch === etag) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: etag,
          "Cache-Control": "private, no-cache, must-revalidate",
        },
      })
    }

    return NextResponse.json(
      {
        currentPath: path,
        files,
        requiresPasswordChange,
        session,
      },
      {
        headers: {
          ETag: etag,
          "Cache-Control": "private, no-cache, must-revalidate",
        },
      }
    )
  } catch (error) {
    return jsonError(error, 401)
  }
}
