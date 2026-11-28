# Interface web

Aplicação React/Vite em português do Brasil. Oferece cadastro, login, logout, listagem e encerramento de sessões, consulta da própria atividade de segurança, organizações e importação manual de empresas por meio do gateway. A importação exige fonte declarada, confirmação de direitos e prazo de retenção; a listagem mostra origem, data, cidade, segmento e expiração. O proprietário pode excluir os dados de descoberta da organização após confirmação explícita. Não apresenta empresas fictícias. Websites informados não são verificados.

Execute `powershell -ExecutionPolicy Bypass -File scripts/dev.ps1 web` na raiz e abra `http://localhost:5173`. O Vite encaminha `/api` para `http://localhost:3000`. Para build: `corepack pnpm --filter @leadhunter/web build`.

Os tokens ficam somente em memória. Atualizar a página exige novo login; a interface ainda não faz refresh automático. Antes de produção, migrar a sessão de refresh para cookie HttpOnly, definir política CSRF e testar acessibilidade e fluxos end-to-end.
