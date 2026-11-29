CREATE TABLE "OsmCatalogSuppression" (
    "state" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OsmCatalogSuppression_pkey" PRIMARY KEY ("state","externalId")
);
