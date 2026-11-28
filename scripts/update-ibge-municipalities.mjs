import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';

const sourceUrl = 'https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado';
const target = new URL('../services/discovery-service/src/ibge-municipalities.ts', import.meta.url);
const states = new Set('AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' '));
const fold = (name) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();

const response = await fetch(sourceUrl, { signal: AbortSignal.timeout(60_000) });
if (!response.ok) throw new Error(`IBGE respondeu HTTP ${response.status}`);
const raw = await response.text();
const municipalities = JSON.parse(raw);
if (!Array.isArray(municipalities) || municipalities.length < 5_500 || municipalities.length > 5_600) {
  throw new Error('Quantidade de municípios fora da faixa esperada');
}

const ids = new Set();
const names = new Map();
const seenStates = new Set();
for (const entry of municipalities) {
  const id = entry['municipio-id'];
  const name = entry['municipio-nome'];
  const state = entry['UF-sigla'];
  if (!Number.isSafeInteger(id) || ids.has(id) || typeof name !== 'string' || !name.trim() || !states.has(state)) {
    throw new Error('Resposta do IBGE contém município inválido ou duplicado');
  }
  ids.add(id);
  seenStates.add(state);
  const key = fold(name);
  if (!names.has(key)) names.set(key, new Set());
  names.get(key).add(state);
}
if (seenStates.size !== 27) throw new Error('Resposta do IBGE não cobre as 27 UFs');

const entries = [...names].sort(([left], [right]) => left.localeCompare(right, 'en'));
const body = entries.map(([name, ufs]) => `  ${JSON.stringify(name)}: ${JSON.stringify([...ufs].sort())},`).join('\n');
const checksum = createHash('sha256').update(raw).digest('hex');
const output = `// Gerado por scripts/update-ibge-municipalities.mjs em ${new Date().toISOString().slice(0, 10)}.\n` +
  `// Fonte: ${sourceUrl}\n` +
  `// SHA-256 da resposta original: ${checksum}; ${municipalities.length} municípios; ${entries.length} nomes normalizados.\n` +
  `export const municipalityStates: Readonly<Record<string, readonly string[]>> = {\n${body}\n};\n`;
await writeFile(target, output, 'utf8');
process.stdout.write(`${municipalities.length} municípios, ${entries.length} nomes, SHA-256 ${checksum}\n`);
