-- Read-only check (2026-12-03): photos referenced in a report's checklistPayload that are NOT
-- recorded in drivePhotoFileIds. Only such photos still need the 500-report fallback scan in
-- app/api/photos/[fileId]/route.ts. SELECT only; changes no data.

-- 1. Summary
WITH payload_ids AS (
  SELECT r.id, r."reportCode", r.status, r."createdAt", r."drivePhotoFileIds", ids.file_id
  FROM "ChecklistReport" r
  CROSS JOIN LATERAL (
    SELECT jsonb_path_query(r."checklistPayload", 'strict $.**.fileId') #>> '{}' AS file_id
    UNION
    SELECT m[1] FROM regexp_matches(r."checklistPayload"::text, '/api/photos/([A-Za-z0-9_-]+)', 'g') AS m
  ) ids
),
missing AS (
  SELECT * FROM payload_ids
  WHERE file_id IS NOT NULL AND file_id <> ''
    AND NOT (jsonb_typeof("drivePhotoFileIds") = 'array' AND "drivePhotoFileIds" @> jsonb_build_array(file_id))
)
SELECT
  (SELECT count(*) FROM "ChecklistReport")      AS total_laporan,
  count(DISTINCT id)                             AS laporan_terdampak,
  count(DISTINCT file_id)                        AS foto_tidak_tercatat,
  min("createdAt")                               AS laporan_terlama,
  max("createdAt")                               AS laporan_terbaru
FROM missing;

-- 2. Breakdown per month and status (run only if laporan_terdampak > 0)
WITH payload_ids AS (
  SELECT r.id, r.status, r."createdAt", r."drivePhotoFileIds", ids.file_id
  FROM "ChecklistReport" r
  CROSS JOIN LATERAL (
    SELECT jsonb_path_query(r."checklistPayload", 'strict $.**.fileId') #>> '{}' AS file_id
    UNION
    SELECT m[1] FROM regexp_matches(r."checklistPayload"::text, '/api/photos/([A-Za-z0-9_-]+)', 'g') AS m
  ) ids
),
missing AS (
  SELECT * FROM payload_ids
  WHERE file_id IS NOT NULL AND file_id <> ''
    AND NOT (jsonb_typeof("drivePhotoFileIds") = 'array' AND "drivePhotoFileIds" @> jsonb_build_array(file_id))
)
SELECT to_char(date_trunc('month', "createdAt" AT TIME ZONE 'Asia/Jakarta'), 'YYYY-MM') AS bulan_wib,
       status,
       count(DISTINCT id)      AS laporan,
       count(DISTINCT file_id) AS foto
FROM missing
GROUP BY 1, 2
ORDER BY 1, 2;
