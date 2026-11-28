import { useState } from 'react';
import { api, ApiError } from './api';

export function PasswordPanel({ accessToken, onSignOut }: { accessToken: string; onSignOut: () => Promise<void> }): React.JSX.Element {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (newPassword !== confirmation) { setError('A confirmação da nova senha não corresponde.'); return; }
    setBusy(true); setError('');
    try {
      await api.changePassword(accessToken, currentPassword, newPassword);
      setCurrentPassword(''); setNewPassword(''); setConfirmation('');
      await onSignOut();
    } catch (cause) { setError(cause instanceof ApiError ? cause.message : 'Não foi possível alterar a senha.'); }
    finally { setBusy(false); }
  }

  return <section className="surface password-panel"><h2>Alterar senha</h2>
    <p className="muted">Após a troca, todas as sessões serão encerradas. Entre novamente com a nova senha.</p>
    <form onSubmit={(event) => void submit(event)}>
      <label htmlFor="current-password">Senha atual</label><input id="current-password" type="password" autoComplete="current-password" minLength={12} maxLength={128} required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
      <label htmlFor="new-password">Nova senha</label><input id="new-password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
      <label htmlFor="confirm-password">Confirme a nova senha</label><input id="confirm-password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
      {error && <div role="alert" className="notice error">{error}</div>}
      <button type="submit" className="primary-button" disabled={busy}>{busy ? 'Alterando...' : 'Alterar senha'}</button>
    </form>
  </section>;
}
