import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from './prisma.service';

export type ExportSection = 'profile' | 'memberships' | 'sessions' | 'security-events';
export type IdentityDataItem =
  | { id: string; email: string; createdAt: Date }
  | { organizationId: string; organizationName: string; role: 'OWNER' | 'MEMBER' }
  | { id: string; createdAt: Date; expiresAt: Date; revokedAt: Date | null }
  | { id: string; sessionId: string; kind: string; createdAt: Date };

const PAGE_SIZE = 100;

@Injectable()
export class DataExportService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** Cada página contém apenas dados da conta autenticada e um cursor para percorrer a seção inteira. */
  async page(userId: string, section: ExportSection, after?: string): Promise<{ items: IdentityDataItem[]; nextCursor: string | null }> {
    if (section === 'profile') {
      const profile = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, createdAt: true } });
      if (!profile) throw new UnauthorizedException('Token inválido');
      return { items: [profile], nextCursor: null };
    }
    if (section === 'memberships') {
      const rows = await this.prisma.membership.findMany({
        where: { userId, ...(after ? { organizationId: { gt: after } } : {}) },
        select: { organizationId: true, role: true, organization: { select: { name: true } } },
        orderBy: { organizationId: 'asc' }, take: PAGE_SIZE + 1,
      });
      return { items: rows.slice(0, PAGE_SIZE).map((row) => ({ organizationId: row.organizationId, organizationName: row.organization.name, role: row.role })), nextCursor: rows.length > PAGE_SIZE ? rows[PAGE_SIZE - 1]?.organizationId ?? null : null };
    }
    if (section === 'sessions') {
      const rows = await this.prisma.session.findMany({
        where: { userId, ...(after ? { id: { gt: after } } : {}) },
        select: { id: true, createdAt: true, expiresAt: true, revokedAt: true },
        orderBy: { id: 'asc' }, take: PAGE_SIZE + 1,
      });
      return { items: rows.slice(0, PAGE_SIZE), nextCursor: rows.length > PAGE_SIZE ? rows[PAGE_SIZE - 1]?.id ?? null : null };
    }
    const rows = await this.prisma.securityEvent.findMany({
      where: { userId, ...(after ? { id: { gt: after } } : {}) },
      select: { id: true, sessionId: true, kind: true, createdAt: true },
      orderBy: { id: 'asc' }, take: PAGE_SIZE + 1,
    });
    return { items: rows.slice(0, PAGE_SIZE), nextCursor: rows.length > PAGE_SIZE ? rows[PAGE_SIZE - 1]?.id ?? null : null };
  }
}
