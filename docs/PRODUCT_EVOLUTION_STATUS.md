# Evolução de produto V2 — status e gate

Atualizado em 2026-11-29. O proprietário autorizou iniciar a evolução V2; esta entrega executa a **fase 0, auditoria do MVP**. Nenhuma capacidade da fase 1 foi ativada. As afirmações abaixo descrevem o código e as verificações atuais, não uma aprovação comercial ou jurídica.

## Gate de entrada

Use `aprovado`, `reprovado`, `não testado` ou `bloqueado` como estados do requisito. `Aprovado` significa apenas que o comportamento descrito foi verificado no escopo indicado; não equivale a prontidão para produção.

| Requisito da seção 30.2 do prompt | Estado | Evidência e limite |
|---|---|---|
| Autenticação, autorização, JWT e isolamento | Aprovado | Cadastro, login, sessão revogável e escopo por organização têm testes em `services/identity-service/src/identity.integration.test.ts`, `services/discovery-service/src/company.integration.test.ts` e `services/crm-service/src/lead.integration.test.ts`. O JWT atual usa HS256; assinatura assimétrica e rate limit distribuído continuam pendentes. |
| Empresas reais de fonte autorizada | Reprovado | `services/discovery-service/src/company.controller.ts` aceita importação declarada pelo usuário. O catálogo OSM fica desligado por padrão em `services/discovery-service/src/osm-candidate.controller.ts`. Não existe provedor de descoberta automática autorizado nem revisão jurídica concluída. |
| Detecção de websites com evidência, data e incerteza | Reprovado | `services/digital-intelligence-service/src/website-inspection.service.ts` registra horário, HTTP, disponibilidade e quatro metadados para um website informado, mas não detecta autonomamente o website da empresa nem confirma o vínculo com o domínio. A resposta é transitória. |
| Diagnóstico estruturado por IA sem fatos inventados | Reprovado | `services/digital-intelligence-service/src/local-ai.service.ts` valida uma orientação JSON curta baseada em quatro booleanos. Não há diagnóstico comercial estruturado nem avaliação de fundamentação. O prompt reduz risco de invenção, mas não prova sua ausência. |
| Jobs assíncronos, deduplicação, cancelamento, retries e consumo | Reprovado | A importação é idempotente, mas os fluxos atuais são síncronos. RabbitMQ é perfil opcional do Compose, sem produtor, consumidor ou estado de job no produto. Não há cancelamento nem orçamento por job. |
| CRM básico, pipeline e interações | Aprovado | `services/crm-service/src/lead.integration.test.ts` cobre escopo, estágios e indicadores; `services/crm-service/src/interaction.integration.test.ts` cobre interações. Um fluxo visual local também percorreu cadastro, importação, lead, atribuição, interação e estágio em 2026-11-29. |
| Build, lint, typecheck e testes críticos | Aprovado | O CI da `main` validou o incremento anterior. Nesta fase, os comandos locais e a contagem de testes constam em Verificações. Testes existentes não substituem uma suíte E2E de produção. |
| Retenção, exclusão e supressão aplicáveis | Aprovado | Migrations e testes de descoberta/CRM cobrem prazo, exclusão por organização e supressão por identificador. Direitos individuais completos, sincronização entre descoberta e CRM e validação jurídica dos prazos ainda faltam. |
| Custos por pesquisa e oportunidade mensuráveis | Reprovado | ADR 0032 limita tokens e tempo da IA local, mas não registra consumo por operação, organização ou oportunidade. Não há pesquisa automática nem entidade de oportunidade para medir. |
| Validação comercial ou decisão expressa de dispensá-la | Bloqueado | Não há piloto ou métricas comerciais documentadas. A autorização para iniciar a fase 0 não foi tratada como dispensa da validação comercial ou aprovação das fases seguintes. |

