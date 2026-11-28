# ADR 0018 — Aceitação de CNPJ alfanumérico

Status: aceito em 2026-11-28.

## Contexto

A Receita Federal [iniciou a emissão de CNPJ alfanumérico em julho de 2026](https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2026/julho/receita-federal-gera-o-primeiro-cnpj-em-formato-alfanumerico). A importação aceitava somente 14 dígitos e o formulário manual removia as letras. Assim, uma empresa com identificador novo não podia ser registrada corretamente.

## Decisão

A API aceita 12 caracteres alfanuméricos seguidos de dois dígitos numéricos, sem pontuação, e normaliza letras para maiúsculas antes de deduplicar, suprimir e persistir. A interface manual e o CSV aceitam pontuação usual e aplicam a mesma normalização antes do envio. Os CNPJs numéricos existentes permanecem idênticos. O contrato mantém `externalId` como alternativa.

## Limites e custo

A validação confere apenas o formato. Não calcula o dígito verificador nem consulta situação cadastral; aceitar um identificador não prova que a empresa existe. A regra segue a [documentação técnica da Receita Federal](https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/publicacoes/documentos-tecnicos/cnpj), que preserva dois dígitos verificadores numéricos. A mudança não adiciona dependência, infraestrutura, chamada externa ou migration. A normalização impede duplicação por diferença de caixa e mantém o HMAC de supressão coerente para identificadores novos.
