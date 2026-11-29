import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, Company, CompanyInput } from './api';
import { ExportPanel } from './ExportPanel';
import { CsvImportPanel } from './CsvImportPanel';
import { ImportAttempt } from './import-attempt';
import { normalizeCnpj } from './cnpj';
import { OsmCandidatePanel } from './OsmCandidatePanel';
import { LeadPanel } from './LeadPanel';
import { WebsiteInspectionPanel } from './WebsiteInspectionPanel';

const states = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];

export function DiscoveryPanel({ accessToken, organizationId, canErase }: { accessToken: string; organizationId: string; canErase: boolean }): React.JSX.Element {
  const [sourceName, setSourceName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [retentionDays, setRetentionDays] = useState(90);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [company, setCompany] = useState<CompanyInput>({ name: '', city: '', state: '', segment: '', externalId: '' });
  const [nameFilter, setNameFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [eraseConfirmation, setEraseConfirmation] = useState('');
  const [leadDraft, setLeadDraft] = useState<Company | null>(null);
  const importAttempt = useRef(new ImportAttempt());
  const queryClient = useQueryClient();
  const companies = useQuery({ queryKey: ['companies', organizationId, nameFilter, cityFilter, stateFilter, segmentFilter, page], queryFn: () => api.companies(accessToken, organizationId, { name: nameFilter, city: cityFilter, state: stateFilter, segment: segmentFilter, page }) });

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!rightsConfirmed) { setMessage('Confirme os direitos de uso dos dados antes de importar.'); return; }
    setBusy(true); setMessage('');
    try {
      const normalized: CompanyInput = { ...company, name: company.name.trim(), city: company.city.trim(), state: company.state.trim().toUpperCase(), segment: company.segment.trim(), cnpj: company.cnpj ? normalizeCnpj(company.cnpj) || undefined : undefined, externalId: company.externalId?.trim() || undefined, website: company.website?.trim() || undefined };
      const normalizedSource = sourceName.trim();
      const normalizedSourceUrl = sourceUrl.trim() || undefined;
      const idempotencyKey = importAttempt.current.keyFor(JSON.stringify({ organizationId, sourceName: normalizedSource, sourceUrl: normalizedSourceUrl, retentionDays, company: normalized }));
      const result = await api.importCompanies(accessToken, organizationId, normalizedSource, rightsConfirmed, retentionDays, idempotencyKey, [normalized], normalizedSourceUrl);
      importAttempt.current.clear();
      setMessage(result.replayed ? 'Esta importação já havia sido concluída.' : result.insertedCount ? 'Empresa importada com origem registrada.' : 'Identificador já cadastrado ou suprimido.');
      setCompany({ name: '', city: '', state: '', segment: '', externalId: '' });
      setRightsConfirmed(false);
      await queryClient.invalidateQueries({ queryKey: ['companies', organizationId] });
    } catch (error) { setMessage(error instanceof ApiError ? error.message : 'Falha na importação.'); }
    finally { setBusy(false); }
  }

  async function erase(): Promise<void> {
    if (eraseConfirmation !== 'EXCLUIR') return;
    setBusy(true); setMessage('');
    try {
      const result = await api.eraseCompanies(accessToken, organizationId);
      setEraseConfirmation('');
      setMessage(`${result.deletedCompanies} empresas e ${result.deletedBatches} lotes excluídos.`);
      await queryClient.invalidateQueries({ queryKey: ['companies', organizationId] });
    } catch (error) { setMessage(error instanceof ApiError ? error.message : 'Falha ao excluir dados.'); }
    finally { setBusy(false); }
  }

  async function suppress(companyToSuppress: Company): Promise<void> {
    if (!window.confirm(`Remover ${companyToSuppress.name} e impedir nova importação por ${retentionDays} dias?`)) return;
    setBusy(true); setMessage('');
    try {
      await api.suppressCompany(accessToken, organizationId, companyToSuppress, retentionDays);
      setMessage('Empresa removida e identificador suprimido.');
      await queryClient.invalidateQueries({ queryKey: ['companies', organizationId] });
    } catch (error) { setMessage(error instanceof ApiError ? error.message : 'Falha ao suprimir empresa.'); }
    finally { setBusy(false); }
  }

  return <section className="discovery-grid"><div className="surface"><h2>Importar empresa</h2><p className="muted">Informe dados reais de uma fonte autorizada. CNPJ ou ID da fonte é necessário para evitar duplicatas.</p><form onSubmit={(event) => void submit(event)}>
    <label htmlFor="source-name">Nome da fonte</label><input id="source-name" value={sourceName} onChange={(event) => setSourceName(event.target.value)} required minLength={2} maxLength={120} />
    <label htmlFor="source-url">Link da fonte (opcional)</label><input id="source-url" type="url" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://exemplo.com/dados" maxLength={500} /><p className="muted">Informe a página pública de origem, se houver. Links com parâmetros, credenciais ou fragmentos não são aceitos.</p>
    <label htmlFor="retention-days">Retenção dos dados (dias)</label><input id="retention-days" type="number" min={1} max={365} value={retentionDays} onChange={(event) => setRetentionDays(Number(event.target.value))} required /><p className="muted">Escolha um prazo permitido pela fonte e adequado à finalidade, entre 1 e 365 dias.</p>
    {(['name', 'city', 'state', 'segment', 'cnpj', 'externalId', 'website'] as const).map((field) => <div key={field}><label htmlFor={`company-${field}`}>{({ name: 'Empresa', city: 'Cidade', state: 'UF', segment: 'Segmento', cnpj: 'CNPJ (opcional)', externalId: 'ID na fonte (opcional)', website: 'Website informado (não verificado)' })[field]}</label><input id={`company-${field}`} value={company[field] ?? ''} onChange={(event) => setCompany({ ...company, [field]: event.target.value })} required={['name', 'city', 'state', 'segment'].includes(field)} maxLength={field === 'website' ? 500 : 160} /></div>)}
    <label className="check-label"><input type="checkbox" checked={rightsConfirmed} onChange={(event) => setRightsConfirmed(event.target.checked)} /> Confirmo que posso usar estes dados para esta finalidade.</label>
    {message && <div role="status" className="notice">{message}</div>}<button className="primary-button" disabled={busy || !rightsConfirmed} type="submit">{busy ? 'Importando...' : 'Importar empresa'}</button>
  </form></div><div className="surface"><h2>Empresas importadas</h2><p className="muted">Dados declarados pela fonte; presença digital ainda não foi verificada.</p><label htmlFor="filter-name">Filtrar nome</label><input id="filter-name" value={nameFilter} onChange={(event) => { setNameFilter(event.target.value); setPage(1); }} maxLength={160} /><label htmlFor="filter-state">Filtrar UF</label><select id="filter-state" value={stateFilter} onChange={(event) => { setStateFilter(event.target.value); setPage(1); }}><option value="">Todas as UFs</option>{states.map((state) => <option key={state} value={state}>{state}</option>)}</select><label htmlFor="filter-city">Filtrar cidade</label><input id="filter-city" value={cityFilter} onChange={(event) => { setCityFilter(event.target.value); setPage(1); }} /><label htmlFor="filter-segment">Filtrar segmento</label><input id="filter-segment" value={segmentFilter} onChange={(event) => { setSegmentFilter(event.target.value); setPage(1); }} />
    {companies.isLoading && <p>Carregando...</p>}{companies.isError && <div role="alert" className="notice error">Falha ao carregar. <button onClick={() => void companies.refetch()}>Tentar novamente</button></div>}{companies.data?.total === 0 && <p className="muted">Nenhuma empresa encontrada.</p>}{companies.data?.items.map((item) => <article className="company-row" key={item.id}><strong>{item.name}</strong><span>{item.city}/{item.state} · {item.segment}</span><small>Fonte: {item.sourceName} · Importado em {new Date(item.importedAt).toLocaleDateString('pt-BR')}{item.expiresAt && ` · Retenção até ${new Date(item.expiresAt).toLocaleDateString('pt-BR')}`}</small>{item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">Abrir link informado da fonte</a>}{item.website && <WebsiteInspectionPanel key={item.id} accessToken={accessToken} organizationId={organizationId} website={item.website} />}<button type="button" disabled={busy || new Date(item.expiresAt).getTime() - Date.now() < 86_400_000} title="Requer ao menos um dia completo de retenção restante" onClick={() => setLeadDraft(item)}>Preparar lead</button>{canErase && <button type="button" disabled={busy} onClick={() => void suppress(item)}>Remover e suprimir</button>}</article>)}
    {companies.data && companies.data.total > 20 && <div className="pagination"><button disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button><span>Página {page}</span><button disabled={page * 20 >= companies.data.total} onClick={() => setPage(page + 1)}>Próxima</button></div>}
    {canErase && <div className="erase-box"><h3>Excluir dados de descoberta</h3><p className="muted">Apaga todas as empresas e lotes desta organização. Esta ação não pode ser desfeita.</p><label htmlFor="erase-confirmation">Digite EXCLUIR para confirmar</label><input id="erase-confirmation" value={eraseConfirmation} onChange={(event) => setEraseConfirmation(event.target.value)} /><button type="button" className="erase-button" disabled={busy || eraseConfirmation !== 'EXCLUIR'} onClick={() => void erase()}>Excluir dados</button></div>}
  </div><LeadPanel key={leadDraft?.id ?? 'manual'} accessToken={accessToken} organizationId={organizationId} draft={leadDraft} canErase={canErase} /><OsmCandidatePanel accessToken={accessToken} organizationId={organizationId} /><CsvImportPanel accessToken={accessToken} organizationId={organizationId} />{canErase && <ExportPanel accessToken={accessToken} organizationId={organizationId} />}</section>;
}
