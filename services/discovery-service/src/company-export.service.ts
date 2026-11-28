import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';

export type CompanyExportSection = 'companies' | 'batches' | 'erasures';
export type CompanyExportItem =
  | { id: string; name: string; city: string; state: string; segment: string; cnpj: string | null; externalId: string | null; website: string | null; sourceName: string; sourceUrl: string | null; importedAt: Date; expiresAt: Date }
  | { id: string; sourceName: string | null; sourceUrl: string | null; insertedCount: number; createdAt: Date; expiresAt: Date }
  | { id: string; reason: string; deletedCompanies: number; deletedBatches: number; createdAt: Date };
const PAGE_SIZE = 100;

@Injectable()
export class CompanyExportService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** Retorna somente dados da organização autorizada, sem hashes e identificadores dos atores. */
  async page(organizationId: string, section: CompanyExportSection, after?: string): Promise<{ items: CompanyExportItem[]; nextCursor: string | null }> {
    if (section === 'companies') {
      const rows = await this.prisma.company.findMany({
        where: { organizationId, expiresAt: { gt: new Date() }, ...(after ? { id: { gt: after } } : {}) },
        select: { id: true, name: true, city: true, state: true, segment: true, cnpj: true, externalId: true, website: true, sourceName: true, sourceUrl: true, importedAt: true, expiresAt: true },
        orderBy: { id: 'asc' }, take: PAGE_SIZE + 1,
      });
      return { items: rows.slice(0, PAGE_SIZE), nextCursor: rows.length > PAGE_SIZE ? rows[PAGE_SIZE - 1]?.id ?? null : null };
    }
    if (section === 'batches') {
      const rows = await this.prisma.importBatch.findMany({
        where: { organizationId, expiresAt: { gt: new Date() }, ...(after ? { id: { gt: after } } : {}) },
        select: { id: true, sourceName: true, sourceUrl: true, insertedCount: true, createdAt: true, expiresAt: true },
        orderBy: { id: 'asc' }, take: PAGE_SIZE + 1,
      });
      return { items: rows.slice(0, PAGE_SIZE), nextCursor: rows.length > PAGE_SIZE ? rows[PAGE_SIZE - 1]?.id ?? null : null };
    }
    const rows = await this.prisma.erasureEvent.findMany({
      where: { organizationId, ...(after ? { id: { gt: after } } : {}) },
      select: { id: true, reason: true, deletedCompanies: true, deletedBatches: true, createdAt: true },
      orderBy: { id: 'asc' }, take: PAGE_SIZE + 1,
    });
    return { items: rows.slice(0, PAGE_SIZE), nextCursor: rows.length > PAGE_SIZE ? rows[PAGE_SIZE - 1]?.id ?? null : null };
  }
}
