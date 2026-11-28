import { municipalityStates } from './ibge-municipalities';

export interface OsmEntity {
  type?: unknown;
  id?: unknown;
  tags?: unknown;
}

export interface OsmCandidate {
  name: string;
  city: string;
  state: string;
  segment: string;
  externalId: string;
  website?: string;
  sourceName: 'OpenStreetMap';
  sourceUrl: string;
  attribution: '© OpenStreetMap contributors (ODbL 1.0)';
  locationEvidence: 'osm:addr:state' | 'ibge:municipality-name';
  locationSourceUrl?: string;
}

const stateNames: Record<string, string> = {
  AC: 'ACRE', AL: 'ALAGOAS', AP: 'AMAPA', AM: 'AMAZONAS', BA: 'BAHIA', CE: 'CEARA',
  DF: 'DISTRITO FEDERAL', ES: 'ESPIRITO SANTO', GO: 'GOIAS', MA: 'MARANHAO', MT: 'MATO GROSSO',
  MS: 'MATO GROSSO DO SUL', MG: 'MINAS GERAIS', PA: 'PARA', PB: 'PARAIBA', PR: 'PARANA',
  PE: 'PERNAMBUCO', PI: 'PIAUI', RJ: 'RIO DE JANEIRO', RN: 'RIO GRANDE DO NORTE',
  RS: 'RIO GRANDE DO SUL', RO: 'RONDONIA', RR: 'RORAIMA', SC: 'SANTA CATARINA',
  SP: 'SAO PAULO', SE: 'SERGIPE', TO: 'TOCANTINS',
};

export function isBrazilianState(value: string): boolean {
  return Object.hasOwn(stateNames, value);
}

function fold(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();
}

function tagsOf(value: unknown): Record<string, string> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const tags = value as Record<string, unknown>;
  return Object.fromEntries(Object.entries(tags).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
}

/** Exige UF explícita no OSM ou município com nome exclusivo em uma UF no cadastro do IBGE. */
export function toOsmCandidate(entity: OsmEntity, state: string): OsmCandidate | null {
  if (!isBrazilianState(state) || !['node', 'way', 'relation'].includes(String(entity.type))) return null;
  if (!Number.isSafeInteger(entity.id) || Number(entity.id) <= 0) return null;
  const tags = tagsOf(entity.tags);
  if (!tags) return null;
  const category = tags.shop ? 'shop' : tags.office ? 'office' : null;
  const kind = category ? tags[category]?.trim() : undefined;
  if (!category || !kind || ['vacant', 'government', 'no'].includes(kind)) return null;
  const name = tags.name?.trim();
  const city = tags['addr:city']?.trim();
  const taggedState = tags['addr:state'];
  if (!name || name.length < 2 || name.length > 160 || !city || city.length < 2 || city.length > 100 || /[\x00-\x1f]/.test(name) || /[\x00-\x1f]/.test(city)) return null;
  const knownStates = municipalityStates[fold(city)];
  let locationEvidence: OsmCandidate['locationEvidence'];
  if (taggedState) {
    const normalizedState = fold(taggedState);
    if (normalizedState !== state && normalizedState !== stateNames[state]) return null;
    // Uma cidade reconhecida em outra UF invalida o endereço; nomes homônimos aceitam a UF explícita.
    if (knownStates && !knownStates.includes(state)) return null;
    locationEvidence = 'osm:addr:state';
  } else {
    if (knownStates?.length !== 1 || knownStates[0] !== state) return null;
    locationEvidence = 'ibge:municipality-name';
  }
  const segment = `${category}:${kind}`;
  if (segment.length > 100 || /[\x00-\x1f]/.test(segment)) return null;
  const externalId = `${entity.type}/${entity.id}`;
  const rawWebsite = tags.website ?? tags['contact:website'];
  let website: string | undefined;
  if (rawWebsite && rawWebsite.length <= 500) {
    try {
      const parsed = new URL(rawWebsite);
      if (['http:', 'https:'].includes(parsed.protocol) && parsed.hostname && !parsed.username && !parsed.password) website = parsed.href;
    } catch { /* URL externa inválida é ignorada, sem acessar a rede. */ }
  }
  return {
    name, city, state, segment, externalId, ...(website ? { website } : {}),
    sourceName: 'OpenStreetMap',
    sourceUrl: `https://www.openstreetmap.org/${externalId}`,
    attribution: '© OpenStreetMap contributors (ODbL 1.0)',
    locationEvidence,
    ...(locationEvidence === 'ibge:municipality-name' ? { locationSourceUrl: 'https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado' } : {}),
  };
}
