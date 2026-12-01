-- V14.6G.3: work permit "Minta Revisi" keeps the same permit number.
-- Additive only: no existing rows change. Existing REJECTED permits remain permanent rejections.
ALTER TYPE "WorkPermitStatus" ADD VALUE IF NOT EXISTS 'NEEDS_REVISION';
