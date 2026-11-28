# API Gateway

Entrada HTTP do frontend. Encaminha rotas fixas de autenticação, sessões, atividade de segurança, exportação de identidade e organizações à identidade, e importação/listagem/exclusão/exportação de empresas ao serviço de descoberta. Valida JWT preliminarmente nas rotas protegidas; a identidade confirma a sessão ativa. Impõe limite inicial de 60 requisições por minuto por IP e restringe CORS à origem configurada.

O [contrato OpenAPI de autenticação](../../docs/api/auth.openapi.json) cobre cadastro, login, rotação, logout, troca de senha, sessões, atividade e exportação. Ainda faltam os contratos das rotas de organizações e descoberta.

## Configuração

- `IDENTITY_URL`: URL base do serviço de identidade, por exemplo `http://127.0.0.1:3001`.
- `DISCOVERY_URL`: URL base do serviço de descoberta, por exemplo `http://127.0.0.1:3002`.
- `JWT_SECRET`: mesmo segredo de assinatura do serviço de identidade, com pelo menos 32 caracteres.
- `WEB_ORIGIN`: origem exata do frontend, por exemplo `http://127.0.0.1:5173`.
- `GATEWAY_PORT`: porta HTTP; padrão 3000.

Execute `powershell -ExecutionPolicy Bypass -File scripts/dev.ps1 gateway` na raiz após configurar `.env`. O frontend usa apenas `/api/v1` neste serviço. Não há eventos ou banco de dados no gateway.

## Limites conhecidos

O limite por IP usa memória local e precisa de armazenamento distribuído antes de escalar para várias instâncias. JWT compartilhado por segredo simétrico é provisório; chaves assimétricas permitirão verificar tokens sem distribuir a chave de assinatura. Ainda faltam contratos OpenAPI para as demais rotas, Problem Details, autorização por permissão e métricas.
