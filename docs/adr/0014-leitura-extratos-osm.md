# ADR 0014 — Leitura local de extratos OpenStreetMap

## Contexto

O produto precisa descobrir empresas reais sem depender dos servidores públicos Nominatim ou Overpass em uso sistemático. Os extratos PBF regionais da Geofabrik contêm dados OpenStreetMap sob ODbL 1.0 e podem ser baixados para processamento local. Uma entrada OSM não prova que a empresa ainda opera nem que o website indicado é dela.

## Decisão

Adicionar um comando local ao serviço de descoberta que lê um arquivo `.osm.pbf` fornecido pelo operador e grava até 10 mil candidatos em NDJSON. O comando não baixa dados, não faz requisições aos websites e não insere registros no banco. Cada candidato mantém tipo/ID OSM, URL do objeto, atribuição, nome do extrato e horário de processamento. Aceitar apenas `shop` e `office` com nome, `addr:city` e `addr:state` que corresponda à UF solicitada. Isso reduz cobertura, mas impede inferir a UF a partir de um extrato que abrange vários estados.

O leitor usa `osm-pbf-parser-node` 1.1.4, fixado no lockfile, com uma dependência transitiva (`pbf`). É uma biblioteca MIT pequena e de leitura sequencial; o pacote está descontinuado. Por isso fica restrito ao comando local, fora do caminho HTTP, e deve ser substituído ou auditado antes de qualquer ingestão operacional contínua. O parser recebe arquivo externo não confiável; execute com recursos e acesso limitados no ambiente de operação.

## Efeitos e limites

- O comando usa memória proporcional ao bloco PBF e ao buffer de escrita, sem carregar o extrato completo. O limite de saída evita arquivos enormes, mas percorre o arquivo inteiro para detectar erro de leitura. Extratos continentais podem levar tempo e CPU consideráveis.
- A saída é dado derivado de OSM. Qualquer publicação ou integração comercial precisa manter atribuição e avaliar as obrigações de compartilhamento da ODbL com assessoria jurídica. Arquivos de entrada e saída ficam fora do repositório; o operador define sua retenção.
- Tags e websites são tratados como dados não confiáveis. URL só é incluída se usar HTTP(S), sem consulta de rede. Nome, cidade e segmento são limitados ao contrato de empresas existente.
- O comando ainda não disponibiliza busca automática na aplicação nem confirma direitos para a rota de importação manual. Próximo passo: catálogo OSM separado dos dados fornecidos por usuários, com atribuição visível, atualização e retenção próprias.
