# ADR 0014 — Leitura local de extratos OpenStreetMap

## Contexto

O produto precisa descobrir empresas reais sem depender dos servidores públicos Nominatim ou Overpass em uso sistemático. Os extratos PBF regionais da Geofabrik contêm dados OpenStreetMap sob ODbL 1.0 e podem ser baixados para processamento local. Uma entrada OSM não prova que a empresa ainda opera nem que o website indicado é dela.

## Decisão

Adicionar um comando local ao serviço de descoberta que lê um arquivo `.osm.pbf` fornecido pelo operador e grava até 10 mil candidatos em NDJSON. O comando não baixa dados, não faz requisições aos websites e não insere registros no banco. Cada candidato mantém tipo/ID OSM, URL do objeto, atribuição, nome do extrato e horário de processamento. Aceitar apenas `shop` e `office` com nome e `addr:city`. A UF precisa estar em `addr:state` ou ser a única UF associada ao nome completo do município no cadastro oficial do IBGE. Nomes homônimos não recebem UF inferida; conflito entre UF explícita e município conhecido é rejeitado. O campo `locationEvidence` registra a origem da associação.

O cadastro de municípios é uma versão local gerada de [API de localidades do IBGE](https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado). O script de atualização valida identificadores, contagem e cobertura das 27 UFs; o arquivo gerado guarda data, URL e SHA-256 da resposta. Isso acrescenta aproximadamente 5 mil nomes ao código e exige revisão do diff a cada atualização, mas evita rede e dependência operacional do IBGE durante a extração. A correspondência exata do nome normalizado evita aceitar abreviações ou bairros como municípios. Tags OSM sem UF e sem município único continuam fora da saída; endereço OSM e existência atual do estabelecimento ainda precisam de verificação posterior.

O leitor usa `osm-pbf-parser-node` 1.1.4, fixado no lockfile, com uma dependência transitiva (`pbf`). É uma biblioteca MIT pequena e de leitura sequencial; o pacote está descontinuado. Por isso fica restrito ao comando local, fora do caminho HTTP, e deve ser substituído ou auditado antes de qualquer ingestão operacional contínua. O parser recebe arquivo externo não confiável; execute com recursos e acesso limitados no ambiente de operação.

## Efeitos e limites

- O comando usa memória proporcional ao bloco PBF e ao buffer de escrita, sem carregar o extrato completo. O limite de saída evita arquivos enormes, mas percorre o arquivo inteiro para detectar erro de leitura. Extratos continentais podem levar tempo e CPU consideráveis.
- A saída é dado derivado de OSM. Qualquer publicação ou integração comercial precisa manter atribuição e avaliar as obrigações de compartilhamento da ODbL com assessoria jurídica. Arquivos de entrada e saída ficam fora do repositório; o operador define sua retenção.
- Tags e websites são tratados como dados não confiáveis. URL só é incluída se usar HTTP(S), sem consulta de rede. Nome, cidade e segmento são limitados ao contrato de empresas existente.
- O comando ainda não disponibiliza busca automática na aplicação nem confirma direitos para a rota de importação manual. Próximo passo: catálogo OSM separado dos dados fornecidos por usuários, com atribuição visível, atualização e retenção próprias.
