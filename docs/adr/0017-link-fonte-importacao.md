# ADR 0017 — Link declarado da fonte na importação

Status: aceito em 2026-11-28.

## Contexto

A importação autorizada registra o nome da fonte, mas isso não permite ao operador localizar facilmente uma página pública que descreva a origem. Fontes privadas ou arquivos locais também são aceitos; portanto, um link não pode ser obrigatório.

## Decisão

O lote pode incluir `sourceUrl`. O serviço aceita somente URL HTTPS de até 500 caracteres, sem usuário, senha, consulta ou fragmento, e grava o valor com o lote e cada empresa inserida. A interface apresenta o link como informação declarada pelo importador, abrindo em nova aba sem acesso ao contexto da aplicação. O serviço não acessa o endereço, não verifica a fonte e não infere licença. A chave de idempotência continua ligada ao payload completo; mudar o link exige uma chave nova. Registros anteriores recebem `null`.

## Custo, segurança e retenção

A mudança adiciona duas colunas opcionais ao banco de descoberta, sem dependência, serviço ou chamada externa. O link acompanha a exclusão e o prazo de retenção das empresas e lotes. A restrição de HTTPS e a recusa de credenciais, parâmetros e fragmentos reduzem armazenamento acidental de tokens; URLs ainda são conteúdo não confiável e podem levar a sites maliciosos. O usuário deve confirmar direitos de uso mesmo quando fornece o link. A revisão jurídica continua necessária antes de integrar fontes automaticamente.
