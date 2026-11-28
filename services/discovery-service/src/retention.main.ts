import { PrismaService } from './prisma.service';
import { RetentionService } from './retention.service';

async function main(): Promise<void> {
  const auditRetentionDays = Number(process.env.AUDIT_RETENTION_DAYS);
  if (!Number.isInteger(auditRetentionDays) || auditRetentionDays < 30 || auditRetentionDays > 3650) throw new Error('AUDIT_RETENTION_DAYS deve estar entre 30 e 3650');
  const prisma = new PrismaService();
  try {
    const result = await new RetentionService(prisma).purge(new Date(), auditRetentionDays);
    // Somente contagens agregadas são registradas; nenhuma empresa ou usuário aparece no log.
    console.log(`Retenção concluída: ${result.deletedCompanies} empresas, ${result.deletedBatches} lotes, ${result.deletedSuppressions} supressões, ${result.deletedOsmCandidates} candidatos OSM e ${result.deletedAuditEvents} eventos de auditoria excluídos.`);
  } finally { await prisma.$disconnect(); }
}

void main().catch(() => { console.error('Falha ao executar retenção de descoberta'); process.exitCode = 1; });
