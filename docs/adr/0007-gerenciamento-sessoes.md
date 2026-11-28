# ADR 0007 — Listagem e revogação de sessões

Status: aceito em 2026-11-28 para o fluxo inicial de identidade.

## Contexto e decisão

O usuário podia encerrar apenas a sessão cujo refresh token tinha em mãos. A identidade agora lista sessões ativas da própria conta e permite revogar uma sessão pelo ID. A consulta exige access token válido, filtra por usuário, revogação e expiração, e retorna somente ID, início, vencimento e indicação da sessão atual. O update de revogação inclui o ID do usuário autenticado no filtro e não revela se um ID inexistente pertence a outra conta. A revogação da sessão atual encerra o acesso à interface.

O gateway mantém rotas fixas e valida preliminarmente o JWT; a identidade confirma no banco a sessão e a propriedade. Não se coletam IP, user agent nem nome de dispositivo: a data de início é a única pista disponível para reconhecer outra sessão nesta etapa. Esta escolha reduz coleta de dados pessoais e dispensa migration e nova dependência.

## Custos e limites

- A listagem usa consultas por usuário para itens e contagem. São 20 sessões por página, com páginas de 1 a 10000, para limitar resposta e custo de offset. O limite de página evita requisições arbitrariamente profundas, mas uma conta com mais de 200000 sessões ativas precisaria de paginação por cursor ou outra ação administrativa.
- A revogação é idempotente: retorna `revoked: false` para sessão própria já inativa, inexistente ou de outra conta. Nenhum refresh token ou hash é exposto.
- Sessões revogadas e expiradas permanecem no banco após deixar a listagem. Uma política de limpeza de histórico e retenção de auditoria ainda precisa ser definida antes de produção.
- A interface não faz refresh automático; se o access token vencer, o usuário precisa entrar novamente. Cookies HttpOnly, CSRF, MFA e proteção distribuída contra abuso continuam pendentes.
