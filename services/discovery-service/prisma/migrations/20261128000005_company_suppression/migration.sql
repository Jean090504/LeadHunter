CREATE TABLE "CompanySuppression" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "identifierHash" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CompanySuppression_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CompanySuppression_organizationId_identifierHash_key" ON "CompanySuppression"("organizationId", "identifierHash");
CREATE INDEX "CompanySuppression_expiresAt_idx" ON "CompanySuppression"("expiresAt");
