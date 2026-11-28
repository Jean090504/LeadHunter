# Modelo inicial de ameaças

## Ativos e fronteiras

Ativos: contas, sessões, organizações, dados comerciais, evidências, chaves de provedores e orçamento de processamento. Fronteiras: navegador/gateway; gateway/serviços; serviços/PostgreSQL; workers/fontes externas; serviços/RabbitMQ e Redis; aplicação/provedor de IA.

## Ameaças prioritárias e controles planejados

| Ameaça | Controle necessário | Verificação |
| --- | --- | --- |
| Acesso entre organizações | Associação validada na identidade e ID da organização aplicado a consultas, eventos e exportações | Testes de isolamento em API e persistência |
| Roubo ou reuso de sessão | Argon2id, refresh token rotativo com hash, consulta da sessão no acesso, revogação individual e auditoria mínima | Testes de rotação, replay, logout, isolamento, access token revogado e evento de segurança |
| SSRF na auditoria de websites | Bloquear endereços privados e metadados, validar DNS em redirecionamentos e impor limites | Testes de URLs e redirecionamentos maliciosos |
| Prompt injection em páginas externas | Tratar conteúdo externo como dado, ferramentas restritas e saída validada por schema | Casos adversariais de avaliação |
| Duplicidade e gasto repetido | Chaves de idempotência, fingerprint de análise e limites por job/tenant | Testes de mensagens duplicadas |
| Exposição de segredos ou dados pessoais | Segredos fora do repositório, logs redigidos, expurgo e exportação autenticada com seleção explícita de campos | Revisão de configuração, logs, teste de retenção e isolamento na exportação |

Os controles de sessão, expurgo de sessões vencidas e isolamento por associação à organização têm implementação inicial e testes. SSRF, proteção contra prompt injection, orçamento de processamento e demais controles de produção ainda não estão completos. A base legal, prazos de retenção e direitos dos titulares exigem revisão jurídica antes da operação real.
