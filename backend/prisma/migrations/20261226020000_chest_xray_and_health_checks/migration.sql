-- Health Buddy: chest X-ray records, and the results of health checks.
--
-- Add nothing that uses the new record type to this file: PostgreSQL will not let a
-- new enum value be used in the same transaction that adds it.
ALTER TYPE "RecordType" ADD VALUE IF NOT EXISTS 'CHEST_XRAY';

-- Answers and result are encrypted together, because they can say a lot about someone.
CREATE TABLE IF NOT EXISTS "HealthCheck" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "dataEncrypted" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HealthCheck_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "HealthCheck_userId_createdAt_idx" ON "HealthCheck"("userId", "createdAt");

DO $$
BEGIN
  ALTER TABLE "HealthCheck"
    ADD CONSTRAINT "HealthCheck_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
