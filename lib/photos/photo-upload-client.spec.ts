import assert from "node:assert/strict"
import { readPhotoUploadResponse, uploadChecklistItemPhoto } from "./photo-upload-client"

const response = (body: string, status = 200) =>
  new Response(body, { status, headers: { "content-type": "application/json" } })

const photo = await readPhotoUploadResponse(
  response(JSON.stringify({ fileId: "drive-file-1", url: "/api/photos/drive-file-1" })),
)
assert.deepEqual(photo, { fileId: "drive-file-1", url: "/api/photos/drive-file-1" })

const syncedPhoto = await readPhotoUploadResponse(
  response(
    JSON.stringify({
      fileId: "drive-file-2",
      url: "/api/photos/drive-file-2",
      reportVersion: "2026-11-24T06:00:00.000Z",
    }),
  ),
)
assert.deepEqual(syncedPhoto, {
  fileId: "drive-file-2",
  url: "/api/photos/drive-file-2",
  reportVersion: "2026-11-24T06:00:00.000Z",
})

await assert.rejects(
  () => readPhotoUploadResponse(response(JSON.stringify({ ok: true, photo: {} }))),
  /ID dan alamat foto/,
)
await assert.rejects(
  () => readPhotoUploadResponse(response(JSON.stringify({ error: "Ukuran foto melebihi 4 MB" }), 400)),
  /melebihi 4 MB/,
)
await assert.rejects(
  () => readPhotoUploadResponse(new Response("<html>error</html>", { status: 500 })),
  /HTTP 500/,
)
console.log("PASS photo-upload-client.spec.ts")

// U5b: shared checklist upload request keeps the exact contract the forms used.
{
  const calls: { url: string; body: FormData }[] = []
  const fakeFetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: init.body as FormData })
    return response(JSON.stringify({ fileId: "f-9", url: "/api/photos/f-9" }))
  }) as unknown as typeof fetch
  const file = new File(["x"], "a.jpg", { type: "image/jpeg" })
  const uploaded = await uploadChecklistItemPhoto(
    file,
    { reportCode: "ENG-WH-1", formCode: "FRM_TS_045", itemId: "item_1", sequence: 2 },
    fakeFetch,
  )
  assert.deepEqual(uploaded, { fileId: "f-9", url: "/api/photos/f-9" })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, "/api/photos/upload")
  assert.equal((calls[0].body.get("file") as File).name, "a.jpg")
  assert.deepEqual(JSON.parse(calls[0].body.get("context") as string), {
    kind: "CHECKLIST_ITEM",
    reportCode: "ENG-WH-1",
    formCode: "FRM_TS_045",
    itemId: "item_1",
    sequence: 2,
  })

  const failingFetch = (async () => response(JSON.stringify({ error: "Foto terlalu besar." }), 413)) as unknown as typeof fetch
  await assert.rejects(
    () => uploadChecklistItemPhoto(file, { formCode: "X", itemId: "i", sequence: 1 }, failingFetch),
    /Foto terlalu besar/,
  )
}
