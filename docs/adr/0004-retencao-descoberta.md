# ADR 0004 — Retenção dos dados importados

Status: aceito em 2026-11-28 para o fluxo de importação manual.

## Contexto

A importação registrava origem e permitia exclusão por proprietário, mas mantinha os registros indefinidamente. Cada fonte pode impor um prazo diferente. A plataforma precisa limitar a exposição dos dados enquanto a finalidade e a base legal são avaliadas para cada operação.

## Decisão

Cada lote exige `retentionDays` inteiro de 1 a 365. O usuário escolhe um período compatível com os direitos da fonte e a finalidade; o sistema grava a data de expiração no lote e nas empresas efetivamente inseridas. Empresas vencidas deixam de aparecer nas buscas imediatamente. Uma rotina dedicada remove empresas e lotes expirados, em transações por organização, e cria evento de exclusão com motivo `RETENTION`, contagens e data, sem nome ou CNPJ. Eventos de auditoria também expiram segundo `AUDIT_RETENTION_DAYS`, configurado entre 30 e 3650 dias.

O Compose executa a rotina ao iniciar e depois a cada 24 horas em um contêiner separado. Ela pode ser executada manualmente em desenvolvimento. O processamento usa lotes de até 100 organizações por rodada e não adiciona dependências. Há custo de um processo adicional e consultas periódicas indexadas por expiração; o ganho é retirar trabalho de limpeza do caminho HTTP.

## Limites e riscos

- O intervalo de 1 a 365 dias é um limite técnico, não uma determinação legal. A escolha concreta e o prazo de auditoria precisam de aprovação jurídica e operacional antes de produção.
- A migration seguinte atribui aos registros anteriores uma janela de 30 dias contada da aplicação da migration e torna o vencimento obrigatório no banco. O prazo excepcional permite revisão operacional antes da exclusão automática. Quem operar a implantação deve avaliar os registros legados e antecipar a exclusão quando exigido pela fonte, finalidade ou legislação. Não há renovação automática ao fim da janela.
- Deduplicação conserva o primeiro registro. Uma nova importação com o mesmo identificador não renova a expiração do registro antigo.
- A exclusão física ocorre na execução seguinte da rotina; a busca já omite registros vencidos. Backups e réplicas exigem política própria de expurgo.
- A rotina não implementa supressão de reimportações, atendimento individual a titulares ou exportação de dados.
