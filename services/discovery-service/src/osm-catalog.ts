import { z } from 'zod';
import { isBrazilianState } from './osm-extract';
import { PrismaService } from './prisma.service';

export const MAX_CATALOG_BYTES = 10 * 1024 * 1024;
const RETENTION_DAYS = 30;
const IBGE_URL = 'https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado';
const candidateSchema = z.strictObject({
  name: z.string().trim().min(2).max(160).regex(/^[^\x00-\x1f]+$/),
  city: z.string().trim().min(2).max(100).regex(/^[^\x00-\x1f]+$/),
  state: z.string().length(2).refine(isBrazilianState),
  segment: z.string().regex(/^(shop|office):[^\x00-\x1f]{1,93}$/).max(100),
  externalId: z.string().regex(/^(node|way|relation)\/[1-9]\d{0,15}$/),
  website: z.string().max(500).optional(),
  sourceName: z.literal('OpenStreetMap'),
  sourceUrl: z.string().max(100),
  attribution: z.literal('© OpenStreetMap contributors (ODbL 1.0)'),
  locationEvidence: z.enum(['osm:addr:state', 'ibge:municipality-name']),
  locationSourceUrl: z.string().optional(),
  extractFile: z.string().regex(/^[A-Za-z0-9_.-]{1,120}\.osm\.pbf$/),
  processedAt: z.string(),
});

type Candidate = z.infer<typeof candidateSchema>;

function validWebsite(value: string): boolean {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && Boolean(url.hostname) && !url.username && !url.password;
  } catch { return false; }
}

/** Valida o arquivo inteiro antes de tocar no banco; nenhuma linha externa é confiável. */
export function parseOsmCatalog(bytes: Uint8Array, state: string, now = new Date()): { candidates: Candidate[]; expiresAt: Date } {
  if (!isBrazilianState(state) || bytes.byteLength > MAX_CATALOG_BYTES) throw new Error('UF ou tamanho do catálogo inválido');
  let contents: string;
  try { contents = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { throw new Error('Catálogo não está em UTF-8 válido'); }
  const lines = contents.endsWith('\n') ? contents.slice(0, -1).split('\n') : contents.split('\n');
  if (lines.length < 1 || lines.length > 10_000) throw new Error('Catálogo deve ter entre 1 e 10000 candidatos');
  const candidates: Candidate[] = [];
  const identifiers = new Set<string>();
  let processedAt: Date | undefined;
  let extractFile: string | undefined;
  for (const [index, line] of lines.entries()) {
    let raw: unknown;
    try { raw = JSON.parse(line); }
    catch { throw new Error(`JSON inválido na linha ${index + 1}`); }
    const parsed = candidateSchema.safeParse(raw);
    if (!parsed.success) throw new Error(`Candidato inválido na linha ${index + 1}`);
    const item = parsed.data;
    const date = new Date(item.processedAt);
    if (item.state !== state || item.sourceUrl !== `https://www.openstreetmap.org/${item.externalId}` ||
        (item.website && !validWebsite(item.website)) ||
        (item.locationEvidence === 'ibge:municipality-name' ? item.locationSourceUrl !== IBGE_URL : item.locationSourceUrl !== undefined) ||
        !Number.isFinite(date.getTime()) || date.toISOString() !== item.processedAt ||
        date.getTime() > now.getTime() + 5 * 60_000 || date.getTime() + RETENTION_DAYS * 86_400_000 <= now.getTime() ||
        (processedAt && processedAt.getTime() !== date.getTime()) || (extractFile && extractFile !== item.extractFile) ||
        identifiers.has(item.externalId)) throw new Error(`Proveniência ou duplicidade inválida na linha ${index + 1}`);
    processedAt = date;
    extractFile = item.extractFile;
    identifiers.add(item.externalId);
    candidates.push(item);
  }
  return { candidates, expiresAt: new Date(processedAt!.getTime() + RETENTION_DAYS * 86_400_000) };
}

export class OsmCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async replace(state: string, bytes: Uint8Array, now = new Date()): Promise<number> {
    const { candidates, expiresAt } = parseOsmCatalog(bytes, state, now);
    await this.prisma.$transaction(async (tx) => {
      // A troca por UF é atômica; um erro de banco preserva o catálogo anterior.
      // O bloqueio serializa duas importações da mesma UF mesmo quando ainda não há linhas a bloquear.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(16016, hashtext(${state})) IS NULL AS acquired`;
      await tx.osmCatalogCandidate.deleteMany({ where: { state } });
      for (let index = 0; index < candidates.length; index += 500) {
        await tx.osmCatalogCandidate.createMany({ data: candidates.slice(index, index + 500).map((item) => ({
          externalId: item.externalId, name: item.name, city: item.city, state: item.state,
          segment: item.segment, website: item.website, sourceUrl: item.sourceUrl,
          attribution: item.attribution, locationEvidence: item.locationEvidence,
          locationSourceUrl: item.locationSourceUrl, extractFile: item.extractFile,
          processedAt: new Date(item.processedAt), expiresAt,
        })) });
      }
    }, { maxWait: 60_000, timeout: 60_000 });
    return candidates.length;
  }
}
