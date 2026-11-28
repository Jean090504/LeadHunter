import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { OsmCatalogService, parseOsmCatalog } from './osm-catalog';
import { toOsmCandidate } from './osm-extract';
import { PrismaService } from './prisma.service';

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
});
