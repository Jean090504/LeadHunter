import { describe, expect, it } from 'vitest';
import { toOsmCandidate } from './osm-extract';

describe('extração OSM', () => {
  const entity = { type: 'node', id: 123, tags: { name: 'Loja Exemplo', shop: 'books', 'addr:city': 'Rio Branco', 'addr:state': 'Acre', website: 'https://example.org' } };

  it('mantém ID, URL e atribuição da fonte para um estabelecimento com UF confirmada', () => {
    expect(toOsmCandidate(entity, 'AC')).toMatchObject({
      name: 'Loja Exemplo', city: 'Rio Branco', state: 'AC', segment: 'shop:books',
      externalId: 'node/123', sourceUrl: 'https://www.openstreetmap.org/node/123',
      attribution: '© OpenStreetMap contributors (ODbL 1.0)', website: 'https://example.org/',
    });
  });

  it('não atribui UF por suposição nem considera entidade sem endereço', () => {
    expect(toOsmCandidate(entity, 'AM')).toBeNull();
    expect(toOsmCandidate({ ...entity, tags: { ...entity.tags, 'addr:city': '' } }, 'AC')).toBeNull();
  });

  it('ignora lojas vagas e URLs fora de HTTP(S)', () => {
    expect(toOsmCandidate({ ...entity, tags: { ...entity.tags, shop: 'vacant' } }, 'AC')).toBeNull();
    expect(toOsmCandidate({ ...entity, tags: { ...entity.tags, website: 'file:///etc/passwd' } }, 'AC')).not.toHaveProperty('website');
    expect(toOsmCandidate({ ...entity, tags: { ...entity.tags, website: 'https://user:secret@example.org' } }, 'AC')).not.toHaveProperty('website');
  });
});
