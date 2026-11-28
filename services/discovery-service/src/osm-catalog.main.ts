import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { isBrazilianState } from './osm-extract';
import { MAX_CATALOG_BYTES, OsmCatalogService } from './osm-catalog';
import { PrismaService } from './prisma.service';

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length !== 4 || args[0] !== '--input' || args[2] !== '--state' || !isBrazilianState(args[3] ?? '')) {
    throw new Error('Use --input candidatos.ndjson --state UF');
  }
  const path = resolve(args[1]!);
  const info = await stat(path);
  if (!info.isFile() || info.size > MAX_CATALOG_BYTES) throw new Error('Arquivo de catálogo inválido ou acima de 10 MB');
  const bytes = await readFile(path);
  const prisma = new PrismaService();
  try {
    const count = await new OsmCatalogService(prisma).replace(args[3]!, bytes);
    process.stdout.write(`Catálogo OSM da UF ${args[3]} atualizado: ${count} candidatos.\n`);
  } finally { await prisma.$disconnect(); }
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Falha ao atualizar catálogo OSM'}\n`);
  process.exitCode = 1;
});
