import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from './api';

const states = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
interface Filters { state: string; city: string; segment: string }

export function OsmCandidatePanel({ accessToken, organizationId }: { accessToken: string; organizationId: string }): React.JSX.Element {
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [segment, setSegment] = useState('');
  const [filters, setFilters] = useState<Filters | null>(null);
  const [page, setPage] = useState(1);
  const candidates = useQuery({
    queryKey: ['osm-candidates', organizationId, filters, page],
    queryFn: () => api.osmCandidates(accessToken, organizationId, { ...filters!, page }),
    enabled: filters !== null,
    retry: false,
  });

  function search(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!state) return;
    setPage(1);
    setFilters({ state, city: city.trim(), segment: segment.trim() });
    if (filters?.state === state && filters.city === city.trim() && filters.segment === segment.trim() && page === 1) void candidates.refetch();
  }

  return <section className="surface"><h2>Candidatos OpenStreetMap</h2>
    <p className="muted">Dados públicos do OSM, separados das empresas importadas. São candidatos não verificados: nome, atividade, endereço e website podem estar desatualizados. A consulta depende da revisão jurídica e da ativação pelo operador.</p>
    <form onSubmit={search}><label htmlFor="osm-state">UF</label><select id="osm-state" value={state} onChange={(event) => setState(event.target.value)} required><option value="">Selecione...</option>{states.map((item) => <option key={item} value={item}>{item}</option>)}</select>
      <label htmlFor="osm-city">Cidade (opcional)</label><input id="osm-city" value={city} onChange={(event) => setCity(event.target.value)} maxLength={100} />
      <label htmlFor="osm-segment">Categoria OSM (opcional)</label><input id="osm-segment" value={segment} onChange={(event) => setSegment(event.target.value)} maxLength={100} placeholder="Ex.: shop:books" />
      <button className="primary-button" type="submit">Consultar candidatos</button></form>
    {candidates.isLoading && <p>Consultando...</p>}
    {candidates.isError && <div role="alert" className="notice error">{candidates.error instanceof ApiError && candidates.error.status === 503 ? 'Consulta OSM ainda não habilitada para publicação.' : 'Não foi possível consultar o catálogo.'}</div>}
    {candidates.data?.total === 0 && <p className="muted">Nenhum candidato ativo encontrado para estes filtros. O catálogo pode ainda não ter sido carregado.</p>}
    {candidates.data && candidates.data.total > 0 && <><p>{candidates.data.total} candidatos encontrados.</p>{candidates.data.items.map((item) => <article className="company-row" key={item.externalId}>
      <strong>{item.name}</strong><span>{item.city}/{item.state} · {item.segment}</span>
      <small>Processado em {new Date(item.processedAt).toLocaleDateString('pt-BR')} · Localização: {item.locationEvidence === 'ibge:municipality-name' ? 'nome do município associado ao IBGE' : 'UF informada no OSM'}</small>
      <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">Ver registro no OpenStreetMap</a>
      {item.locationSourceUrl && <a href={item.locationSourceUrl} target="_blank" rel="noopener noreferrer">Fonte da associação de município</a>}
      {item.website && <a href={item.website} target="_blank" rel="noopener noreferrer">Website informado no OSM (não verificado)</a>}
    </article>)}<p className="muted"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors — dados sob ODbL 1.0</a>. A apresentação não confirma a existência atual do estabelecimento.</p>
      {candidates.data.total > 20 && <div className="pagination"><button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button><span>Página {page}</span><button type="button" disabled={page * 20 >= candidates.data.total} onClick={() => setPage(page + 1)}>Próxima</button></div>}</>}
  </section>;
}
