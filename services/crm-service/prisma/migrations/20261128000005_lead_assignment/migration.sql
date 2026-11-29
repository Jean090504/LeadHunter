ALTER TABLE "Lead" ADD COLUMN "assignedToUserId" TEXT;

CREATE TABLE "LeadAssignmentEvent" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "fromUserId" TEXT,
    "toUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LeadAssignmentEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "LeadAssignmentEvent_organizationId_leadId_createdAt_id_idx" ON "LeadAssignmentEvent"("organizationId", "leadId", "createdAt", "id");
ALTER TABLE "LeadAssignmentEvent" ADD CONSTRAINT "LeadAssignmentEvent_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
