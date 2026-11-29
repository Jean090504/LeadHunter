import { isBrazilianState } from './osm-extract';
import { OsmCatalogService } from './osm-catalog';
import { PrismaService } from './prisma.service';

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const state = args[1]?.toUpperCase();
  if (args.length !== 4 || args[0] !== '--state' || args[2] !== '--external-id' || !state || !isBrazilianState(state)) {
    throw new Error('Use --state UF --external-id node/123');
  }
  const prisma = new PrismaService();
  try {
    const result = await new OsmCatalogService(prisma).suppress(state, args[3]!);
    process.stdout.write(`ID OSM ${args[3]} suprimido na UF ${state}; ${result.deleted} candidato removido.\n`);
  } finally { await prisma.$disconnect(); }
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Falha ao suprimir candidato OSM'}\n`);
  process.exitCode = 1;
});
