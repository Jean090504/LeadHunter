import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ActiveSession, api, ApiError } from './api';

export function SessionsPanel({ accessToken, onSignOut }: { accessToken: string; onSignOut: () => Promise<void> }): React.JSX.Element {
  const [page, setPage] = useState(1);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [revokingAll, setRevokingAll] = useState(false);
  const [message, setMessage] = useState('');
  const queryClient = useQueryClient();
  const sessions = useQuery({ queryKey: ['sessions', page], queryFn: () => api.sessions(accessToken, page) });

  async function revoke(session: ActiveSession): Promise<void> {
    if (!window.confirm(session.current ? 'Encerrar esta sessão e sair da aplicação?' : 'Encerrar esta sessão?')) return;
    setPendingId(session.id); setMessage('');
    try {
      const result = await api.revokeSession(accessToken, session.id);
      if (session.current && result.revoked) { await onSignOut(); return; }
      setMessage(result.revoked ? 'Sessão encerrada.' : 'A sessão já estava encerrada.');
      await queryClient.invalidateQueries({ queryKey: ['sessions'] });
      await queryClient.invalidateQueries({ queryKey: ['security-activity'] });
    } catch (error) { setMessage(error instanceof ApiError ? error.message : 'Falha ao encerrar a sessão.'); }
    finally { setPendingId(null); }
  }

  async function revokeAll(): Promise<void> {
    if (!window.confirm('Encerrar todas as sessões, inclusive esta, e sair da aplicação?')) return;
    setRevokingAll(true); setMessage('');
    try {
      await api.revokeAllSessions(accessToken);
      await onSignOut();
    } catch (error) { setMessage(error instanceof ApiError ? error.message : 'Falha ao encerrar as sessões.'); }
    finally { setRevokingAll(false); }
  }

  return <section className="surface sessions-panel" aria-labelledby="sessions-title">
    <h2 id="sessions-title">Sessões ativas</h2><p className="muted">Veja quando cada sessão começou e encerre as que não reconhece. Não coletamos nome do dispositivo nesta etapa.</p>
    {sessions.isLoading && <p>Carregando...</p>}
    {sessions.isError && <div role="alert" className="notice error">Falha ao carregar sessões. <button onClick={() => void sessions.refetch()}>Tentar novamente</button></div>}
    {message && <div role="status" className="notice">{message}</div>}
    {sessions.data?.items.map((session) => <div className="session-row" key={session.id}>
      <div><strong>{session.current ? 'Sessão atual' : 'Outra sessão'}</strong><small>Iniciada em {new Date(session.createdAt).toLocaleString('pt-BR')} · expira em {new Date(session.expiresAt).toLocaleDateString('pt-BR')}</small></div>
      <button type="button" disabled={pendingId !== null || revokingAll} onClick={() => void revoke(session)}>{pendingId === session.id ? 'Encerrando...' : 'Encerrar'}</button>
    </div>)}
    {sessions.data?.total === 0 && <p className="muted">Nenhuma sessão ativa encontrada.</p>}
    {sessions.data && sessions.data.total > 0 && <button type="button" disabled={pendingId !== null || revokingAll} onClick={() => void revokeAll()}>{revokingAll ? 'Encerrando...' : 'Encerrar todas as sessões'}</button>}
    {sessions.data && sessions.data.total > 20 && <div className="pagination"><button disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button><span>Página {page}</span><button disabled={page * 20 >= sessions.data.total} onClick={() => setPage(page + 1)}>Próxima</button></div>}
  </section>;
}
