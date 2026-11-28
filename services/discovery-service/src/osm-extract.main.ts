import { open, stat, unlink } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { once } from 'node:events';
import { finished } from 'node:stream/promises';
import { createOSMStream } from 'osm-pbf-parser-node';
import { isBrazilianState, toOsmCandidate, type OsmEntity } from './osm-extract';

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const option = (name: string): string | undefined => {
    const at = args.indexOf(name);
    return at >= 0 ? args[at + 1] : undefined;
  };
  const input = option('--input');
  const state = option('--state')?.toUpperCase();
  const output = option('--output');
  const limitRaw = option('--limit') ?? '1000';
  const limit = Number(limitRaw);
  if (!input || !state || !output || !isBrazilianState(state) || !Number.isSafeInteger(limit) || limit < 1 || limit > 10000) {
    throw new Error('Use --input arquivo.osm.pbf --state UF --output arquivo.ndjson [--limit 1..10000]');
  }
  const inputPath = resolve(input);
  const outputPath = resolve(output);
  if (inputPath === outputPath || !basename(inputPath).endsWith('.osm.pbf')) throw new Error('Entrada PBF inválida ou saída igual à entrada');
  if (!(await stat(inputPath)).isFile()) throw new Error('A entrada precisa ser um arquivo');

  const outputFile = await open(outputPath, 'wx');
  const stream = outputFile.createWriteStream();
  const processedAt = new Date().toISOString();
  let count = 0;
  let examined = 0;
  try {
    for await (const item of createOSMStream(inputPath, { withInfo: false, withTags: true })) {
      examined += 1;
      const candidate = toOsmCandidate(item as OsmEntity, state);
      if (!candidate) continue;
      // O limite restringe a saída; o extrato inteiro é percorrido para não ocultar erro de leitura no restante do arquivo.
      if (count >= limit) continue;
      if (!stream.write(`${JSON.stringify({ ...candidate, extractFile: basename(inputPath), processedAt })}\n`)) await once(stream, 'drain');
      count += 1;
    }
    stream.end();
    await finished(stream);
    process.stderr.write(`Extrato ${basename(inputPath)}: ${examined} objetos examinados, ${count} candidatos gravados.\n`);
  } catch (error) {
    stream.destroy();
    await finished(stream).catch(() => undefined);
    await unlink(outputPath).catch(() => undefined);
    throw error;
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Falha ao ler o extrato'}\n`);
  process.exitCode = 1;
});
