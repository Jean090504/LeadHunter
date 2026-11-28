import type { CompanyInput } from './api';
import { isCnpjFormat, normalizeCnpj } from './cnpj';

const columns = ['name', 'city', 'state', 'segment', 'cnpj', 'externalId', 'website'] as const;
const states = new Set(['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO']);

export const MAX_COMPANY_CSV_BYTES = 128 * 1024;

function rowsFromCsv(value: string, delimiter: ',' | ';'): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let closedQuote = false;
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (quoted) {
      if (character === '"' && value[index + 1] === '"') { field += '"'; index += 1; }
      else if (character === '"') { quoted = false; closedQuote = true; }
      else field += character;
      continue;
    }
    if (character === '"') {
      if (field || closedQuote) throw new Error(`Aspas inválidas na linha ${rows.length + 1}.`);
      quoted = true;
    } else if (character === delimiter || character === '\n' || character === '\r') {
      row.push(field);
      field = '';
      closedQuote = false;
      if (character !== delimiter) {
        if (character === '\r' && value[index + 1] === '\n') index += 1;
        rows.push(row);
        row = [];
        if (rows.length > 101) throw new Error('O arquivo pode conter no máximo 100 empresas.');
      }
    } else {
      if (closedQuote) throw new Error(`Texto após aspas na linha ${rows.length + 1}.`);
      field += character;
    }
  }
  if (quoted) throw new Error('Há aspas sem fechamento no arquivo CSV.');
  if (field || row.length || closedQuote) rows.push([...row, field]);
  return rows;
}

export function parseCompanyCsv(raw: string): CompanyInput[] {
  const text = raw.replace(/^\uFEFF/, '');
  if (!text || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(text)) throw new Error('O arquivo CSV está vazio ou contém caracteres de controle.');
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = firstLine.includes(';') && !firstLine.includes(',') ? ';' : ',';
  const rows = rowsFromCsv(text, delimiter);
  const header = rows.shift()?.map((field) => field.trim());
  if (!header || header.length !== columns.length || new Set(header).size !== columns.length || columns.some((column) => !header.includes(column))) {
    throw new Error(`O cabeçalho deve conter: ${columns.join(', ')}.`);
  }
  if (!rows.length || rows.length > 100) throw new Error('Informe entre 1 e 100 empresas no CSV.');
  const seen = new Set<string>();
  return rows.map((row, index) => {
    const line = index + 2;
    if (row.length !== header.length) throw new Error(`A linha ${line} tem número incorreto de colunas.`);
    const record = Object.fromEntries(header.map((column, columnIndex) => [column, row[columnIndex]?.trim() ?? ''])) as Record<(typeof columns)[number], string>;
    const { name, city, segment, externalId, website } = record;
    const state = record.state.toUpperCase();
    const cnpj = normalizeCnpj(record.cnpj);
    if (name.length < 2 || name.length > 160 || city.length < 2 || city.length > 100 || segment.length < 2 || segment.length > 100 || !states.has(state)) throw new Error(`Nome, cidade, UF ou segmento inválido na linha ${line}.`);
    if (record.cnpj && !isCnpjFormat(cnpj)) throw new Error(`CNPJ inválido na linha ${line}.`);
    if (externalId.length > 120 || (!cnpj && !externalId)) throw new Error(`Informe CNPJ ou externalId válido na linha ${line}.`);
    if (website) {
      try {
        const url = new URL(website);
        if (!['http:', 'https:'].includes(url.protocol) || website.length > 500) throw new Error();
      } catch { throw new Error(`Website inválido na linha ${line}.`); }
    }
    for (const key of [cnpj && `cnpj:${cnpj}`, externalId && `externalId:${externalId}`].filter(Boolean)) {
      if (seen.has(key)) throw new Error(`Identificador repetido na linha ${line}.`);
      seen.add(key);
    }
    return { name, city, state, segment, ...(cnpj && { cnpj }), ...(externalId && { externalId }), ...(website && { website }) };
  });
}
