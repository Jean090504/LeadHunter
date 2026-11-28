import { PrismaService } from './prisma.service';

export class RetentionService {
  constructor(private readonly prisma: PrismaService) {}

  async purge(now: Date, auditRetentionDays: number): Promise<{ deletedCompanies: number; deletedBatches: number; deletedAuditEvents: number; deletedSuppressions: number; deletedOsmCandidates: number }> {
    const totals = { deletedCompanies: 0, deletedBatches: 0, deletedAuditEvents: 0, deletedSuppressions: 0, deletedOsmCandidates: 0 };
    // Lotes pequenos limitam memória e duração de cada transação, mesmo com muitos tenants.
    while (true) {
      const [companyOrganizations, batchOrganizations] = await Promise.all([
        this.prisma.company.findMany({ where: { expiresAt: { lte: now } }, select: { organizationId: true }, distinct: ['organizationId'], take: 100 }),
        this.prisma.importBatch.findMany({ where: { expiresAt: { lte: now } }, select: { organizationId: true }, distinct: ['organizationId'], take: 100 }),
      ]);
      const organizationIds = [...new Set([...companyOrganizations, ...batchOrganizations].map((item) => item.organizationId))];
      if (!organizationIds.length) break;
      for (const organizationId of organizationIds) {
        const result = await this.prisma.$transaction(async (tx) => {
          const batches = await tx.importBatch.deleteMany({ where: { organizationId, expiresAt: { lte: now } } });
          const companies = await tx.company.deleteMany({ where: { organizationId, expiresAt: { lte: now } } });
          if (batches.count || companies.count) await tx.erasureEvent.create({ data: { organizationId, reason: 'RETENTION', deletedCompanies: companies.count, deletedBatches: batches.count } });
          return { batches: batches.count, companies: companies.count };
        });
        totals.deletedBatches += result.batches;
        totals.deletedCompanies += result.companies;
      }
    }
    const auditCutoff = new Date(now.getTime() - auditRetentionDays * 24 * 60 * 60 * 1000);
    totals.deletedSuppressions = (await this.prisma.companySuppression.deleteMany({ where: { expiresAt: { lte: now } } })).count;
    totals.deletedAuditEvents = (await this.prisma.erasureEvent.deleteMany({ where: { createdAt: { lte: auditCutoff } } })).count;
    while (true) {
      const expired = await this.prisma.osmCatalogCandidate.findMany({ where: { expiresAt: { lte: now } }, select: { externalId: true }, take: 500 });
      if (!expired.length) break;
      totals.deletedOsmCandidates += (await this.prisma.osmCatalogCandidate.deleteMany({ where: { externalId: { in: expired.map(({ externalId }) => externalId) }, expiresAt: { lte: now } } })).count;
    }
    return totals;
  }
}
