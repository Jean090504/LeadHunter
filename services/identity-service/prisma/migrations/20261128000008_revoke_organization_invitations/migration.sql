ALTER TABLE "OrganizationInvitation" ADD COLUMN "revokedAt" TIMESTAMP(3);
ALTER TABLE "OrganizationInvitation" ADD COLUMN "revokedById" TEXT;
