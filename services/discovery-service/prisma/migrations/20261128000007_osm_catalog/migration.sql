CREATE TABLE "OsmCatalogCandidate" (
    "externalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "segment" TEXT NOT NULL,
    "website" TEXT,
    "sourceUrl" TEXT NOT NULL,
    "attribution" TEXT NOT NULL,
    "locationEvidence" TEXT NOT NULL,
    "locationSourceUrl" TEXT,
    "extractFile" TEXT NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL,
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "OsmCatalogCandidate_pkey" PRIMARY KEY ("externalId")
);

CREATE INDEX "OsmCatalogCandidate_state_city_segment_idx" ON "OsmCatalogCandidate"("state", "city", "segment");
CREATE INDEX "OsmCatalogCandidate_expiresAt_idx" ON "OsmCatalogCandidate"("expiresAt");
