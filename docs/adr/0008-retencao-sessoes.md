# ADR 0008 — Retenção de sessões de identidade

Status: aceito em 2026-11-28 para as sessões atuais.

## Contexto e decisão

Sessões expiradas não concedem acesso, mas seus hashes de refresh token permaneciam no banco sem prazo de exclusão. A identidade agora remove registros somente após `expiresAt`. Isso inclui sessões revogadas: manter o hash até o vencimento permite reconhecer reuso de um refresh token ainda válido e revogar a família. A exclusão é irreversível e não gera evento por sessão.

A rotina separada processa no máximo 500 IDs por lote e repete o filtro de vencimento no `DELETE`. Um índice em `expiresAt` evita varredura completa conforme a tabela cresce. O Compose executa a rotina na inicialização e a cada 24 horas; fora dele, a operação pode ser executada manualmente. O log registra apenas uma contagem agregada.

## Consequências e limites

- O prazo máximo de uma sessão é 30 dias após sua criação; uma sessão revogada pode permanecer até essa data e, no Compose, até aproximadamente mais 24 horas para a próxima limpeza. A base legal e a retenção operacional precisam de validação antes da produção.
- A rotina não altera usuários nem organizações e não exige dependência ou variável de ambiente nova. A migration adiciona um índice, com custo de armazenamento e escrita nas sessões.
- A execução periódica depende do serviço `identity-retention` estar ativo. Fora do Compose, o operador precisa agendar `retention:run`; a limpeza não é acionada por requisições HTTP.
- O Compose completo ainda não foi executado neste ambiente sem Docker.
