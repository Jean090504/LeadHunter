# ADR 0006 — Revogação imediata de access tokens

Status: aceito em 2026-11-28 para as rotas protegidas atuais.

## Contexto e decisão

O logout e a rotação de refresh token revogavam a sessão, mas o access token já emitido continuava válido por até 15 minutos. Cada novo access token agora contém o ID opaco da sessão (`sid`). O serviço de identidade valida assinatura, emissor, audiência e expiração e, em seguida, consulta a sessão pelo ID. Exige que a sessão pertença ao sujeito do token, esteja ativa e ainda não tenha expirado. Logout, rotação e revogação por reuso passam a negar novos acessos após a transação de revogação ser confirmada.

O gateway mantém a verificação preliminar da assinatura. Todas as rotas protegidas atuais terminam no serviço de identidade ou consultam a associação à organização nele; portanto, a decisão definitiva de acesso inclui a consulta à sessão. Novas rotas protegidas deverão seguir esse caminho ou consultar o estado da sessão. Falhas do banco não são convertidas em token inválido; a requisição falha sem conceder acesso.

## Custos e limites

- Há uma leitura indexada pela chave primária da sessão para cada verificação de token no serviço de identidade. Não foram adicionadas dependências, migrations ou limites de serviço. Cache de revogação só deve ser considerado com medição e política de invalidação.
- Access tokens emitidos antes da implantação, sem `sid`, deixam de funcionar. Seus refresh tokens válidos ainda podem gerar um novo par; usuários sem refresh válido precisam entrar novamente.
- Requisições cuja verificação ocorreu antes do commit da revogação podem terminar. A garantia vale para verificações iniciadas após o commit.
- JWT continua usando HS256 e chave compartilhada com o gateway. Assinatura assimétrica, KID, JWKS, cookies HttpOnly, CSRF e MFA continuam pendentes para produção.
