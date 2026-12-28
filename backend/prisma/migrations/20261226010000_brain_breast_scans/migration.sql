-- Health Buddy: brain MRI and breast ultrasound records.
--
-- Add nothing that uses these values to this file: PostgreSQL will not let a new
-- enum value be used in the same transaction that adds it.
ALTER TYPE "RecordType" ADD VALUE IF NOT EXISTS 'BRAIN_MRI';
ALTER TYPE "RecordType" ADD VALUE IF NOT EXISTS 'BREAST_ULTRASOUND';
