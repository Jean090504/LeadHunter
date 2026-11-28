# Interface web

Aplicação React/Vite em português do Brasil. Oferece cadastro, login, logout, listagem e encerramento de sessões, consulta da própria atividade de segurança, organizações e importação manual de empresas por meio do gateway. A importação exige fonte declarada, confirmação de direitos e prazo de retenção; a listagem mostra origem, data, cidade, segmento e expiração. O proprietário pode excluir e exportar os dados de descoberta da organização. Cada usuário pode baixar seus dados de identidade em JSON, por seção. Não apresenta empresas fictícias. Websites informados não são verificados.

A confirmação de direitos é necessária a cada lote importado. A interface desmarca a caixa após sucesso e a camada de API web recusa chamadas sem confirmação. A API do servidor também exige `rightsConfirmed: true`; essa declaração não comprova por si só que a fonte permite o uso.

Se houver falha de rede durante a importação, repetir o mesmo lote na mesma tela reutiliza a chave de idempotência. Alterar os dados, a fonte, o prazo ou a organização cria outra chave; após resposta bem-sucedida, a próxima importação também usa outra. A chave fica só na memória da página.

O download percorre a API paginada e limita cada seção a 10 MB ou 10 mil registros. Se exceder, nenhum arquivo parcial é entregue; use diretamente as rotas paginadas descritas nos READMEs dos serviços. A paginação não fornece snapshot. Guarde os arquivos exportados em local seguro. A tela também permite trocar a senha com a senha atual; todas as sessões são encerradas após a alteração.

Execute `powershell -ExecutionPolicy Bypass -File scripts/dev.ps1 web` na raiz e abra `http://localhost:5173`. O Vite encaminha `/api` para `http://localhost:3000`. Para build: `corepack pnpm --filter @leadhunter/web build`. Para testes da interface: `corepack pnpm --filter @leadhunter/web test`.

Os tokens ficam somente em memória. Antes de uma requisição autenticada, a interface renova o par quando o access token está próximo do vencimento. Pedidos simultâneos compartilham a rotação, e o logout revoga o refresh token mais recente. Atualizar a página exige novo login; não há renovação durante inatividade. Antes de produção, migrar a sessão de refresh para cookie HttpOnly, definir política CSRF e testar acessibilidade e fluxos end-to-end.
