import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Building2, LogOut, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { api, ApiError, session, Tokens } from './api';
import { DiscoveryPanel } from './DiscoveryPanel';
import { SessionsPanel } from './SessionsPanel';
import { SecurityActivityPanel } from './SecurityActivityPanel';
import { ExportPanel } from './ExportPanel';
import { PasswordPanel } from './PasswordPanel';
import { OrganizationInvitationPanel } from './OrganizationInvitationPanel';

const credentialsSchema = z.object({ email: z.email('Informe um e-mail válido.'), password: z.string().min(12, 'A senha deve ter pelo menos 12 caracteres.') });
type Credentials = z.infer<typeof credentialsSchema>;
const organizationSchema = z.object({ name: z.string().trim().min(2, 'Informe o nome da organização.').max(120) });

export function App(): React.JSX.Element {
  // Tokens permanecem apenas em memória até a implementação de sessão com cookie HttpOnly.
  const [tokens, setTokens] = useState<Tokens | null>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => session.subscribe((next) => {
    if (!next) queryClient.clear();
    setTokens(next);
  }), [queryClient]);

  async function signOut(): Promise<void> {
    await session.signOut();
    navigate('/entrar');
  }

  return <Routes>
    <Route path="/entrar" element={tokens ? <Navigate to="/" replace /> : <AuthPage mode="login" onLogin={session.set.bind(session)} />} />
    <Route path="/criar-conta" element={tokens ? <Navigate to="/" replace /> : <AuthPage mode="register" onLogin={session.set.bind(session)} />} />
    <Route path="/" element={tokens ? <Dashboard accessToken={tokens.accessToken} onSignOut={signOut} /> : <Navigate to="/entrar" replace />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

function AuthPage({ mode, onLogin }: { mode: 'login' | 'register'; onLogin: (tokens: Tokens) => void }): React.JSX.Element {
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors } } = useForm<Credentials>({ resolver: zodResolver(credentialsSchema) });

  async function submit(values: Credentials): Promise<void> {
    setBusy(true);
    setServerError('');
    try {
      if (mode === 'register') await api.register(values.email, values.password);
      onLogin(await api.login(values.email, values.password));
      navigate('/');
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : 'Não foi possível concluir a solicitação.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-shell">
    <section className="auth-story">
      <div className="brand"><span className="brand-mark"><Search size={22} /></span> LeadHunter <strong>AI</strong></div>
      <div className="story-copy"><span className="eyebrow">INTELIGÊNCIA COMERCIAL</span><h1>Encontre a próxima oportunidade com evidências.</h1><p>Organize sua prospecção com contexto, clareza e respeito aos dados.</p></div>
      <div className="story-note"><ShieldCheck size={18} /> Pesquisa responsável. Decisões explicáveis.</div>
    </section>
    <section className="auth-panel"><div className="auth-card"><span className="eyebrow">BEM-VINDO AO LEADHUNTER</span><h2>{mode === 'login' ? 'Acesse sua conta' : 'Crie sua conta'}</h2><p className="muted">{mode === 'login' ? 'Entre para acompanhar suas oportunidades.' : 'Comece a estruturar sua prospecção.'}</p>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <label htmlFor="email">E-mail</label><input id="email" type="email" autoComplete="email" placeholder="voce@empresa.com" {...register('email')} />{errors.email && <span className="field-error">{errors.email.message}</span>}
        <label htmlFor="password">Senha</label><input id="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="Mínimo de 12 caracteres" {...register('password')} />{errors.password && <span className="field-error">{errors.password.message}</span>}
        {serverError && <div role="alert" className="notice error">{serverError}</div>}
        <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar conta'} <ArrowRight size={17} /></button>
      </form>
      <p className="switch-link">{mode === 'login' ? 'Ainda não tem conta?' : 'Já possui uma conta?'} <Link to={mode === 'login' ? '/criar-conta' : '/entrar'}>{mode === 'login' ? 'Criar conta' : 'Entrar'}</Link></p>
    </div></section>
  </main>;
}

function Dashboard({ accessToken, onSignOut }: { accessToken: string; onSignOut: () => Promise<void> }): React.JSX.Element {
  const [serverError, setServerError] = useState('');
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const queryClient = useQueryClient();
  const organizations = useQuery({ queryKey: ['organizations', accessToken], queryFn: () => api.organizations(accessToken) });

  async function createOrganization(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const parsed = organizationSchema.safeParse({ name });
    if (!parsed.success) { setServerError(parsed.error.issues[0]?.message ?? 'Nome inválido.'); return; }
    setSaving(true); setServerError('');
    try {
      await api.createOrganization(accessToken, parsed.data.name);
      setName('');
      await queryClient.invalidateQueries({ queryKey: ['organizations'] });
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : 'Não foi possível criar a organização.');
    } finally { setSaving(false); }
  }

  return <div className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark"><Search size={21} /></span> LeadHunter <strong>AI</strong></div><div className="sidebar-label">ESPAÇO DE TRABALHO</div><nav aria-label="Navegação principal"><a className="nav-item active" href="/"><Building2 size={18} /> Organizações e descoberta</a></nav><button className="signout" onClick={() => void onSignOut()}><LogOut size={17} /> Sair</button></aside>
    <main className="dashboard"><header><div><span className="eyebrow">SEU ESPAÇO</span><h1>Organizações</h1><p className="muted">Gerencie os espaços que poderão acompanhar suas oportunidades.</p></div><div className="header-icon"><Building2 size={24} /></div></header>
      <section className="content-grid"><div className="surface"><h2>Suas organizações</h2>{organizations.isLoading && <p className="muted">Carregando...</p>}{organizations.isError && <div role="alert" className="notice error">Não foi possível carregar as organizações. <button onClick={() => void organizations.refetch()}>Tentar novamente</button></div>}{organizations.data?.length === 0 && <div className="empty-state"><Building2 size={32} /><h3>Nenhuma organização ainda</h3><p>Crie uma organização para começar.</p></div>}{organizations.data?.map((organization) => <div className="organization-row" key={organization.id}><span className="organization-avatar">{organization.name.charAt(0).toUpperCase()}</span><div><strong>{organization.name}</strong><small>{organization.role === 'OWNER' ? 'Proprietário' : 'Membro'}</small></div></div>)}</div>
      <div className="surface"><h2>Nova organização</h2><p className="muted">Separe o trabalho comercial de cada equipe.</p><form onSubmit={(event) => void createOrganization(event)}><label htmlFor="organization-name">Nome da organização</label><input id="organization-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex.: Agência Aurora" maxLength={120} />{serverError && <div role="alert" className="notice error">{serverError}</div>}<button className="primary-button" type="submit" disabled={saving}>{saving ? 'Criando...' : 'Criar organização'} <ArrowRight size={17} /></button></form></div></section>
      <div className="roadmap-note"><Sparkles size={20} /><div><strong>Importação de empresas</strong><span>Selecione uma organização para registrar empresas de uma fonte autorizada.</span></div></div>
      <label htmlFor="selected-organization">Organização para descoberta</label><select id="selected-organization" value={selectedId} onChange={(event) => setSelectedId(event.target.value)}><option value="">Selecione...</option>{organizations.data?.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}</select>
      <OrganizationInvitationPanel key={selectedId} accessToken={accessToken} organization={organizations.data?.find((organization) => organization.id === selectedId)} />
      {selectedId && <DiscoveryPanel key={selectedId} accessToken={accessToken} organizationId={selectedId} canErase={organizations.data?.find((organization) => organization.id === selectedId)?.role === 'OWNER'} />}
      <SessionsPanel accessToken={accessToken} onSignOut={onSignOut} />
      <SecurityActivityPanel accessToken={accessToken} />
      <ExportPanel accessToken={accessToken} />
      <PasswordPanel accessToken={accessToken} onSignOut={onSignOut} />
    </main>
  </div>;
}
