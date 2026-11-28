import { BadRequestException, Controller, Get, Headers, Inject, Param, Query, ServiceUnavailableException } from '@nestjs/common';
import { z } from 'zod';
import { AccessService } from './access.service';
import { PrismaService } from './prisma.service';
import { isBrazilianState } from './osm-extract';

const querySchema = z.object({
  state: z.string().trim().toUpperCase().refine(isBrazilianState),
  city: z.string().trim().max(100).optional(),
  segment: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(100).default(1),
});

interface CandidatePage {
  items: Array<{ externalId: string; name: string; city: string; state: string; segment: string; website: string | null; sourceUrl: string; attribution: string; locationEvidence: string; locationSourceUrl: string | null; extractFile: string; processedAt: Date; expiresAt: Date }>;
  total: number;
  page: number;
}

@Controller('organizations/:organizationId/candidates/osm')
export class OsmCandidateController {
  constructor(@Inject(AccessService) private readonly access: AccessService, @Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get()
  async list(@Param('organizationId') organizationId: string, @Headers('authorization') authorization: string | undefined, @Query() query: unknown): Promise<CandidatePage> {
    if (!z.uuid().safeParse(organizationId).success) throw new BadRequestException('Organização inválida');
    await this.access.requireMembership(organizationId, authorization);
    // A publicação depende de decisão jurídica e operacional; a ausência da opção falha fechada.
    if (process.env.OSM_CATALOG_SEARCH_ENABLED !== 'true') throw new ServiceUnavailableException('Consulta OSM indisponível até revisão da publicação');
    const parsed = querySchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException('Filtros OSM inválidos');
    const { state, city, segment, page } = parsed.data;
    const where = { state, expiresAt: { gt: new Date() }, ...(city ? { city: { contains: city, mode: 'insensitive' as const } } : {}), ...(segment ? { segment: { contains: segment, mode: 'insensitive' as const } } : {}) };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.osmCatalogCandidate.findMany({
        where, orderBy: [{ name: 'asc' }, { externalId: 'asc' }], skip: (page - 1) * 20, take: 20,
        select: { externalId: true, name: true, city: true, state: true, segment: true, website: true, sourceUrl: true, attribution: true, locationEvidence: true, locationSourceUrl: true, extractFile: true, processedAt: true, expiresAt: true },
      }),
      this.prisma.osmCatalogCandidate.count({ where }),
    ]);
    return { items, total, page };
  }
}
