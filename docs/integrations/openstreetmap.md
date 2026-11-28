# OpenStreetMap como fonte de descoberta

Avaliação em 2026-11-28. Dados OSM têm licença ODbL, que permite uso comercial sob condições de atribuição e compartilhamento; a análise de obrigações para o produto final ainda exige revisão jurídica. Fonte: [copyright do OpenStreetMap](https://www.openstreetmap.org/copyright).

## Serviços públicos

O servidor público [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) limita o uso a no máximo uma requisição por segundo, proíbe consultas sistemáticas para extrair todos os pontos de interesse e alerta sobre uso comercial em serviços pagos. A [lista de instâncias Overpass](https://wiki.openstreetmap.org/wiki/Overpass_API) informa que servidores públicos são voltados a projetos pequenos e recomenda instância própria ou serviço pago para uso comercial regular.

## Decisão para o MVP

Não conectar o SaaS a Nominatim ou Overpass públicos como fonte operacional de prospecção. O primeiro adapter OSM deverá usar instância própria, provedor contratado com permissão explícita ou extrato regional processado localmente. Antes de ativá-lo, documentar atribuição, retenção, redistribuição, limites, custo e mecanismo de troca de provedor. Dados importados pelo usuário podem ser implementados antes, desde que a origem e o direito de uso sejam registrados.

## Leitor local de extratos

O comando `osm:extract` do serviço de descoberta lê um `.osm.pbf` já baixado e produz NDJSON com candidatos identificados por URL e ID OSM, atribuição ODbL, nome do extrato e data de processamento. Exige nome, categoria comercial (`shop` ou `office`) e cidade; a UF precisa estar na tag OSM ou ser associada a um nome de município único no cadastro local derivado do IBGE. O arquivo de saída não é importado automaticamente. Veja [ADR 0014](../adr/0014-leitura-extratos-osm.md) e o [README do serviço](../../services/discovery-service/README.md).

O comando local `osm:catalog:import` pode guardar esse NDJSON em tabela interna separada dos dados de clientes. A substituição por UF é atômica e os registros expiram 30 dias após o processamento. A consulta do catálogo está desativada por padrão. Atualização operacional automatizada e revisão jurídica continuam necessárias antes de ativar descoberta comercial. Veja [ADR 0016](../adr/0016-catalogo-osm-interno.md).

## Consulta controlada do catálogo

A rota autenticada de candidatos OSM e a tela de consulta estão implementadas, mas `OSM_CATALOG_SEARCH_ENABLED` permanece `false` por padrão. A ativação exige revisão jurídica da ODbL, da redistribuição da base derivada, da finalidade comercial, da LGPD e do prazo de retenção, além de processo operacional para atualizar os extratos. A interface exibe atribuição e links para o registro OSM e para a fonte de município quando aplicável. Um candidato continua sendo dado não verificado, separado das empresas importadas pelos clientes; não há importação automática, exportação de candidatos ou consulta a servidores públicos OSM. Veja [ADR 0019](../adr/0019-consulta-catalogo-osm.md).
