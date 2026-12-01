-- V14.6G.4: replacement report after "Tolak Permanen".
-- Additive: no existing row is changed or deleted.

-- A REJECTED report must not block a replacement or a new finding for the same room/form/period.
DROP INDEX "ChecklistReport_areaId_roomId_period_periodKey_formCode_key";
CREATE INDEX "ChecklistReport_areaId_roomId_period_periodKey_formCode_idx" ON "ChecklistReport"("areaId", "roomId", "period", "periodKey", "formCode");

-- Link a replacement report to the rejected report it replaces (one replacement per report).
ALTER TABLE "ChecklistReport" ADD COLUMN "replacesReportId" TEXT;
CREATE UNIQUE INDEX "ChecklistReport_replacesReportId_key" ON "ChecklistReport"("replacesReportId");
ALTER TABLE "ChecklistReport" ADD CONSTRAINT "ChecklistReport_replacesReportId_fkey" FOREIGN KEY ("replacesReportId") REFERENCES "ChecklistReport"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
