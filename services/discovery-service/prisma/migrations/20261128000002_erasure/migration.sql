CREATE TABLE "ErasureEvent" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "actorUserId" TEXT NOT NULL,
  "deletedCompanies" INTEGER NOT NULL,
  "deletedBatches" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ErasureEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ErasureEvent_organizationId_createdAt_idx" ON "ErasureEvent"("organizationId", "createdAt");
