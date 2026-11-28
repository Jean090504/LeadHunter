import { describe, expect, it } from 'vitest';
import { toOsmCandidate } from './osm-extract';

describe('extração OSM', () => {
  const entity = { type: 'node', id: 123, tags: { name: 'Loja Exemplo', shop: 'books', 'addr:city': 'Rio Branco', 'addr:state': 'Acre', website: 'https://example.org' } };

  it('mantém ID, URL e atribuição da fonte para um estabelecimento com UF confirmada', () => {
    expect(toOsmCandidate(entity, 'AC')).toMatchObject({
      name: 'Loja Exemplo', city: 'Rio Branco', state: 'AC', segment: 'shop:books',
      externalId: 'node/123', sourceUrl: 'https://www.openstreetmap.org/node/123',
      attribution: '© OpenStreetMap contributors (ODbL 1.0)', website: 'https://example.org/',
      locationEvidence: 'osm:addr:state',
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

  it('confirma cidade sem UF apenas quando o nome identifica uma única UF no IBGE', () => {
    const withoutState = { ...entity, tags: { ...entity.tags, 'addr:city': 'Ji-Paraná', 'addr:state': undefined } };
    expect(toOsmCandidate(withoutState, 'RO')).toMatchObject({
      city: 'Ji-Paraná', state: 'RO', locationEvidence: 'ibge:municipality-name',
      locationSourceUrl: 'https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado',
    });
    expect(toOsmCandidate(withoutState, 'AC')).toBeNull();
  });

  it('exige UF explícita para município homônimo e rejeita cidade conhecida de outra UF', () => {
    const withoutState = { ...entity, tags: { ...entity.tags, 'addr:state': undefined } };
    expect(toOsmCandidate(withoutState, 'AC')).toBeNull(); // Rio Branco também existe em MT.
    expect(toOsmCandidate({ ...entity, tags: { ...entity.tags, 'addr:city': 'Cacoal', 'addr:state': undefined } }, 'AC')).toBeNull();
    expect(toOsmCandidate({ ...entity, tags: { ...entity.tags, 'addr:city': 'Cacoal' } }, 'AC')).toBeNull();
    expect(toOsmCandidate({ ...entity, tags: { ...entity.tags, 'addr:city': 'Cidade Inexistente' } }, 'AC'))
      .toHaveProperty('locationEvidence', 'osm:addr:state');
  });

  it('descarta controles de texto em campos externos antes de gerar NDJSON', () => {
    expect(toOsmCandidate({ ...entity, tags: { ...entity.tags, name: 'Loja\nForjada' } }, 'AC')).toBeNull();
    expect(toOsmCandidate({ ...entity, tags: { ...entity.tags, shop: 'books\rspoof' } }, 'AC')).toBeNull();
  });
});
