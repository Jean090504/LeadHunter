# ADR 0031 — Inspeção vinculada à empresa importada

## Contexto

O ADR 0030 iniciou uma inspeção HTTPS segura, mas a rota aceitava um endereço arbitrário informado pelo cliente. O resultado aparecia junto a uma empresa importada sem o serviço confirmar que o endereço era o mesmo registrado para ela.

## Decisão

A rota pública passa a receber `organizationId`, `companyId` e confirmação, sem URL no corpo. O serviço digital valida o vínculo na identidade e consulta o registro ativo no serviço de descoberta por rota interna fixa. Descoberta retorna somente ID, website e vencimento, com filtro por organização e expiração. Se a empresa foi apagada, venceu, pertence a outra organização ou não possui website informado, a inspeção não realiza requisição externa. O serviço digital usa apenas a URL retornada pela descoberta, mantendo a validação SSRF do ADR 0030.

## Custo, segurança e limites

- Acrescenta uma leitura interna por inspeção, com timeout de cinco segundos. Não há nova dependência, tabela, migration, processo ou variável de ambiente; `DISCOVERY_URL` já existe e passa a ser configurada também no serviço digital.
- A rota interna exige Bearer token e verifica o vínculo na descoberta. O serviço digital recusa resposta com ID divergente, dados inválidos ou vencimento passado. O gateway continua sem cache. O corpo público não aceita website livre.
- A associação entre empresa e URL continua sendo apenas uma declaração da fonte/importador, sem confirmação independente de propriedade do domínio. Resultados permanecem transitórios. Uma exclusão da empresa bloqueia futuras inspeções, mas não há evidência persistida a expurgar nesta etapa.
