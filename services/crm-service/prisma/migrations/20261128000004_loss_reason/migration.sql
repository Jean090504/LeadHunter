CREATE TYPE "LossReason" AS ENUM ('NO_BUDGET', 'NO_INTEREST', 'NO_RESPONSE', 'TIMING', 'COMPETITOR', 'OTHER');
ALTER TABLE "Lead" ADD COLUMN "lossReason" "LossReason";
ALTER TABLE "LeadStageEvent" ADD COLUMN "lossReason" "LossReason";
