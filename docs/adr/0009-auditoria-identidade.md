# ADR 0009 — Auditoria mínima da identidade

Status: aceito em 2026-11-28 para eventos de sessão.

## Contexto e decisão

A identidade revogava sessões e detectava reuso de refresh token sem manter uma trilha persistida dessas ações. Agora grava eventos de login, rotação, logout, revogação individual e detecção de reuso. Cada evento contém apenas tipo, usuário, ID opaco da sessão e horário. Não armazena e-mail, senha, token, hash, IP ou user agent. O ID da sessão não possui chave estrangeira porque a sessão pode ser expurgada antes do evento.

Os eventos de operações bem-sucedidas são criados na mesma transação da mudança de sessão. A detecção de reuso cria um evento somente se revogar ao menos uma sessão ainda ativa da família. Isso evita crescimento ilimitado da auditoria com a repetição de um token já consumido. O evento de reuso indica comprometimento possível, sem atribuir a tentativa ao titular da conta.

A rotina de retenção remove eventos após 90 dias, em lotes de 500, com índice por data. A exclusão de um usuário remove seus eventos por cascata. Logs operacionais contêm somente contagens agregadas. O titular pode consultar sua própria trilha pela rota autenticada de atividade, limitada a 20 eventos por página; exportação ainda não está disponível.

## Custos e limites

- Cada login, rotação, logout ou revogação efetiva adiciona uma escrita transacional. Há novos índices e custo de armazenamento. Não há dependência nem variável de ambiente nova.
- O período de 90 dias é provisório e exige validação jurídica antes de produção; o Compose precisa manter a rotina de retenção ativa.
- Tentativas de login inválidas e revogações sem efeito não são persistidas para evitar coleta excessiva e amplificação por abuso. Proteção distribuída contra força bruta continua pendente.
- A auditoria não substitui monitoramento de incidentes, revisão de acesso administrativo nem exportação para o titular.
