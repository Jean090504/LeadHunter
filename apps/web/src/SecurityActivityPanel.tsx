import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, SecurityActivity } from './api';

const labels: Record<SecurityActivity['kind'], string> = {
  LOGIN: 'Acesso à conta',
  REFRESH: 'Sessão renovada',
  LOGOUT: 'Saída da conta',
  SESSION_REVOKED: 'Sessão encerrada',
  ALL_SESSIONS_REVOKED: 'Todas as sessões encerradas',
  REFRESH_REUSE_DETECTED: 'Reuso de token detectado',
  PASSWORD_CHANGED: 'Senha alterada',
};

export function SecurityActivityPanel({ accessToken }: { accessToken: string }): React.JSX.Element {
  const [page, setPage] = useState(1);
  const activity = useQuery({ queryKey: ['security-activity', page], queryFn: () => api.securityActivity(accessToken, page) });

  return <section className="surface security-activity-panel" aria-labelledby="security-activity-title">
    <h2 id="security-activity-title">Atividade de segurança</h2>
    <p className="muted">Ações recentes da sua conta. Guardamos apenas o tipo, horário e identificador da sessão por até 90 dias.</p>
    {activity.isLoading && <p>Carregando...</p>}
    {activity.isError && <div role="alert" className="notice error">Falha ao carregar a atividade. <button onClick={() => void activity.refetch()}>Tentar novamente</button></div>}
    {activity.data?.items.map((item) => <div className="activity-row" key={item.id}>
      <strong>{labels[item.kind]}</strong>
      <small>{new Date(item.createdAt).toLocaleString('pt-BR')} · sessão {item.sessionId.slice(0, 8)}</small>
    </div>)}
    {activity.data?.total === 0 && <p className="muted">Nenhuma atividade registrada.</p>}
    {activity.data && activity.data.total > 20 && <div className="pagination"><button disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button><span>Página {page}</span><button disabled={page * 20 >= activity.data.total} onClick={() => setPage(page + 1)}>Próxima</button></div>}
  </section>;
}