**Resultado:** o gate da fase 0 não está aprovado. A fase 1 permanece aguardando correção e nova verificação dos requisitos reprovados, revisão de fonte/licença e decisão comercial explícita. Não foi encontrada nesta auditoria uma exploração comprovada de isolamento entre tenants, mas o escopo de testes não permite declarar a segurança completa.

## Compatibilidade e plano de mudanças

| Domínio | Estado e próximo incremento verificável | Impacto previsto |
|---|---|---|
| Identidade e gateway | Manter os fluxos existentes e testar autorização cruzada em cada rota nova. Planejar chave assimétrica e rate limit distribuído antes de exposição pública. | Contratos de token e configuração exigem migração compatível e rotação controlada; não alterar credenciais existentes sem plano. |
| Descoberta | Selecionar fonte com direito de uso comercial e contrato de atualização; só então implementar adapter e ingestão com proveniência. | Novos contratos, retenção e possivelmente migrations no banco de descoberta. Sem fornecedor/licença não é seguro publicar resultados automáticos. |
| Inteligência digital | Ampliar evidências verificáveis, vínculo com empresa e estados inconclusivos antes de gerar diagnóstico ou score. | Persistência seletiva exige política de expurgo, migration e proteção SSRF; processamento pesado deve sair da requisição HTTP. |
| Jobs e custos | Introduzir job com idempotência, orçamento, cancelamento e observabilidade quando o primeiro fluxo demorado estiver definido. Medir tempo, chamadas e consumo reais. | RabbitMQ e worker passam de perfis opcionais a componentes operacionais; requer outbox/retry, limites por tenant, testes de falha e ADR de custo. |
| CRM e perfil comercial V2 | Preservar leads e histórico existentes. Depois do gate, criar perfil opcional e catálogo do profissional, com escopo por organização, antes da compatibilidade personalizada. | Migration e novos endpoints/telas. Alterar o perfil não deve disparar consultas externas. |
| Opportunity Engine | Separar evidência observada, hipótese, confiança e compatibilidade; usar regra determinística para sinais verificáveis. | Entidade de oportunidade, versão de regras, deduplicação e testes de homônimos; não preencher scores retroativos sem base. |
| Billing, prévias e propostas | Permanecem fases posteriores. Preços e créditos no prompt são hipóteses. | Não criar cobrança, ledger ou links compartilháveis antes dos gates financeiros e de segurança correspondentes. |

## Dependências, riscos e custos

- **Dependência externa principal:** fonte de empresas com licença e finalidade comercial verificadas, processo de atualização, atribuição, prazo e custo. O leitor OSM atual não resolve sozinho a revisão ODbL nem autoriza a ativação comercial.
- **Privacidade:** endereço e presença digital podem conter dados pessoais; novos campos, compartilhamento e retenção exigem minimização, direitos individuais e proteção contra reimportação.
- **Segurança:** manter autorização no serviço proprietário dos dados, isolamento por organização, proteção SSRF e saída de rede restrita. Investigar ausência de rate limit distribuído antes da exposição pública; não assumir que o teste local mede resistência a abuso.
- **Economia:** não há custo por oportunidade medido. Modelo local não cobra API, mas consome memória, energia e tempo; qualquer provedor externo, worker ou armazenamento persistente exige medição e limite antes de uma tabela de preços.
- **Migrações:** esta fase não modifica banco nem contrato. As migrations listadas no plano são propostas condicionais, não arquivos já criados.

## Verificações

- Auditoria estática do código, contratos, ADRs, READMEs, configuração do Compose e testes de identidade, descoberta, inteligência digital e CRM.
- Resultado dos comandos deste incremento deve ser registrado em `docs/IMPLEMENTATION_STATUS.md` antes da entrega.

## Próximo gate

Concluir os requisitos reprovados do MVP e reavaliar a matriz com evidências. A aprovação da fase 1 exige também fonte/licença resolvida ou um escopo formal que não dependa de descoberta externa, além de decisão expressa sobre a validação comercial. Esta fase 0 não cria cobrança, fornecedor, dados reais nem funcionalidades V2 visíveis ao usuário.
