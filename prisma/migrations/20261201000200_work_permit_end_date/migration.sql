-- Work permit date range: workDate = start date (unchanged), workEndDate = end date.
-- Additive only: existing permits keep NULL and are shown as a single day.
ALTER TABLE "WorkPermit" ADD COLUMN "workEndDate" DATE;
