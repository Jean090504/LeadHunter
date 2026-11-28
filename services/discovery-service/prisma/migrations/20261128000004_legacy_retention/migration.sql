-- Os registros anteriores à política ganham uma janela de revisão de 30 dias.
-- A atualização antecede NOT NULL para impedir novos registros sem vencimento.
UPDATE "Company" SET "expiresAt" = CURRENT_TIMESTAMP + INTERVAL '30 days' WHERE "expiresAt" IS NULL;
UPDATE "ImportBatch" SET "expiresAt" = CURRENT_TIMESTAMP + INTERVAL '30 days' WHERE "expiresAt" IS NULL;
ALTER TABLE "Company" ALTER COLUMN "expiresAt" SET NOT NULL;
ALTER TABLE "ImportBatch" ALTER COLUMN "expiresAt" SET NOT NULL;
