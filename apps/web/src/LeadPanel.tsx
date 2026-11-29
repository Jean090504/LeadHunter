import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, Company, LeadInput, LeadStage, LossReason } from './api';
import { collectExport, downloadExport } from './export';
import { InteractionPanel } from './InteractionPanel';
import { AssignmentPanel } from './AssignmentPanel';

const stageLabels: Record<LeadStage, string> = { NEW: 'Novo', CONTACTED: 'Contatado', QUALIFIED: 'Qualificado', WON: 'Ganho', LOST: 'Perdido' };
const stages = Object.keys(stageLabels) as LeadStage[];
const lossReasonLabels: Record<LossReason, string> = { NO_BUDGET: 'Sem orçamento', NO_INTEREST: 'Sem interesse', NO_RESPONSE: 'Sem resposta', TIMING: 'Momento inadequado', COMPETITOR: 'Escolheu concorrente', OTHER: 'Outro motivo' };
const empty: LeadInput = { name: '', city: '', state: '', segment: '', sourceName: '', retentionDays: 90 };
function draftInput(company: Company): LeadInput {
  // O prazo sugerido não ultrapassa os dias completos restantes da fonte importada.
  const remainingDays = Math.floor((new Date(company.expiresAt).getTime() - Date.now()) / 86_400_000);
  return { name: company.name, city: company.city, state: company.state, segment: company.segment, sourceName: company.sourceName, retentionDays: Math.min(90, Math.max(1, remainingDays)) };
}

