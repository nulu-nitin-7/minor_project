-- Health Buddy: thyroid ultrasound records.
--
-- Must stay the only statement in this file: PostgreSQL will not let a new enum
-- value be used in the same transaction that adds it.
ALTER TYPE "RecordType" ADD VALUE IF NOT EXISTS 'THYROID_ULTRASOUND';
