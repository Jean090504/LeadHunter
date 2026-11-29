import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, Company, LeadInput, LeadStage } from './api';

const stageLabels: Record<LeadStage, string> = { NEW: 'Novo', CONTACTED: 'Contatado', QUALIFIED: 'Qualificado', WON: 'Ganho', LOST: 'Perdido' };
const stages = Object.keys(stageLabels) as LeadStage[];
const empty: LeadInput = { name: '', city: '', state: '', segment: '', sourceName: '', retentionDays: 90 };
function draftInput(company: Company): LeadInput {
  // O prazo sugerido não ultrapassa os dias completos restantes da fonte importada.
  const remainingDays = Math.floor((new Date(company.expiresAt).getTime() - Date.now()) / 86_400_000);
  return { name: company.name, city: company.city, state: company.state, segment: company.segment, sourceName: company.sourceName, retentionDays: Math.min(90, Math.max(1, remainingDays)) };
}

export function LeadPanel({ accessToken, organizationId, draft }: { accessToken: string; organizationId: string; draft: Company | null }): React.JSX.Element {
  const [input, setInput] = useState<LeadInput>(() => draft ? draftInput(draft) : empty);
  const [confirmed, setConfirmed] = useState(false);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const queryClient = useQueryClient();
  const leads = useQuery({ queryKey: ['leads', organizationId, page], queryFn: () => api.leads(accessToken, organizationId, page) });

  async function create(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!confirmed) return;
    setBusy(true); setMessage('');
    try {
      await api.createLead(accessToken, organizationId, input);
      setInput(empty); setConfirmed(false); setPage(1);
      setMessage('Lead registrado no CRM.');
      await queryClient.invalidateQueries({ queryKey: ['leads', organizationId] });
    } catch (error) { setMessage(error instanceof ApiError ? error.message : 'Falha ao registrar lead.'); }
    finally { setBusy(false); }
  }

  async function changeStage(leadId: string, stage: LeadStage): Promise<void> {
    setBusy(true); setMessage('');
    try {
      await api.setLeadStage(accessToken, organizationId, leadId, stage);
      await queryClient.invalidateQueries({ queryKey: ['leads', organizationId] });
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
    } catch (error) { setMessage(error instanceof ApiError ? error.message : 'Falha ao excluir lead.'); }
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
    <h3>Pipeline</h3>{leads.isLoading && <p>Carregando...</p>}{leads.isError && <div role="alert" className="notice error">Falha ao carregar leads. <button type="button" onClick={() => void leads.refetch()}>Tentar novamente</button></div>}{leads.data?.total === 0 && <p className="muted">Nenhum lead registrado.</p>}
    {leads.data?.items.map((lead) => <article className="company-row" key={lead.id}><strong>{lead.name}</strong><span>{lead.city}/{lead.state} · {lead.segment}</span><small>Fonte: {lead.sourceName} · Retenção até {new Date(lead.expiresAt).toLocaleDateString('pt-BR')}</small><label htmlFor={`lead-stage-${lead.id}`}>Estágio</label><select id={`lead-stage-${lead.id}`} value={lead.stage} disabled={busy} onChange={(event) => void changeStage(lead.id, event.target.value as LeadStage)}>{stages.map((stage) => <option key={stage} value={stage}>{stageLabels[stage]}</option>)}</select><button type="button" disabled={busy} onClick={() => void remove(lead.id)}>Excluir lead</button></article>)}
    {leads.data && leads.data.total > 20 && <div className="pagination"><button disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button><span>Página {page}</span><button disabled={page * 20 >= leads.data.total} onClick={() => setPage(page + 1)}>Próxima</button></div>}
  </div>;
}
