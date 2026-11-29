import { PrismaService } from './prisma.service';
import { RetentionService } from './retention.service';

async function main(): Promise<void> {
  const prisma = new PrismaService();
  try {
    const deleted = await new RetentionService(prisma).purge(new Date());
    // O log só contém contagem agregada; não revela identificadores de usuários ou sessões.
    console.log(`Retenção de identidade concluída: ${deleted.deletedSessions} sessões, ${deleted.deletedSecurityEvents} eventos e ${deleted.deletedInvitations} convites expirados excluídos.`);
  } finally { await prisma.$disconnect(); }
}

void main().catch(() => { console.error('Falha ao executar retenção de identidade'); process.exitCode = 1; });