export function LeadPanel({ accessToken, organizationId, draft, canErase }: { accessToken: string; organizationId: string; draft: Company | null; canErase: boolean }): React.JSX.Element {
  const [input, setInput] = useState<LeadInput>(() => draft ? draftInput(draft) : empty);
  const [confirmed, setConfirmed] = useState(false);
  const [page, setPage] = useState(1);
  const [stageFilter, setStageFilter] = useState<LeadStage | ''>('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [eraseConfirmation, setEraseConfirmation] = useState('');
  const [historyLeadId, setHistoryLeadId] = useState<string | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [lossReasons, setLossReasons] = useState<Record<string, LossReason | ''>>({});
  const queryClient = useQueryClient();
  const leads = useQuery({ queryKey: ['leads', organizationId, stageFilter, page], queryFn: () => api.leads(accessToken, organizationId, page, stageFilter || undefined) });
  const metrics = useQuery({ queryKey: ['lead-metrics', organizationId], queryFn: () => api.leadMetrics(accessToken, organizationId) });
  const history = useQuery({ queryKey: ['lead-history', organizationId, historyLeadId, historyPage], queryFn: () => api.leadHistory(accessToken, organizationId, historyLeadId!, historyPage), enabled: historyLeadId !== null });

  async function create(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!confirmed) return;
    setBusy(true); setMessage('');
    try {
      await api.createLead(accessToken, organizationId, input);
      setInput(empty); setConfirmed(false); setPage(1);
      setMessage('Lead registrado no CRM.');
      await queryClient.invalidateQueries({ queryKey: ['leads', organizationId] });
      await queryClient.invalidateQueries({ queryKey: ['lead-metrics', organizationId] });
    } catch (error) { setMessage(error instanceof ApiError ? error.message : 'Falha ao registrar lead.'); }
    finally { setBusy(false); }
  }

  async function changeStage(leadId: string, stage: LeadStage): Promise<void> {
    const lossReason = stage === 'LOST' ? lossReasons[leadId] : undefined;
    if (stage === 'LOST' && !lossReason) { setMessage('Escolha o motivo de perda antes de marcar o lead como perdido.'); return; }
    setBusy(true); setMessage('');
    try {
      await api.setLeadStage(accessToken, organizationId, leadId, stage, lossReason || undefined);
      setLossReasons((current) => { const next = { ...current }; delete next[leadId]; return next; });
      await queryClient.invalidateQueries({ queryKey: ['leads', organizationId] });
      await queryClient.invalidateQueries({ queryKey: ['lead-metrics', organizationId] });
      await queryClient.invalidateQueries({ queryKey: ['lead-history', organizationId, leadId] });
    } catch (error) { setMessage(error instanceof ApiError ? error.message : 'Falha ao atualizar estágio.'); }
    finally { setBusy(false); }
  }

  async function remove(leadId: string): Promise<void> {
    if (!window.confirm('Excluir este lead do CRM?')) return;
    setBusy(true); setMessage('');
    try {
      await api.removeLead(accessToken, organizationId, leadId);
      setMessage('Lead excluído.');
      await queryClient.invalidateQueries({ queryKey: ['leads', organizationId] });
      await queryClient.invalidateQueries({ queryKey: ['lead-metrics', organizationId] });
    } catch (error) { setMessage(error instanceof ApiError ? error.message : 'Falha ao excluir lead.'); }
    finally { setBusy(false); }
  }

  async function exportCrm(section: 'leads' | 'history' | 'interactions' | 'assignments'): Promise<void> {
    setBusy(true); setMessage('');
    try {
      const content = await collectExport((after) => section === 'leads' ? api.exportLeads(accessToken, organizationId, after) : section === 'history' ? api.exportLeadHistory(accessToken, organizationId, after) : section === 'interactions' ? api.exportLeadInteractions(accessToken, organizationId, after) : api.exportLeadAssignments(accessToken, organizationId, after));
      downloadExport(content, `leadhunter-crm-${section}.json`);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Falha ao exportar dados de CRM.'); }
    finally { setBusy(false); }
  }

  async function eraseLeads(): Promise<void> {
    if (eraseConfirmation !== 'EXCLUIR') return;
    setBusy(true); setMessage('');
    try {
      const result = await api.eraseLeads(accessToken, organizationId);
      setEraseConfirmation(''); setPage(1);
      setMessage(`${result.deletedLeads} leads excluídos do CRM.`);
      await queryClient.invalidateQueries({ queryKey: ['leads', organizationId] });
      await queryClient.invalidateQueries({ queryKey: ['lead-metrics', organizationId] });
    } catch (error) { setMessage(error instanceof ApiError ? error.message : 'Falha ao excluir leads.'); }
    finally { setBusy(false); }
  }

  return <div className="surface lead-panel"><h2>Leads e oportunidades</h2><p className="muted">Registre dados comerciais declarados por sua organização. Estes registros são independentes das empresas importadas; exclua o lead separadamente quando necessário.</p>
    <form onSubmit={(event) => void create(event)}>
      {(['name', 'city', 'state', 'segment', 'sourceName'] as const).map((field) => <div key={field}><label htmlFor={`lead-${field}`}>{({ name: 'Empresa', city: 'Cidade', state: 'UF', segment: 'Segmento', sourceName: 'Fonte declarada' })[field]}</label><input id={`lead-${field}`} value={input[field]} onChange={(event) => setInput({ ...input, [field]: event.target.value })} required maxLength={field === 'name' ? 160 : field === 'sourceName' ? 120 : 100} /></div>)}
      <label htmlFor="lead-retention">Retenção (dias)</label><input id="lead-retention" type="number" min={1} max={365} required value={input.retentionDays} onChange={(event) => setInput({ ...input, retentionDays: Number(event.target.value) })} />
      <label className="check-label"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> Confirmo a fonte e o prazo deste registro independente.</label>
      <button type="submit" disabled={busy || !confirmed}>Registrar lead</button>
    </form>
    {message && <div role="status" className="notice">{message}</div>}
    <h3>Indicadores dos leads ativos</h3>{metrics.isLoading && <p>Carregando indicadores...</p>}{metrics.isError && <p role="alert">Falha ao carregar indicadores. <button type="button" onClick={() => void metrics.refetch()}>Tentar novamente</button></p>}{metrics.data && <div><p>Total: {metrics.data.total} · Atualizado em {new Date(metrics.data.asOf).toLocaleString('pt-BR')}</p><ul>{stages.map((stage) => <li key={stage}>{stageLabels[stage]}: {metrics.data.byStage[stage]}</li>)}</ul><h4>Motivos dos leads perdidos</h4><ul>{(Object.keys(lossReasonLabels) as LossReason[]).map((reason) => <li key={reason}>{lossReasonLabels[reason]}: {metrics.data.byLossReason[reason]}</li>)}<li>Sem motivo registrado: {metrics.data.byLossReason.UNSPECIFIED}</li></ul></div>}
    <h3>Pipeline</h3><label htmlFor="lead-stage-filter">Filtrar por estágio</label><select id="lead-stage-filter" value={stageFilter} onChange={(event) => { setStageFilter(event.target.value as LeadStage | ''); setPage(1); setHistoryLeadId(null); setHistoryPage(1); }}><option value="">Todos os estágios</option>{stages.map((stage) => <option key={stage} value={stage}>{stageLabels[stage]}</option>)}</select>{leads.isLoading && <p>Carregando...</p>}{leads.isError && <div role="alert" className="notice error">Falha ao carregar leads. <button type="button" onClick={() => void leads.refetch()}>Tentar novamente</button></div>}{leads.data?.total === 0 && <p className="muted">Nenhum lead neste estágio.</p>}
    {leads.data?.items.map((lead) => <article className="company-row" key={lead.id}><strong>{lead.name}</strong><span>{lead.city}/{lead.state} · {lead.segment}</span><small>Fonte: {lead.sourceName} · Retenção até {new Date(lead.expiresAt).toLocaleDateString('pt-BR')}</small><label htmlFor={`lead-stage-${lead.id}`}>Estágio</label><select id={`lead-stage-${lead.id}`} value={lead.stage} disabled={busy} onChange={(event) => void changeStage(lead.id, event.target.value as LeadStage)}>{stages.map((stage) => <option key={stage} value={stage}>{stageLabels[stage]}</option>)}</select><label htmlFor={`lead-loss-reason-${lead.id}`}>Motivo se perdido</label><select id={`lead-loss-reason-${lead.id}`} value={lossReasons[lead.id] ?? lead.lossReason ?? ""} disabled={busy} onChange={(event) => setLossReasons({ ...lossReasons, [lead.id]: event.target.value as LossReason | "" })}><option value="">Selecione</option>{(Object.keys(lossReasonLabels) as LossReason[]).map((reason) => <option key={reason} value={reason}>{lossReasonLabels[reason]}</option>)}</select>{lead.stage === "LOST" && <small>Motivo atual: {lead.lossReason ? lossReasonLabels[lead.lossReason] : "não registrado"}</small>}<button type="button" onClick={() => { setHistoryLeadId(historyLeadId === lead.id ? null : lead.id); setHistoryPage(1); }}>{historyLeadId === lead.id ? 'Ocultar histórico' : 'Ver histórico'}</button><button type="button" disabled={busy} onClick={() => void remove(lead.id)}>Excluir lead</button>{historyLeadId === lead.id && <div><h4>Histórico de estágios</h4>{history.isLoading && <p>Carregando...</p>}{history.isError && <p role="alert">Falha ao carregar histórico. <button type="button" onClick={() => void history.refetch()}>Tentar novamente</button></p>}{history.data?.total === 0 && <p>Nenhuma mudança de estágio.</p>}{history.data?.items.map((event) => <p key={event.id}>{new Date(event.createdAt).toLocaleString('pt-BR')}: {stageLabels[event.fromStage]} → {stageLabels[event.toStage]}{event.lossReason && ` · ${lossReasonLabels[event.lossReason]}`} · Usuário {event.actorUserId}</p>)}{history.data && history.data.total > 20 && <div className="pagination"><button disabled={historyPage === 1} onClick={() => setHistoryPage(historyPage - 1)}>Anterior</button><span>Página {historyPage}</span><button disabled={historyPage * 20 >= history.data.total} onClick={() => setHistoryPage(historyPage + 1)}>Próxima</button></div>}</div>}</article>)}
    {historyLeadId && leads.data?.items.some((lead) => lead.id === historyLeadId) && <InteractionPanel key={historyLeadId} accessToken={accessToken} organizationId={organizationId} leadId={historyLeadId} />}
    {leads.data?.items.filter((lead) => lead.id === historyLeadId).map((lead) => <AssignmentPanel key={lead.id} accessToken={accessToken} organizationId={organizationId} lead={lead} />)}
    {canErase && <button type="button" disabled={busy} onClick={() => void exportCrm('interactions')}>Baixar interações do CRM</button>}
    {canErase && <button type="button" disabled={busy} onClick={() => void exportCrm('assignments')}>Baixar atribuições do CRM</button>}
    {leads.data && leads.data.total > 20 && <div className="pagination"><button disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button><span>Página {page}</span><button disabled={page * 20 >= leads.data.total} onClick={() => setPage(page + 1)}>Próxima</button></div>}
    {canErase && <div className="erase-box"><h3>Dados de CRM da organização</h3><p className="muted">Baixe leads ativos e histórico de estágios em arquivos JSON separados ou apague todos os leads, inclusive os vencidos que ainda não foram expurgados. Cada arquivo tem limite de 10 MB ou 10 mil registros.</p><button type="button" disabled={busy} onClick={() => void exportCrm('leads')}>Baixar leads</button><button type="button" disabled={busy} onClick={() => void exportCrm('history')}>Baixar histórico</button><label htmlFor="erase-leads-confirmation">Digite EXCLUIR para apagar todos os leads</label><input id="erase-leads-confirmation" value={eraseConfirmation} onChange={(event) => setEraseConfirmation(event.target.value)} /><button type="button" className="erase-button" disabled={busy || eraseConfirmation !== 'EXCLUIR'} onClick={() => void eraseLeads()}>Excluir todos os leads</button></div>}
  </div>;
}
