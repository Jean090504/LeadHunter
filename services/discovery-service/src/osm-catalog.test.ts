import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { OsmCatalogService, parseOsmCatalog } from './osm-catalog';
import { toOsmCandidate } from './osm-extract';
import { PrismaService } from './prisma.service';
import { OsmCandidateController } from './osm-candidate.controller';
import { AccessService } from './access.service';
import { ForbiddenException, ServiceUnavailableException } from '@nestjs/common';

const processedAt = new Date().toISOString();
const fixture = {
  ...toOsmCandidate({ type: 'node', id: 987654321, tags: { name: 'Loja fixture', shop: 'books', 'addr:city': 'Rio Branco', 'addr:state': 'AC' } }, 'AC')!,
  extractFile: 'fixture.osm.pbf', processedAt,
};
const encode = (items: unknown[]): Uint8Array => new TextEncoder().encode(items.map((item) => JSON.stringify(item)).join('\n') + '\n');

describe('validação do catálogo OSM', () => {
  it('preserva proveniência e rejeita UF divergente, URL forjada e duplicidade', () => {
    expect(parseOsmCatalog(encode([fixture]), 'AC').candidates).toHaveLength(1);
    expect(() => parseOsmCatalog(encode([fixture]), 'RO')).toThrow();
    expect(() => parseOsmCatalog(encode([{ ...fixture, sourceUrl: 'https://example.org/' }]), 'AC')).toThrow();
    expect(() => parseOsmCatalog(encode([fixture, fixture]), 'AC')).toThrow();
  });

  it('rejeita dados arbitrários e extratos vencidos', () => {
    expect(() => parseOsmCatalog(encode([{ ...fixture, email: 'pessoa@example.org' }]), 'AC')).toThrow();
    expect(() => parseOsmCatalog(encode([{ ...fixture, processedAt: '2020-01-01T00:00:00.000Z' }]), 'AC')).toThrow();
  });
});

