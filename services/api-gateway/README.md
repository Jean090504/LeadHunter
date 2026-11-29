# API Gateway

Entrada HTTP do frontend. Encaminha rotas fixas de autenticação, sessões, atividade de segurança, exportação de identidade e organizações à identidade, importação/listagem/exclusão/exportação de empresas à descoberta e criação/listagem/estágio/histórico/exportação/exclusão de leads ao CRM. Valida JWT preliminarmente nas rotas protegidas; os serviços confirmam a sessão e o vínculo com a organização. Impõe limite inicial de 60 requisições por minuto por IP e restringe CORS à origem configurada.

A inspeção digital recebe apenas o ID de uma empresa importada e confirmação explícita; o serviço digital obtém o website ativo da descoberta. O cliente não escolhe o destino da requisição externa no corpo da rota.

Os contratos OpenAPI de [autenticação](../../docs/api/auth.openapi.json), [organizações e descoberta](../../docs/api/organizations.openapi.json), [CRM](../../docs/api/crm.openapi.json) e [inspeção digital](../../docs/api/digital.openapi.json) cobrem as rotas públicas atuais. O lint compara seus caminhos e métodos com os decorators do gateway.

## Configuração

- `IDENTITY_URL`: URL base do serviço de identidade, por exemplo `http://127.0.0.1:3001`.
- `DISCOVERY_URL`: URL base do serviço de descoberta, por exemplo `http://127.0.0.1:3002`.
- `CRM_URL`: URL base do serviço de CRM, por exemplo `http://127.0.0.1:3003`.
- `DIGITAL_INTELLIGENCE_URL`: URL base do serviço digital, por exemplo `http://127.0.0.1:3004`.
- `JWT_SECRET`: mesmo segredo de assinatura do serviço de identidade, com pelo menos 32 caracteres.
- `WEB_ORIGIN`: origem exata do frontend, por exemplo `http://127.0.0.1:5173`.
- `GATEWAY_PORT`: porta HTTP; padrão 3000.

Execute `powershell -ExecutionPolicy Bypass -File scripts/dev.ps1 gateway` na raiz após configurar `.env`. O frontend usa apenas `/api/v1` neste serviço. Não há eventos ou banco de dados no gateway.

## Limites conhecidos

O limite por IP usa memória local e precisa de armazenamento distribuído antes de escalar para várias instâncias. JWT compartilhado por segredo simétrico é provisório; chaves assimétricas permitirão verificar tokens sem distribuir a chave de assinatura. Ainda faltam Problem Details, autorização por permissão e métricas.
