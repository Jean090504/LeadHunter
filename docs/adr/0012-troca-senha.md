# ADR 0012 — Troca autenticada de senha

Status: aceito em 2026-11-28 para a identidade.

## Contexto e decisão

O usuário autenticado pode trocar a senha informando a senha atual e uma nova senha de 12 a 128 caracteres. A identidade verifica a senha atual com Argon2id, grava apenas o novo hash, revoga todas as sessões da conta e registra `PASSWORD_CHANGED` na mesma transação. A resposta não retorna senhas ou hashes; a interface encerra a sessão e pede novo login.

Login, refresh e troca de senha bloqueiam a linha do usuário durante a criação ou revogação de sessões. O login compara novamente o hash após obter a trava; o refresh relê a sessão após a trava. Assim, uma autenticação iniciada com a senha antiga antes da troca não cria uma sessão válida depois dela. A trava tem escopo por usuário no PostgreSQL, sem coordenador distribuído novo.

## Custos e limites

- A trava serializa operações da mesma conta e pode aumentar latência em uso simultâneo. Argon2 é executado fora da transação para reduzir o tempo bloqueado. A migration acrescenta um valor ao enum de auditoria; não há dependência nem variável de ambiente nova.
- A rota exige access token ativo e senha atual. O limite por IP existente é local à instância; proteção distribuída contra tentativas repetidas permanece pendente. Recuperação de senha e verificação de e-mail ainda não existem.
- Eventos mínimos de segurança seguem a retenção provisória de 90 dias. O prazo e o atendimento de direitos do titular exigem validação jurídica antes da produção.
