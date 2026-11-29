import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, Lead } from './api';

export function AssignmentPanel({ accessToken, organizationId, lead }: { accessToken: string; organizationId: string; lead: Lead }): React.JSX.Element {
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const queryClient = useQueryClient();
  const events = useQuery({ queryKey: ['lead-assignments', organizationId, lead.id, page], queryFn: () => api.leadAssignments(accessToken, organizationId, lead.id, page) });

  async function update(assignToMe: boolean): Promise<void> {
    setBusy(true); setMessage('');
    try {
      await api.setLeadAssignment(accessToken, organizationId, lead.id, assignToMe);
      await queryClient.invalidateQueries({ queryKey: ['leads', organizationId] });
      await queryClient.invalidateQueries({ queryKey: ['lead-assignments', organizationId, lead.id] });
      setMessage(assignToMe ? 'Lead atribuído a você.' : 'Atribuição liberada.');
    } catch (error) { setMessage(error instanceof ApiError ? error.message : 'Falha ao atualizar responsável.'); }
    finally { setBusy(false); }
  }

  return <div><h4>Responsável</h4><p>{lead.assignedToUserId ? `Usuário ${lead.assignedToUserId}` : 'Sem responsável'}</p>
    <p className="muted">Qualquer membro pode assumir um lead livre. Somente o responsável ou o proprietário pode liberá-lo.</p>
    <button type="button" disabled={busy} onClick={() => void update(lead.assignedToUserId === null)}>{lead.assignedToUserId ? 'Liberar responsável' : 'Assumir lead'}</button>
    {message && <p role="status">{message}</p>}
    <h5>Histórico de atribuições</h5>{events.isLoading && <p>Carregando...</p>}{events.isError && <p role="alert">Falha ao carregar atribuições. <button type="button" onClick={() => void events.refetch()}>Tentar novamente</button></p>}{events.data?.total === 0 && <p>Nenhuma atribuição registrada.</p>}
    {events.data?.items.map((event) => <p key={event.id}>{new Date(event.createdAt).toLocaleString('pt-BR')}: {event.fromUserId ?? 'Sem responsável'} → {event.toUserId ?? 'Sem responsável'} · Usuário {event.actorUserId}</p>)}
    {events.data && events.data.total > 20 && <div className="pagination"><button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button><span>Página {page}</span><button type="button" disabled={page * 20 >= events.data.total} onClick={() => setPage(page + 1)}>Próxima</button></div>}
  </div>;
}
