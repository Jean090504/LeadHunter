import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, ApiError, Organization } from './api';

export function OrganizationInvitationPanel({ accessToken, organization }: { accessToken: string; organization?: Organization }): React.JSX.Element {
  const [token, setToken] = useState('');
  const [issued, setIssued] = useState<{ token: string; expiresAt: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const queryClient = useQueryClient();

  async function create(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!organization || organization.role !== 'OWNER') return;
    setBusy(true); setMessage(''); setIssued(null);
    try { setIssued(await api.createOrganizationInvitation(accessToken, organization.id)); }
    catch (error) { setMessage(error instanceof ApiError ? error.message : 'Não foi possível criar o convite.'); }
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
    </div>}
    <div className="surface"><h2>Entrar em uma organização</h2><form onSubmit={(event) => void accept(event)}><label htmlFor="accept-invitation">Código recebido</label><input id="accept-invitation" value={token} onChange={(event) => setToken(event.target.value)} autoComplete="off" maxLength={43} /><button className="primary-button" type="submit" disabled={busy || token.trim().length !== 43}>Aceitar convite</button></form>{message && <p role="status">{message}</p>}</div>
  </section>;
}
