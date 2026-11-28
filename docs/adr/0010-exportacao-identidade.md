# ADR 0010 — Exportação paginada dos dados de identidade

Status: aceito em 2026-11-28 para o domínio de identidade.

## Contexto e decisão

O titular já podia consultar sessões ativas e eventos recentes, mas não recuperar o perfil, vínculos e histórico de sessões em um formato transportável. A identidade agora oferece quatro seções autenticadas: `profile`, `memberships`, `sessions` e `security-events`. Cada resposta contém `items` e `nextCursor`. O cliente percorre a seção enviando o último cursor até receber `null`; cada página contém no máximo 100 registros.

O usuário é derivado do access token verificado no banco e integra todos os filtros. As consultas selecionam somente os campos exportáveis ainda retidos: e-mail e data de cadastro; organização e papel; datas e estado das sessões; tipo, sessão e horário dos eventos. Senhas, hashes e tokens nunca são retornados. A rota da identidade e o gateway enviam `Cache-Control: no-store`. O gateway aceita apenas seções fixas e cursor UUID. Os índices por usuário e ID evitam offset profundo para sessões e eventos; a chave primária composta já cobre vínculos.

## Custos e limites

- Os dois novos índices consomem armazenamento e aumentam o custo de escrita. O limite de 100 registros evita resposta excessiva. Não há dependência nem variável de ambiente nova.
- A paginação não mantém um snapshot entre chamadas. Alterações simultâneas podem aparecer ou deixar de aparecer durante a coleta; um pedido formal deve ser conferido após a atividade da conta estabilizar.
- Esta API cobre somente os dados controlados pela identidade. Dados de descoberta associados a organizações usam fluxo próprio, respeitando acesso e direitos dos demais membros. A interface baixa cada seção em JSON até 10 MB ou 10 mil registros; volumes maiores exigem percorrer a API. A plataforma ainda não oferece portabilidade completa.
- A exportação é um dado sensível e exige access token ativo. A proteção distribuída contra abuso e a política jurídica para atendimento de titulares continuam pendentes.
