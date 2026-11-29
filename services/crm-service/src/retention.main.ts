import { PrismaService } from './prisma.service';

async function main(): Promise<void> {
  const prisma = new PrismaService();
  try {
    let deleted = 0;
    while (true) {
      const expired = await prisma.lead.findMany({ where: { expiresAt: { lte: new Date() } }, select: { id: true }, take: 500 });
      if (!expired.length) break;
      deleted += (await prisma.lead.deleteMany({ where: { id: { in: expired.map((item) => item.id) }, expiresAt: { lte: new Date() } } })).count;
    }
    process.stdout.write(`Leads vencidos removidos: ${deleted}\n`);
  } finally { await prisma.$disconnect(); }
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Falha na retenção de leads'}\n`);
  process.exitCode = 1;
});
