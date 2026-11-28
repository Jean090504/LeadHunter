# Modelo inicial de ameaças

## Ativos e fronteiras

Ativos: contas, sessões, organizações, dados comerciais, evidências, chaves de provedores e orçamento de processamento. Fronteiras: navegador/gateway; gateway/serviços; serviços/PostgreSQL; workers/fontes externas; serviços/RabbitMQ e Redis; aplicação/provedor de IA.

## Ameaças prioritárias e controles planejados

| Ameaça | Controle necessário | Verificação |
| --- | --- | --- |
| Acesso entre organizações | `tenantId` derivado da sessão e aplicado a todas as consultas e eventos | Testes de isolamento em API e persistência |
| Roubo ou reuso de sessão | Argon2id, refresh token rotativo com revogação e armazenamento de hash | Testes de rotação e replay |
| SSRF na auditoria de websites | Bloquear endereços privados e metadados, validar DNS em redirecionamentos e impor limites | Testes de URLs e redirecionamentos maliciosos |
| Prompt injection em páginas externas | Tratar conteúdo externo como dado, ferramentas restritas e saída validada por schema | Casos adversariais de avaliação |
| Duplicidade e gasto repetido | Chaves de idempotência, fingerprint de análise e limites por job/tenant | Testes de mensagens duplicadas |
| Exposição de segredos ou dados pessoais | Segredos fora do repositório, logs redigidos e retenção definida | Revisão de configuração e logs |

Nenhum desses controles está implementado ainda. A base legal, prazos de retenção e direitos dos titulares exigem revisão jurídica antes da operação real.
