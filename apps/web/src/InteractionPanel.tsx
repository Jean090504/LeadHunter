import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, InteractionKind } from './api';

const labels: Record<InteractionKind, string> = { CALL: 'Ligação', EMAIL: 'E-mail', MEETING: 'Reunião', OTHER: 'Outro' };

export function InteractionPanel({ accessToken, organizationId, leadId }: { accessToken: string; organizationId: string; leadId: string }): React.JSX.Element {
  const [kind, setKind] = useState<InteractionKind>('CALL');
  const [summary, setSummary] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const queryClient = useQueryClient();
  const key = ['lead-interactions', organizationId, leadId];
  const interactions = useQuery({ queryKey: [...key, page], queryFn: () => api.leadInteractions(accessToken, organizationId, leadId, page) });

  async function create(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true); setMessage('');
    try {
      await api.createLeadInteraction(accessToken, organizationId, leadId, kind, summary, new Date().toISOString());
      setSummary(''); setPage(1);
      await queryClient.invalidateQueries({ queryKey: key });
      setMessage('Interação registrada.');
    } catch (error) { setMessage(error instanceof ApiError ? error.message : 'Falha ao registrar interação.'); }
    finally { setBusy(false); }
  }

  async function remove(interactionId: string): Promise<void> {
    if (!window.confirm('Excluir esta interação?')) return;
    setBusy(true); setMessage('');
    try {
      await api.removeLeadInteraction(accessToken, organizationId, leadId, interactionId);
      await queryClient.invalidateQueries({ queryKey: key });
      setMessage('Interação excluída.');
    } catch (error) { setMessage(error instanceof ApiError ? error.message : 'Falha ao excluir interação.'); }
    finally { setBusy(false); }
  }

  return <div><h4>Interações comerciais</h4><p className="muted">Registre somente um resumo necessário ao atendimento; evite dados pessoais e informações sensíveis. A data registrada é a do envio.</p>
    <form onSubmit={(event) => void create(event)}><label htmlFor={`interaction-kind-${leadId}`}>Tipo</label><select id={`interaction-kind-${leadId}`} value={kind} onChange={(event) => setKind(event.target.value as InteractionKind)}>{(Object.keys(labels) as InteractionKind[]).map((value) => <option key={value} value={value}>{labels[value]}</option>)}</select><label htmlFor={`interaction-summary-${leadId}`}>Resumo</label><textarea id={`interaction-summary-${leadId}`} value={summary} onChange={(event) => setSummary(event.target.value)} maxLength={500} required /><button type="submit" disabled={busy || !summary.trim()}>Registrar interação</button></form>
    {message && <p role="status">{message}</p>}
    {interactions.isLoading && <p>Carregando...</p>}{interactions.isError && <p role="alert">Falha ao carregar interações. <button type="button" onClick={() => void interactions.refetch()}>Tentar novamente</button></p>}
    {interactions.data?.total === 0 && <p>Nenhuma interação registrada.</p>}
    {interactions.data?.items.map((item) => <p key={item.id}>{new Date(item.occurredAt).toLocaleString('pt-BR')} · {labels[item.kind]} · {item.summary} · Usuário {item.actorUserId} <button type="button" disabled={busy} onClick={() => void remove(item.id)}>Excluir</button></p>)}
    {interactions.data && interactions.data.total > 20 && <div className="pagination"><button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button><span>Página {page}</span><button type="button" disabled={page * 20 >= interactions.data.total} onClick={() => setPage(page + 1)}>Próxima</button></div>}
  </div>;
}
