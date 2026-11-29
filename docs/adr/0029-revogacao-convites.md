# ADR 0029 — Consulta e revogação de convites

## Contexto

O ADR 0028 introduziu códigos de convite válidos por 24 horas, mas o proprietário não conseguia cancelar um código enviado por engano. A listagem não pode revelar os códigos em texto claro nem seus hashes.

## Decisão

O proprietário consulta somente convites pendentes da própria organização, em páginas de 20, com ID e datas. Pode revogar um convite por ID. A atualização condicional exige organização correta, código ainda pendente e validade futura; grava `revokedAt` e `revokedById`. A aceitação também exige `revokedAt` nulo dentro da transação. A resposta da revogação usa `revoked: false` para convites inexistentes, já aceitos, revogados, vencidos ou de outra organização, sem revelar qual condição ocorreu. O expurgo existente remove os registros ao vencerem.

## Custos, segurança e limites

- Duas colunas opcionais, uma consulta paginada e uma atualização no serviço de identidade. Não há dependência, processo, variável de ambiente ou índice novo. As rotas existentes de proteção por sessão e rate limiting continuam aplicadas.
- A listagem e a revogação exigem papel `OWNER` no banco, além do JWT. A listagem retorna `Cache-Control: no-store` e omite código, hash e identificadores de usuários. Uma corrida entre aceitação e revogação é resolvida pela atualização condicional no PostgreSQL; apenas a primeira operação concede seu efeito.
- O código continua sem vínculo a e-mail de destinatário. Não há limite distribuído por organização para criação de convites. Esses controles e uma revisão de autenticação continuam pendentes antes da produção pública.
