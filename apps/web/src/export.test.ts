import { describe, expect, it } from 'vitest';
import { collectExport } from './export';

describe('collectExport', () => {
  it('percorre todos os cursores e preserva os registros', async () => {
    const afterValues: (string | undefined)[] = [];
    const content = await collectExport(async (after) => {
      afterValues.push(after);
      return after ? { items: [{ id: 'b' }], nextCursor: null } : { items: [{ id: 'a' }], nextCursor: 'a' };
    });
    expect(afterValues).toEqual([undefined, 'a']);
    expect(JSON.parse(content)).toMatchObject({ items: [{ id: 'a' }, { id: 'b' }] });
  });

  it('recusa paginação circular sem entregar arquivo parcial', async () => {
    await expect(collectExport(async () => ({ items: [{ id: 'a' }], nextCursor: 'a' }))).rejects.toThrow('Paginação');
  });

  it('recusa arquivo acima do limite do navegador', async () => {
    await expect(collectExport(async () => ({ items: [{ data: 'x'.repeat(10 * 1024 * 1024) }], nextCursor: null }))).rejects.toThrow('limite');
  });
});
