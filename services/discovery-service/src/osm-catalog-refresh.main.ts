import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createOSMStream } from 'osm-pbf-parser-node';
import { isBrazilianState, type OsmEntity } from './osm-extract';
import { prepareOsmCatalog } from './osm-catalog-refresh';
import { OsmCatalogService } from './osm-catalog';
import { PrismaService } from './prisma.service';

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const state = args[3]?.toUpperCase();
  if (args.length !== 4 || args[0] !== '--input' || args[2] !== '--state' || !state || !isBrazilianState(state)) {
    throw new Error('Use --input arquivo.osm.pbf --state UF');
  }
  const inputPath = resolve(args[1]!);
  if (!(await stat(inputPath)).isFile()) throw new Error('A entrada precisa ser um arquivo PBF');
  const entities = createOSMStream(inputPath, { withInfo: false, withTags: true }) as AsyncIterable<OsmEntity>;
  const prepared = await prepareOsmCatalog(entities, state, inputPath);
  const prisma = new PrismaService();
  try {
    const count = await new OsmCatalogService(prisma).replace(state, prepared.bytes);
    process.stdout.write(`Catálogo OSM da UF ${state} atualizado: ${count} candidatos, ${prepared.examined} objetos examinados.\n`);
  } finally { await prisma.$disconnect(); }
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Falha ao atualizar catálogo OSM'}\n`);
  process.exitCode = 1;
});
