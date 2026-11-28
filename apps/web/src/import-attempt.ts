export class ImportAttempt {
  private pending: { fingerprint: string; key: string } | null = null;

  keyFor(fingerprint: string): string {
    // Uma falha de rede pode ocorrer depois do commit no servidor; repetir o mesmo lote preserva a chave.
    if (this.pending?.fingerprint === fingerprint) return this.pending.key;
    const key = crypto.randomUUID();
    this.pending = { fingerprint, key };
    return key;
  }

  clear(): void {
    this.pending = null;
  }
}
