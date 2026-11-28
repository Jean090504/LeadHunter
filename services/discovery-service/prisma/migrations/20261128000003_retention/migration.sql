ALTER TABLE "Company" ADD COLUMN "expiresAt" TIMESTAMP(3);
ALTER TABLE "ImportBatch" ADD COLUMN "expiresAt" TIMESTAMP(3);
ALTER TABLE "ErasureEvent" ALTER COLUMN "actorUserId" DROP NOT NULL;
ALTER TABLE "ErasureEvent" ADD COLUMN "reason" TEXT NOT NULL DEFAULT 'OWNER';
CREATE INDEX "Company_expiresAt_idx" ON "Company"("expiresAt");
CREATE INDEX "ImportBatch_expiresAt_idx" ON "ImportBatch"("expiresAt");
CREATE INDEX "ErasureEvent_createdAt_idx" ON "ErasureEvent"("createdAt");
