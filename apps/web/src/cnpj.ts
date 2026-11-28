const cnpjPattern = /^[A-Z0-9]{12}[0-9]{2}$/;

/** Normaliza a pontuação de exibição sem descartar letras do CNPJ alfanumérico. */
export function normalizeCnpj(value: string): string {
  return value.replace(/[.\-/\s]/g, '').toUpperCase();
}

export function isCnpjFormat(value: string): boolean {
  return cnpjPattern.test(value);
}
