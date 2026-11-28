import type { ExportPage } from './api';

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_RECORDS = 10_000;

/** Reúne uma seção pequena sem entregar um arquivo parcial em caso de erro ou limite. */
export async function collectExport(fetchPage: (after?: string) => Promise<ExportPage>): Promise<string> {
  const items: Record<string, unknown>[] = [];
  const seen = new Set<string>();
  const encoder = new TextEncoder();
  let bytes = 0;
  let after: string | undefined;

  while (true) {
    const page = await fetchPage(after);
    if (!Array.isArray(page.items)) throw new Error('Resposta de exportação inválida.');
    for (const item of page.items) {
      bytes += encoder.encode(JSON.stringify(item)).byteLength;
      if (bytes > MAX_BYTES || items.length >= MAX_RECORDS) throw new Error('Esta seção excede o limite de 10 MB ou 10 mil registros do navegador. Use a API paginada para obter todos os dados.');
      items.push(item);
    }
    if (page.nextCursor === null) break;
    if (!page.nextCursor || seen.has(page.nextCursor) || page.nextCursor === after || page.items.length === 0) throw new Error('Paginação de exportação inválida. Tente novamente.');
    seen.add(page.nextCursor);
    after = page.nextCursor;
  }
  const content = JSON.stringify({ exportedAt: new Date().toISOString(), items }, null, 2);
  if (encoder.encode(content).byteLength > MAX_BYTES) throw new Error('Esta seção excede o limite de 10 MB do navegador. Use a API paginada para obter todos os dados.');
  return content;
}

export function downloadExport(content: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
