# ADR 0016 — Catálogo OSM interno e separado

## Contexto

O leitor PBF produz candidatos com proveniência, mas o arquivo NDJSON ainda não tem atualização ou retenção controladas. A tabela de empresas importadas por organizações exige direitos de uso declarados pelo usuário e não deve receber automaticamente dados derivados de OSM. A revisão jurídica das obrigações ODbL para o produto continua pendente.

## Decisão

Guardar candidatos em `OsmCatalogCandidate`, tabela própria do serviço de descoberta, sem `organizationId`, relação com `Company` ou rota HTTP. Um comando local importa o NDJSON do leitor após validar o arquivo inteiro: UTF-8, até 10 MB e 10 mil linhas, estrutura estrita, URL/ID OSM coerentes, atribuição, evidência geográfica, UF solicitada e processamento dentro dos últimos 30 dias. O comando não faz requisições de rede. Arquivos vazios, mistos e duplicados são recusados.

Cada execução substitui atomicamente o catálogo de uma UF; erro de validação ou banco preserva os registros anteriores. Um advisory lock transacional por UF serializa importações concorrentes, inclusive quando a tabela ainda está vazia. Até 500 linhas são inseridas por operação para limitar parâmetros SQL. A espera pelo bloqueio e a transação podem durar até 60 segundos cada. O banco guarda a data de processamento, nome do extrato e atribuição para futura exibição. A expiração ocorre 30 dias após o processamento, e a rotina diária de retenção remove vencidos em lotes de até 500. Não há dependência nova nem mudança de API pública.

## Efeitos e limites

- Uma entrada limitada pelo extrator a 10 mil candidatos representa apenas um recorte; substituir a UF com arquivo incompleto remove registros anteriores daquela UF. O operador deve conferir contagem e origem antes de executar.
- O limite de 10 MB e 10 mil linhas reduz uso de memória e custo de transação, mas não substitui limites de recursos do processo para arquivos locais não confiáveis. Índices por UF/cidade/segmento e vencimento têm custo de escrita e armazenamento.
- O catálogo é interno e não confirma existência atual da empresa, titularidade do website ou direito de publicação. Atribuição armazenada não equivale à atribuição visível no produto. Nenhum dado OSM entra em busca de clientes ou importação manual neste incremento.
- A política de 30 dias é provisória e precisa de revisão jurídica e operacional antes da publicação comercial. A atualização depende de execução manual do comando e de extrato atualizado; não há agendamento de ingestão.
