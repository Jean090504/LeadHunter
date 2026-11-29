import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, Organization } from './api';

export function OrganizationInvitationPanel({ accessToken, organization }: { accessToken: string; organization?: Organization }): React.JSX.Element {
  const [token, setToken] = useState('');
  const [issued, setIssued] = useState<{ token: string; expiresAt: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();
  const invitations = useQuery({ queryKey: ['organization-invitations', organization?.id, accessToken, page], queryFn: () => api.organizationInvitations(accessToken, organization?.id ?? '', page), enabled: organization?.role === 'OWNER' });

  async function create(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!organization || organization.role !== 'OWNER') return;
    setBusy(true); setMessage(''); setIssued(null);
    try { setIssued(await api.createOrganizationInvitation(accessToken, organization.id)); setPage(1); await queryClient.invalidateQueries({ queryKey: ['organization-invitations', organization.id] }); }
    catch (error) { setMessage(error instanceof ApiError ? error.message : 'Não foi possível criar o convite.'); }
    finally { setBusy(false); }
  }

  async function revoke(invitationId: string): Promise<void> {
    if (!organization || organization.role !== 'OWNER') return;
    setBusy(true); setMessage('');
    try {
      const result = await api.revokeOrganizationInvitation(accessToken, organization.id, invitationId);
      setIssued(null);
      await queryClient.invalidateQueries({ queryKey: ['organization-invitations', organization.id] });
      setMessage(result.revoked ? 'Convite revogado.' : 'O convite já não estava pendente.');
    } catch (error) { setMessage(error instanceof ApiError ? error.message : 'Não foi possível revogar o convite.'); }
    finally { setBusy(false); }
  }

  async function accept(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true); setMessage('');
    try {
      await api.acceptOrganizationInvitation(accessToken, token.trim());
      setToken('');
      await queryClient.invalidateQueries({ queryKey: ['organizations'] });
      setMessage('Convite aceito. A organização já aparece na lista.');
    } catch (error) { setMessage(error instanceof ApiError ? error.message : 'Não foi possível aceitar o convite.'); }
    finally { setBusy(false); }
  }

  return <section className="content-grid" aria-label="Convites da organização">
    {organization?.role === 'OWNER' && <div className="surface"><h2>Convidar colega</h2><p className="muted">Gere um código de uso único, válido por 24 horas. Envie apenas à pessoa desejada; qualquer conta que receber o código poderá entrar.</p>
      <form onSubmit={(event) => void create(event)}><button className="primary-button" type="submit" disabled={busy}>Gerar convite</button></form>
      {issued && <><label htmlFor="invitation-code">Código do convite</label><input id="invitation-code" value={issued.token} readOnly onFocus={(event) => event.currentTarget.select()} /><p className="muted">Copie agora. O código não poderá ser consultado novamente.</p></>}
      <h3>Convites pendentes</h3>{invitations.isError && <p role="alert">Não foi possível carregar os convites. <button type="button" onClick={() => void invitations.refetch()}>Tentar novamente</button></p>}
      {invitations.data?.items.map((invitation) => <div className="organization-row" key={invitation.id}><span>Válido até {new Date(invitation.expiresAt).toLocaleString('pt-BR')}</span><button type="button" disabled={busy} onClick={() => void revoke(invitation.id)}>Revogar</button></div>)}
      {invitations.data?.total === 0 && <p className="muted">Nenhum convite pendente.</p>}
      {(page > 1 || (invitations.data?.total ?? 0) > 20) && <div><button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button><span> Página {page} </span><button type="button" disabled={page * 20 >= (invitations.data?.total ?? 0)} onClick={() => setPage(page + 1)}>Próxima</button></div>}
    </div>}
    <div className="surface"><h2>Entrar em uma organização</h2><form onSubmit={(event) => void accept(event)}><label htmlFor="accept-invitation">Código recebido</label><input id="accept-invitation" value={token} onChange={(event) => setToken(event.target.value)} autoComplete="off" maxLength={43} /><button className="primary-button" type="submit" disabled={busy || token.trim().length !== 43}>Aceitar convite</button></form>{message && <p role="status">{message}</p>}</div>
  </section>;
}
