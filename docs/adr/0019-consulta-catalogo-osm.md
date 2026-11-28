# ADR 0019 — Consulta controlada de candidatos OpenStreetMap

## Contexto

O catálogo interno já guarda candidatos derivados de extratos OSM, mas não possui consulta no produto. A ODbL permite uso comercial sujeito a atribuição e possíveis obrigações de compartilhamento da base derivada. O conteúdo das tags não comprova existência atual, direitos sobre marcas, contato nem titularidade de websites. Revisão jurídica e processo de atualização ainda não foram concluídos.

## Decisão

Criar uma rota de leitura autenticada por organização e uma tela de consulta, separadas da tabela de empresas importadas. Exigir UF brasileira, permitir cidade e categoria opcionais, limitar a 20 itens por página e a 100 páginas, ignorar candidatos vencidos e selecionar somente campos necessários à apresentação da proveniência. Exibir link para o objeto OSM, atribuição com licença ODbL e fonte do município quando usada. Não consultar websites nem servidores OSM durante a requisição. O gateway envia `Cache-Control: no-store`.

A variável `OSM_CATALOG_SEARCH_ENABLED` desativa a rota por padrão, inclusive no Compose. Apenas o valor literal `true` permite a consulta. Isso possibilita testar o fluxo com catálogo local sem publicar dados antes da revisão jurídica. A autorização da organização é verificada antes da leitura. Nenhum candidato é copiado para `Company`, exportado como dado do cliente ou tratado como lead qualificado.

## Efeitos e limites

- A consulta é de leitura e não introduz dependências, migrations ou chamadas externas. Os índices existentes atendem UF/cidade/segmento; filtros parciais e ordenação por nome requerem avaliação de desempenho com volume real.
- A opção de ambiente não substitui a revisão jurídica ou a política de atualização e remoção. Atribuição visível é necessária, mas pode não ser suficiente para todas as obrigações de redistribuição da ODbL.
- A janela de 30 dias do catálogo continua provisória. Operação comercial exige decidir retenção, acesso à base derivada, tratamento de solicitações de titulares e qualidade dos dados.
