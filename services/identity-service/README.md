# Identity Service

Serviço de identidade do LeadHunter AI. Nesta etapa possui cadastro, login com senha Argon2id, JWT de acesso de 15 minutos, refresh token opaco com hash SHA-256 no banco, rotação de sessão e criação/listagem de organizações do usuário autenticado. O banco PostgreSQL é de propriedade deste serviço.

## API atual

O [contrato OpenAPI de autenticação no gateway](../../docs/api/auth.openapi.json) registra as dez rotas públicas de autenticação; [organizações e descoberta](../../docs/api/organizations.openapi.json) têm contrato separado.

| Método | Rota | Função |
| --- | --- | --- |
| POST | `/api/v1/auth/register` | Cadastra e-mail e senha de 12 a 128 caracteres |
| POST | `/api/v1/auth/login` | Retorna token de acesso |
| POST | `/api/v1/auth/refresh` | Consome refresh token e retorna novo par de tokens |
| POST | `/api/v1/auth/logout` | Revoga o refresh token recebido |
| POST | `/api/v1/auth/change-password` | Exige Bearer token e `{ currentPassword, newPassword }`; revoga todas as sessões |
| GET | `/api/v1/auth/sessions?page=1` | Lista sessões ativas da própria conta, 20 por página |
| POST | `/api/v1/auth/sessions/:sessionId/revoke` | Revoga uma sessão própria |
| POST | `/api/v1/auth/sessions/revoke-all` | Revoga todas as sessões próprias, inclusive a atual |
| GET | `/api/v1/auth/security-events?page=1` | Lista eventos mínimos de segurança da própria conta, 20 por página |
| GET | `/api/v1/auth/data-export/:section?after=<uuid>` | Exporta perfil, vínculos, sessões ou eventos próprios em páginas de até 100 registros |
| POST | `/api/v1/organizations` | Cria organização com o usuário como `OWNER` |
| GET | `/api/v1/organizations` | Lista somente organizações do usuário |

As rotas de organização exigem `Authorization: Bearer <token>`. Dados inválidos retornam 400, credenciais inválidas 401 e e-mail duplicado 409. Há limite inicial de 30 requisições por minuto por IP em memória; em múltiplas instâncias ele precisará de armazenamento compartilhado. O access token contém um ID opaco de sessão; o serviço consulta a sessão a cada verificação. Logout e rotação do refresh token invalidam imediatamente o access token correspondente para novas requisições. O reuso de refresh token revoga a família de sessões e seus access tokens. Tokens de acesso anteriores a essa mudança, sem ID de sessão, são recusados; refresh tokens válidos ainda podem gerar um novo par. A decisão e seus custos estão no [ADR 0006](../../docs/adr/0006-revogacao-access-token.md). Ainda faltam verificação de e-mail, MFA, recuperação de senha e permissões detalhadas. **Não usar em produção neste estado.**

No login, e-mail inexistente e senha incorreta retornam a mesma resposta e ambos executam uma verificação Argon2id. Isso reduz a diferença de tempo observável, mas não elimina variações do banco e da rede. O cadastro ainda retorna 409 para e-mail duplicado e permite identificar contas; uma política de cadastro e proteção contra abuso deve ser definida antes da produção.

As rotas de sessões também exigem Bearer token. A listagem recebe `page` como inteiro decimal de 1 a 10000, sem zeros à esquerda, e retorna `{ items: [{ id, createdAt, expiresAt, current }], page, total }`, sem refresh tokens, hashes ou dados de dispositivo. A revogação individual valida `sessionId` UUID e retorna `{ revoked: boolean }`; `false` não distingue sessão inexistente, alheia ou já inativa. A revogação total encerra inclusive a sessão atual e retorna `{ success: true }`. O filtro por usuário é aplicado na consulta e na atualização do banco. Consulte o [ADR 0007](../../docs/adr/0007-gerenciamento-sessoes.md) e o [ADR 0013](../../docs/adr/0013-revogacao-total-sessoes.md).

## Variáveis e execução local

Convites para organizações usam `POST /api/v1/organizations/:organizationId/invitations` (somente OWNER) e `POST /api/v1/organizations/invitations/accept` com `{ "token": "..." }` (conta autenticada). O código aleatório é exibido uma vez e vence em 24 horas; a aceitação cria um vínculo MEMBER. A rotina `retention:run` também remove convites vencidos. Veja o [ADR 0028](../../docs/adr/0028-convites-organizacao.md).
O proprietário lista convites pendentes em `GET /api/v1/organizations/:organizationId/invitations?page=1` e revoga um deles em `POST /api/v1/organizations/:organizationId/invitations/:invitationId/revoke`. A listagem tem 20 itens por página e nunca retorna códigos ou hashes; consulte o [ADR 0029](../../docs/adr/0029-revogacao-convites.md).

Copie os valores de `.env.example` para o ambiente local. Defina `POSTGRES_PASSWORD` antes de iniciar o Compose; ele não é gravado no repositório. Defina `DATABASE_URL` e `JWT_SECRET` (mínimo 32 caracteres) para o serviço. Com Docker e pnpm disponíveis:

```powershell
docker compose up -d postgres
corepack pnpm install
corepack pnpm --filter @leadhunter/identity-service db:generate
corepack pnpm --filter @leadhunter/identity-service db:migrate
corepack pnpm --filter @leadhunter/identity-service dev
```

Na raiz: `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm build` e `corepack pnpm test`. Para o teste de integração local, crie o banco `identity_test` com o mesmo proprietário de `identity` e execute `powershell -ExecutionPolicy Bypass -File scripts/test-integration.ps1`. O script aplica migrations no banco de teste e executa os testes. Sem `TEST_DATABASE_URL`, o teste de integração é pulado. Não há eventos publicados ou consumidos neste incremento.

Execute `corepack pnpm --filter @leadhunter/identity-service retention:run` com `DATABASE_URL` configurada para remover sessões vencidas. O Compose executa a mesma rotina diariamente no serviço `identity-retention`. Sessões revogadas são preservadas até vencerem para manter a detecção de reuso de refresh token; o [ADR 0008](../../docs/adr/0008-retencao-sessoes.md) registra prazo e limites.

Eventos de login, rotação, logout, revogação, troca de senha e reuso efetivo de refresh token são registrados no banco com usuário, ID opaco de sessão e horário. A rotina de retenção também remove eventos com mais de 90 dias. O [ADR 0009](../../docs/adr/0009-auditoria-identidade.md) descreve os dados coletados e os limites desta auditoria inicial. A troca de senha e a serialização com login/refresh estão no [ADR 0012](../../docs/adr/0012-troca-senha.md).

A consulta de atividade exige Bearer token e recebe `page` como inteiro decimal de 1 a 10000, sem zeros à esquerda. A resposta contém `{ items: [{ id, sessionId, kind, createdAt }], page, total }`. O usuário autenticado é aplicado na consulta; a resposta não inclui identificadores de outras contas, tokens nem hashes.

Na exportação, `section` é `profile`, `memberships`, `sessions` ou `security-events`. A resposta contém `{ items, nextCursor }`; envie `after=<nextCursor>` até receber `null`. `profile` não aceita cursor. A rota exige Bearer token, retorna `Cache-Control: no-store` e omite senha, tokens e hashes. É uma exportação do domínio de identidade; veja o [ADR 0010](../../docs/adr/0010-exportacao-identidade.md) para escopo e limitações.
