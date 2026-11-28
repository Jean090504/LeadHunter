import { describe, expect, it } from 'vitest';
import { parseCompanyCsv } from './company-csv';

const header = 'name,city,state,segment,cnpj,externalId,website';

describe('importação CSV de empresas', () => {
  it('aceita UTF-8, cabeçalho reordenado, campos citados e separador brasileiro', () => {
    const companies = parseCompanyCsv('\uFEFFexternalId;name;city;state;segment;website;cnpj\r\n"id;1";"Loja, Exemplo";Recife;pe;Varejo;https://exemplo.com/p,a;\r\n');
    expect(companies).toEqual([{ name: 'Loja, Exemplo', city: 'Recife', state: 'PE', segment: 'Varejo', externalId: 'id;1', website: 'https://exemplo.com/p,a' }]);
  });

  it('rejeita identificadores repetidos no mesmo lote antes do envio', () => {
    expect(() => parseCompanyCsv(`${header}\nLoja A,Recife,PE,Varejo,12.345.678/0001-90,id-1,\nLoja B,Recife,PE,Varejo,12345678000190,id-2,`)).toThrow('Identificador repetido na linha 3');
  });

  it('preserva letras e normaliza CNPJ alfanumérico antes de detectar duplicatas', () => {
    const value = `${header}\nLoja A,Recife,PE,Varejo,12.abc.345/01de-35,,`;
    expect(parseCompanyCsv(value)[0]?.cnpj).toBe('12ABC34501DE35');
    expect(() => parseCompanyCsv(`${value}\nLoja B,Recife,PE,Varejo,12ABC34501DE35,,`)).toThrow('Identificador repetido na linha 3');
    expect(() => parseCompanyCsv(`${header}\nLoja C,Recife,PE,Varejo,12ABC34501DE3X,,`)).toThrow('CNPJ inválido');
  });

  it('rejeita conteúdo incompleto, URL insegura e mais de 100 empresas', () => {
    expect(() => parseCompanyCsv(`${header}\nLoja A,Recife,PE,Varejo,,,`)).toThrow('CNPJ ou externalId');
    expect(() => parseCompanyCsv(`${header}\nLoja A,Recife,PE,Varejo,,id-1,javascript:alert(1)`)).toThrow('Website inválido');
    const rows = Array.from({ length: 101 }, (_, index) => `Loja ${index},Recife,PE,Varejo,,id-${index},`);
    expect(() => parseCompanyCsv(`${header}\n${rows.join('\n')}`)).toThrow('100 empresas');
  });

  it('rejeita CSV malformado sem aceitar lote parcial', () => {
    expect(() => parseCompanyCsv(`${header}\n"Loja A,Recife,PE,Varejo,,id-1,`)).toThrow('aspas sem fechamento');
    expect(() => parseCompanyCsv(`${header}\nLoja A,Recife,PE,Varejo,,id-1\n`)).toThrow('número incorreto de colunas');
  });
});
