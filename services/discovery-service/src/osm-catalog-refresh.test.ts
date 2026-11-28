import { describe, expect, it } from 'vitest';
import { parseOsmCatalog } from './osm-catalog';
import { prepareOsmCatalog } from './osm-catalog-refresh';
import type { OsmEntity } from './osm-extract';

const entity = (id: number): OsmEntity => ({
  type: 'node', id,
  tags: { name: `Loja ${id}`, shop: 'books', 'addr:city': 'Cacoal', 'addr:state': 'RO' },
});

async function* items(count: number): AsyncGenerator<OsmEntity> {
  for (let id = 1; id <= count; id += 1) yield entity(id);
}

describe('atualização segura do catálogo OSM', () => {
  it('lê o extrato completo e entrega NDJSON validado da UF', async () => {
    const now = new Date('2026-11-28T12:00:00.000Z');
    const result = await prepareOsmCatalog(items(2), 'RO', 'C:/dados/rondonia.osm.pbf', now);
    expect(result).toMatchObject({ examined: 2, count: 2 });
    expect(parseOsmCatalog(result.bytes, 'RO', now).candidates.map((item) => item.externalId)).toEqual(['node/1', 'node/2']);
  });

  it('rejeita extrato vazio, incompleto ou com erro de leitura antes da gravação', async () => {
    await expect(prepareOsmCatalog(items(0), 'RO', 'rondonia.osm.pbf')).rejects.toThrow('não contém candidatos');
    await expect(prepareOsmCatalog(items(10_001), 'RO', 'rondonia.osm.pbf')).rejects.toThrow('excede 10000');
    async function* broken(): AsyncGenerator<OsmEntity> { yield entity(1); throw new Error('PBF truncado'); }
    await expect(prepareOsmCatalog(broken(), 'RO', 'rondonia.osm.pbf')).rejects.toThrow('PBF truncado');
  });

  it('rejeita nome de extrato incompatível com a proveniência', async () => {
    await expect(prepareOsmCatalog(items(1), 'RO', 'rondonia inválida.osm.pbf')).rejects.toThrow('nome do extrato');
  });
});
