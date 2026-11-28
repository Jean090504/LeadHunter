import type { Tokens } from './api';

/** Mantém a rotação serializada: reutilizar um refresh token revoga toda a família no servidor. */
export class BrowserSession {
  private tokens: Tokens | null = null;
  private pending: Promise<Tokens> | null = null;
  private listeners = new Set<(tokens: Tokens | null) => void>();

  constructor(private readonly rotate: (refreshToken: string) => Promise<Tokens>, private readonly revoke: (refreshToken: string) => Promise<unknown>) {}

  subscribe(listener: (tokens: Tokens | null) => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  get current(): Tokens | null { return this.tokens; }

  set(tokens: Tokens | null): void {
    this.tokens = tokens;
    for (const listener of this.listeners) listener(tokens);
  }

  private expiresSoon(token: string): boolean {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: unknown };
      return typeof payload.exp !== 'number' || payload.exp * 1000 <= Date.now() + 30_000;
    } catch { return true; }
  }

  async accessToken(): Promise<string> {
    if (!this.tokens) throw new Error('Sessão encerrada');
    if (!this.expiresSoon(this.tokens.accessToken)) return this.tokens.accessToken;
    return (await this.refresh()).accessToken;
  }

  async afterUnauthorized(sentToken: string): Promise<string | null> {
    if (!this.tokens) return null;
    if (this.tokens.accessToken !== sentToken) return this.tokens.accessToken;
    return this.expiresSoon(sentToken) ? (await this.refresh()).accessToken : null;
  }

  private refresh(): Promise<Tokens> {
    if (this.pending) return this.pending;
    const previous = this.tokens;
    if (!previous) return Promise.reject(new Error('Sessão encerrada'));
    const attempt = this.rotate(previous.refreshToken).then((next) => {
      if (this.tokens === previous) this.set(next);
      return next;
    }).catch((error: unknown) => {
      if (this.tokens === previous) this.set(null);
      throw error;
    }).finally(() => { if (this.pending === attempt) this.pending = null; });
    this.pending = attempt;
    return attempt;
  }

  async signOut(): Promise<void> {
    if (this.pending) await this.pending.catch(() => undefined);
    const current = this.tokens;
    this.set(null);
    if (current) await this.revoke(current.refreshToken).catch(() => undefined);
  }
}
