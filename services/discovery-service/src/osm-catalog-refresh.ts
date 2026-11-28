import { basename } from 'node:path';
import { MAX_CATALOG_BYTES, parseOsmCatalog } from './osm-catalog';
import { isBrazilianState, toOsmCandidate, type OsmEntity } from './osm-extract';

const MAX_CANDIDATES = 10_000;
const PBF_NAME = /^[A-Za-z0-9_.-]{1,120}\.osm\.pbf$/;

/** Prepara uma UF completa antes de permitir a substituição do catálogo existente. */
export async function prepareOsmCatalog(
  entities: AsyncIterable<OsmEntity>, state: string, inputPath: string, now = new Date(),
): Promise<{ bytes: Uint8Array; examined: number; count: number }> {
  const extractFile = basename(inputPath);
  if (!isBrazilianState(state) || !PBF_NAME.test(extractFile)) throw new Error('UF ou nome do extrato PBF inválido');
  const lines: string[] = [];
  let examined = 0;
  let count = 0;
  let size = 0;
  for await (const entity of entities) {
    examined += 1;
    const candidate = toOsmCandidate(entity, state);
    if (!candidate) continue;
    count += 1;
    // Um catálogo parcial apagaria candidatos válidos da UF na troca transacional.
    if (count > MAX_CANDIDATES) throw new Error('Extrato excede 10000 candidatos para a UF; use um recorte menor');
    const line = `${JSON.stringify({ ...candidate, extractFile, processedAt: now.toISOString() })}\n`;
    size += Buffer.byteLength(line, 'utf8');
    if (size > MAX_CATALOG_BYTES) throw new Error('Extrato excede 10 MB de candidatos para a UF; use um recorte menor');
    lines.push(line);
  }
  if (count === 0) throw new Error('Extrato não contém candidatos para a UF; catálogo anterior preservado');
  const bytes = Buffer.from(lines.join(''), 'utf8');
  parseOsmCatalog(bytes, state, now);
  return { bytes, examined, count };
}
