import { describe, expect, it } from 'vitest';
import { ImportAttempt } from './import-attempt';

describe('chave de tentativa de importação', () => {
  it('reutiliza a chave em nova tentativa do mesmo lote e cria outra quando o lote muda ou termina', () => {
    const attempt = new ImportAttempt();
    const firstKey = attempt.keyFor('organização A: empresa A');
    expect(attempt.keyFor('organização A: empresa A')).toBe(firstKey);
    const changedKey = attempt.keyFor('organização A: empresa B');
    expect(changedKey).not.toBe(firstKey);
    attempt.clear();
    expect(attempt.keyFor('organização A: empresa B')).not.toBe(changedKey);
  });
});