const databaseUrl = process.env.TEST_DISCOVERY_DATABASE_URL;
describe.skipIf(!databaseUrl)('catálogo OSM no PostgreSQL', () => {
  const organizationId = crypto.randomUUID();
  const prisma = new PrismaService({ datasources: { db: { url: databaseUrl ?? 'postgresql://unused:unused@localhost:5432/unused' } } });
  const catalog = new OsmCatalogService(prisma);

  beforeAll(async () => { await prisma.$connect(); });
  afterAll(async () => {
    await prisma.osmCatalogSuppression.deleteMany({ where: { externalId: fixture.externalId } });
    await prisma.osmCatalogCandidate.deleteMany({ where: { externalId: { in: [fixture.externalId, 'node/987654322'] } } });
    await prisma.company.deleteMany({ where: { organizationId } });
    await prisma.$disconnect();
  });

  it('substitui atomicamente a UF e não altera empresas importadas por clientes', async () => {
    const company = await prisma.company.create({ data: {
      organizationId, name: 'Empresa fixture do cliente', city: 'Rio Branco', state: 'AC',
      segment: 'Livraria', sourceName: 'Fonte fixture de teste', externalId: 'fixture-cliente',
      expiresAt: new Date(Date.now() + 86_400_000),
    } });
    await catalog.replace('AC', encode([fixture]));
    expect(await prisma.osmCatalogCandidate.findUnique({ where: { externalId: fixture.externalId } })).toMatchObject({
      sourceUrl: fixture.sourceUrl, attribution: fixture.attribution, locationEvidence: fixture.locationEvidence,
    });
    await expect(catalog.replace('AC', encode([{ ...fixture, sourceUrl: 'https://example.org/' }]))).rejects.toThrow();
    expect(await prisma.osmCatalogCandidate.count({ where: { state: 'AC' } })).toBe(1);
    await catalog.replace('AC', encode([{ ...fixture, externalId: 'node/987654322', sourceUrl: 'https://www.openstreetmap.org/node/987654322' }]));
    expect(await prisma.osmCatalogCandidate.findUnique({ where: { externalId: fixture.externalId } })).toBeNull();
    await Promise.all([
      catalog.replace('AC', encode([fixture])),
      catalog.replace('AC', encode([{ ...fixture, externalId: 'node/987654322', sourceUrl: 'https://www.openstreetmap.org/node/987654322' }])),
    ]);
    expect(await prisma.osmCatalogCandidate.count({ where: { state: 'AC' } })).toBe(1);
    expect(await prisma.company.findUnique({ where: { id: company.id } })).toMatchObject({ name: company.name, organizationId });
  });

  it('consulta candidatos ativos por organização autorizada e respeita a chave de publicação', async () => {
    const allowedOrganization = crypto.randomUUID();
    const access = { requireMembership: async (id: string, authorization: string | undefined) => {
      if (id !== allowedOrganization || authorization !== `Bearer ${allowedOrganization}`) throw new ForbiddenException();
      return { userId: crypto.randomUUID(), role: 'OWNER' as const };
    } } as AccessService;
    const controller = new OsmCandidateController(access, prisma);
    const previous = process.env.OSM_CATALOG_SEARCH_ENABLED;
    try {
      await catalog.replace('AC', encode([fixture]));
      delete process.env.OSM_CATALOG_SEARCH_ENABLED;
      await expect(controller.list(allowedOrganization, `Bearer ${allowedOrganization}`, { state: 'AC' })).rejects.toBeInstanceOf(ServiceUnavailableException);
      process.env.OSM_CATALOG_SEARCH_ENABLED = 'true';
      const result = await controller.list(allowedOrganization, `Bearer ${allowedOrganization}`, { state: 'ac', city: 'rio', segment: 'books' });
      expect(result).toMatchObject({ total: 1, page: 1, items: [{ sourceUrl: fixture.sourceUrl, attribution: fixture.attribution, locationEvidence: fixture.locationEvidence }] });
      expect((await controller.list(allowedOrganization, `Bearer ${allowedOrganization}`, { state: 'AC', city: 'outra' })).total).toBe(0);
      await expect(controller.list(allowedOrganization, `Bearer ${allowedOrganization}`, { state: 'XX' })).rejects.toThrow('Filtros OSM inválidos');
      await expect(controller.list(allowedOrganization, 'Bearer outra-organizacao', { state: 'AC' })).rejects.toBeInstanceOf(ForbiddenException);
      await prisma.osmCatalogCandidate.update({ where: { externalId: fixture.externalId }, data: { expiresAt: new Date(Date.now() - 1000) } });
      expect((await controller.list(allowedOrganization, `Bearer ${allowedOrganization}`, { state: 'AC' })).total).toBe(0);
    } finally {
      if (previous === undefined) delete process.env.OSM_CATALOG_SEARCH_ENABLED;
      else process.env.OSM_CATALOG_SEARCH_ENABLED = previous;
    }
  });

  it('impede que um candidato suprimido retorne em atualizações da mesma UF', async () => {
    await catalog.replace('AC', encode([fixture]));
    expect(await catalog.suppress('RO', fixture.externalId)).toEqual({ deleted: 0 });
    expect(await catalog.replace('AC', encode([fixture]))).toBe(1);
    expect(await catalog.suppress('AC', fixture.externalId)).toEqual({ deleted: 1 });
    expect(await prisma.osmCatalogCandidate.findUnique({ where: { externalId: fixture.externalId } })).toBeNull();
    expect(await catalog.suppress('AC', fixture.externalId)).toEqual({ deleted: 0 });
    expect(await catalog.replace('AC', encode([fixture]))).toBe(0);
    expect(await prisma.osmCatalogCandidate.findUnique({ where: { externalId: fixture.externalId } })).toBeNull();
    await expect(catalog.suppress('AC', 'https://example.org/')).rejects.toThrow('ID OSM inválido');
    await expect(catalog.suppress('XX', fixture.externalId)).rejects.toThrow('UF');
    expect(await prisma.osmCatalogSuppression.findUnique({ where: { state_externalId: { state: 'AC', externalId: fixture.externalId } } })).toBeTruthy();
  });
});
