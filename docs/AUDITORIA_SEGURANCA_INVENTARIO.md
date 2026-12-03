# Inventário inicial de páginas e rotas do Slopay

Extração estática de arquivos rastreados em 3 de dezembro de 2026. A lista registra declarações no código-fonte. Alcance pelo deploy, autorização efetiva e comportamento devem ser verificados durante a auditoria.

- Frontend no commit `5426f38` · 131 arquivos de página e 111 arquivos de Route Handler com 137 exportações HTTP explícitas no conjunto das variantes.
- Backend no commit `6b60d90` · 63 classes de controller e 299 declarações HTTP, expandidas em 302 pares método e caminho após aliases.
- Grupos de rota do Next foram removidos do caminho. Segmentos dinâmicos foram preservados. Confira precedência, variantes e ambiente em `next.config.ts`, `src/config/development-routes.ts` e `src/proxy.ts`.
- Os métodos de Next são as exportações no arquivo. Confira métodos implícitos do framework na matriz de runtime, quando aplicáveis.
- Os metadados do Nest são os decoradores listados da classe até o método. Confira registro do módulo, precedência de metadados, guards globais e infraestrutura antes de concluir exposição efetiva.
- Expanda cada catch-all pelos branches e tabelas de despacho, sem inferir que toda combinação de segmentos é aceita. Recursos públicos, métodos implícitos, redirects e regras de framework integram a cobertura final.

## Frontend · páginas

| Caminho do arquivo no roteador | Variante | Arquivo |
|---|---|---|
| `/` | extensão comum | `src/app/page.tsx` |
| `/[...section]` | live / normal | `src/app/(panel)/[...section]/page.live.tsx` |
| `/abertura-da-conta` | demo | `src/app/(auth)/abertura-da-conta/page.demo.tsx` |
| `/abertura-da-conta` | live / normal | `src/app/(auth)/abertura-da-conta/page.live.tsx` |
| `/admin` | demo | `src/app/admin/page.demo.tsx` |
| `/admin/[[...section]]` | live / normal | `src/app/admin/[[...section]]/page.live.tsx` |
| `/admin/abertura-de-contas` | demo | `src/app/admin/abertura-de-contas/page.demo.tsx` |
| `/admin/abertura-de-contas/[solicitacaoId]` | demo | `src/app/admin/abertura-de-contas/[solicitacaoId]/page.demo.tsx` |
| `/admin/aprovacoes-financeiras` | demo | `src/app/admin/aprovacoes-financeiras/page.demo.tsx` |
| `/admin/aprovacoes-financeiras` | live / normal | `src/app/admin/aprovacoes-financeiras/page.live.tsx` |
| `/admin/aprovacoes-financeiras/[id]` | live / normal | `src/app/admin/aprovacoes-financeiras/[id]/page.live.tsx` |
| `/admin/auditoria` | demo | `src/app/admin/auditoria/page.demo.tsx` |
| `/admin/auditoria` | live / normal | `src/app/admin/auditoria/page.live.tsx` |
| `/admin/cobrancas` | demo | `src/app/admin/cobrancas/page.demo.tsx` |
| `/admin/contas` | demo | `src/app/admin/contas/page.demo.tsx` |
| `/admin/contas/[contaId]` | demo | `src/app/admin/contas/[contaId]/page.demo.tsx` |
| `/admin/contestacoes-pix` | demo | `src/app/admin/contestacoes-pix/page.demo.tsx` |
| `/admin/empresas` | demo | `src/app/admin/empresas/page.demo.tsx` |
| `/admin/empresas/[empresaId]` | demo | `src/app/admin/empresas/[empresaId]/page.demo.tsx` |
| `/admin/empresas/[empresaId]/editar` | demo | `src/app/admin/empresas/[empresaId]/editar/page.demo.tsx` |
| `/admin/equipe` | demo | `src/app/admin/equipe/page.demo.tsx` |
| `/admin/equipe` | live / normal | `src/app/admin/equipe/page.live.tsx` |
| `/admin/extrato` | demo | `src/app/admin/extrato/page.demo.tsx` |
| `/admin/extrato` | live / normal | `src/app/admin/extrato/page.live.tsx` |
| `/admin/lotes` | demo | `src/app/admin/lotes/page.demo.tsx` |
| `/admin/lotes` | live / normal | `src/app/admin/lotes/page.live.tsx` |
| `/admin/lotes/[loteId]` | demo | `src/app/admin/lotes/[loteId]/page.demo.tsx` |
| `/admin/lotes/[loteId]` | live / normal | `src/app/admin/lotes/[loteId]/page.live.tsx` |
| `/admin/operacoes` | demo | `src/app/admin/operacoes/page.demo.tsx` |
| `/admin/pendencias` | demo | `src/app/admin/pendencias/page.demo.tsx` |
| `/admin/preferencias` | demo | `src/app/admin/preferencias/page.demo.tsx` |
| `/admin/preferencias` | live / normal | `src/app/admin/preferencias/page.live.tsx` |
| `/admin/regras-de-aprovacao` | demo | `src/app/admin/regras-de-aprovacao/page.demo.tsx` |
| `/admin/regras-de-aprovacao` | live / normal | `src/app/admin/regras-de-aprovacao/page.live.tsx` |
| `/admin/relatorios` | demo | `src/app/admin/relatorios/page.demo.tsx` |
| `/admin/relatorios` | live / normal | `src/app/admin/relatorios/page.live.tsx` |
| `/admin/saldos` | demo | `src/app/admin/saldos/page.demo.tsx` |
| `/admin/saldos` | live / normal | `src/app/admin/saldos/page.live.tsx` |
| `/admin/taxas-e-limites` | demo | `src/app/admin/taxas-e-limites/page.demo.tsx` |
| `/admin/taxas-e-limites` | live / normal | `src/app/admin/taxas-e-limites/page.live.tsx` |
| `/admin/taxas-e-limites/[id]` | live / normal | `src/app/admin/taxas-e-limites/[id]/page.live.tsx` |
| `/admin/usuarios` | demo | `src/app/admin/usuarios/page.demo.tsx` |
| `/admin/usuarios` | live / normal | `src/app/admin/usuarios/page.live.tsx` |
| `/admin/webhooks` | demo | `src/app/admin/webhooks/page.demo.tsx` |
| `/admin/webhooks` | live / normal | `src/app/admin/webhooks/page.live.tsx` |
| `/admin/webhooks/[id]` | live / normal | `src/app/admin/webhooks/[id]/page.live.tsx` |
| `/ajuda` | demo | `src/app/(panel)/ajuda/page.demo.tsx` |
| `/aprovacoes` | demo | `src/app/(panel)/aprovacoes/page.demo.tsx` |
| `/aprovacoes` | live / normal | `src/app/(panel)/aprovacoes/page.live.tsx` |
| `/aprovacoes/[id]` | demo | `src/app/(panel)/aprovacoes/[id]/page.demo.tsx` |
| `/ativar-biometria` | live / normal | `src/app/(auth)/ativar-biometria/page.live.tsx` |
| `/capturar-documentos` | live / normal | `src/app/(auth)/capturar-documentos/page.live.tsx` |
| `/checkout` | extensão comum | `src/app/checkout/page.tsx` |
| `/comprovante` | extensão comum | `src/app/comprovante/page.tsx` |
| `/comprovantes` | live / normal | `src/app/(panel)/comprovantes/page.live.tsx` |
| `/conta-em-validacao` | demo | `src/app/(auth)/conta-em-validacao/page.demo.tsx` |
| `/conta-em-validacao` | live / normal | `src/app/(auth)/conta-em-validacao/page.live.tsx` |
| `/conta/perfil` | demo | `src/app/(panel)/conta/perfil/page.demo.tsx` |
| `/conta/perfil` | live / normal | `src/app/(panel)/conta/perfil/page.live.tsx` |
| `/conta/regras-de-aprovacao` | demo | `src/app/(panel)/conta/regras-de-aprovacao/page.demo.tsx` |
| `/conta/regras-de-aprovacao` | live / normal | `src/app/(panel)/conta/regras-de-aprovacao/page.live.tsx` |
| `/conta/regras-de-aprovacao/[id]` | demo | `src/app/(panel)/conta/regras-de-aprovacao/[id]/page.demo.tsx` |
| `/conta/regras-de-aprovacao/nova` | demo | `src/app/(panel)/conta/regras-de-aprovacao/nova/page.demo.tsx` |
| `/conta/regras-de-aprovacao/nova` | live / normal | `src/app/(panel)/conta/regras-de-aprovacao/nova/page.live.tsx` |
| `/conta/seguranca` | demo | `src/app/(panel)/conta/seguranca/page.demo.tsx` |
| `/conta/seguranca` | live / normal | `src/app/(panel)/conta/seguranca/page.live.tsx` |
| `/conta/taxas-e-limites` | demo | `src/app/(panel)/conta/taxas-e-limites/page.demo.tsx` |
| `/conta/taxas-e-limites` | live / normal | `src/app/(panel)/conta/taxas-e-limites/page.live.tsx` |
| `/conta/usuarios` | demo | `src/app/(panel)/conta/usuarios/page.demo.tsx` |
| `/conta/usuarios` | live / normal | `src/app/(panel)/conta/usuarios/page.live.tsx` |
| `/conta/usuarios/[id]` | demo | `src/app/(panel)/conta/usuarios/[id]/page.demo.tsx` |
| `/conta/usuarios/novo` | demo | `src/app/(panel)/conta/usuarios/novo/page.demo.tsx` |
| `/conta/usuarios/novo` | live / normal | `src/app/(panel)/conta/usuarios/novo/page.live.tsx` |
| `/controle-financeiro` | live / normal | `src/app/(panel)/controle-financeiro/page.live.tsx` |
| `/criar-conta` | demo | `src/app/(auth)/criar-conta/page.demo.tsx` |
| `/criar-conta` | live / normal | `src/app/(auth)/criar-conta/page.live.tsx` |
| `/entrar` | demo | `src/app/(auth)/entrar/page.demo.tsx` |
| `/entrar` | live / normal | `src/app/(auth)/entrar/page.live.tsx` |
| `/indicadores` | demo | `src/app/(panel)/indicadores/page.demo.tsx` |
| `/indicadores` | live / normal | `src/app/(panel)/indicadores/page.live.tsx` |
| `/inicio` | demo | `src/app/(panel)/inicio/page.demo.tsx` |
| `/inicio` | live / normal | `src/app/(panel)/inicio/page.live.tsx` |
| `/integracoes` | extensão comum | `src/app/(panel)/integracoes/page.tsx` |
| `/integracoes/chaves-api` | demo | `src/app/(panel)/integracoes/chaves-api/page.demo.tsx` |
| `/integracoes/chaves-api` | live / normal | `src/app/(panel)/integracoes/chaves-api/page.live.tsx` |
| `/integracoes/logs` | demo | `src/app/(panel)/integracoes/logs/page.demo.tsx` |
| `/integracoes/logs` | live / normal | `src/app/(panel)/integracoes/logs/page.live.tsx` |
| `/integracoes/seguranca` | demo | `src/app/(panel)/integracoes/seguranca/page.demo.tsx` |
| `/integracoes/seguranca` | live / normal | `src/app/(panel)/integracoes/seguranca/page.live.tsx` |
| `/integracoes/webhooks` | demo | `src/app/(panel)/integracoes/webhooks/page.demo.tsx` |
| `/integracoes/webhooks` | live / normal | `src/app/(panel)/integracoes/webhooks/page.live.tsx` |
| `/integracoes/webhooks/[id]` | demo | `src/app/(panel)/integracoes/webhooks/[id]/page.demo.tsx` |
| `/integracoes/webhooks/[id]` | live / normal | `src/app/(panel)/integracoes/webhooks/[id]/page.live.tsx` |
| `/integracoes/webhooks/novo` | demo | `src/app/(panel)/integracoes/webhooks/novo/page.demo.tsx` |
| `/integracoes/webhooks/novo` | live / normal | `src/app/(panel)/integracoes/webhooks/novo/page.live.tsx` |
| `/login` | extensão comum | `src/app/login/page.tsx` |
| `/mais` | demo | `src/app/(panel)/mais/page.demo.tsx` |
| `/movimentacoes` | demo | `src/app/(panel)/movimentacoes/page.demo.tsx` |
| `/movimentacoes/[id]` | demo | `src/app/(panel)/movimentacoes/[id]/page.demo.tsx` |
| `/movimentacoes/buscar` | demo | `src/app/(panel)/movimentacoes/buscar/page.demo.tsx` |
| `/movimentacoes/recebimentos` | demo | `src/app/(panel)/movimentacoes/recebimentos/page.demo.tsx` |
| `/movimentacoes/saidas` | demo | `src/app/(panel)/movimentacoes/saidas/page.demo.tsx` |
| `/pix` | demo | `src/app/(panel)/pix/page.demo.tsx` |
| `/pix` | live / normal | `src/app/(panel)/pix/page.live.tsx` |
| `/pix/checkouts` | demo | `src/app/(panel)/pix/checkouts/page.demo.tsx` |
| `/pix/checkouts` | live / normal | `src/app/(panel)/pix/checkouts/page.live.tsx` |
| `/pix/checkouts/links` | demo | `src/app/(panel)/pix/checkouts/links/page.demo.tsx` |
| `/pix/checkouts/links` | live / normal | `src/app/(panel)/pix/checkouts/links/page.live.tsx` |
| `/pix/checkouts/previa` | demo | `src/app/pix/checkouts/previa/page.demo.tsx` |
| `/pix/checkouts/previa` | live / normal | `src/app/pix/checkouts/previa/page.live.tsx` |
| `/pix/cobrancas/[id]` | demo | `src/app/(panel)/pix/cobrancas/[id]/page.demo.tsx` |
| `/pix/receber` | demo | `src/app/(panel)/pix/receber/page.demo.tsx` |
| `/pix/receber` | live / normal | `src/app/(panel)/pix/receber/page.live.tsx` |
| `/pix/saque-direto` | demo | `src/app/(panel)/pix/saque-direto/page.demo.tsx` |
| `/pix/saque-direto` | live / normal | `src/app/(panel)/pix/saque-direto/page.live.tsx` |
| `/pix/saques-em-lote` | demo | `src/app/(panel)/pix/saques-em-lote/page.demo.tsx` |
| `/pix/saques-em-lote` | live / normal | `src/app/(panel)/pix/saques-em-lote/page.live.tsx` |
| `/pix/saques-em-lote/[id]` | demo | `src/app/(panel)/pix/saques-em-lote/[id]/page.demo.tsx` |
| `/pix/saques-em-lote/[id]` | live / normal | `src/app/(panel)/pix/saques-em-lote/[id]/page.live.tsx` |
| `/pix/saques-em-lote/novo` | demo | `src/app/(panel)/pix/saques-em-lote/novo/page.demo.tsx` |
| `/pix/saques-em-lote/novo` | live / normal | `src/app/(panel)/pix/saques-em-lote/novo/page.live.tsx` |
| `/preferencias` | demo | `src/app/(panel)/preferencias/page.demo.tsx` |
| `/recuperar-acesso` | extensão comum | `src/app/(auth)/recuperar-acesso/page.tsx` |
| `/redefinir-senha` | extensão comum | `src/app/(auth)/redefinir-senha/page.tsx` |
| `/renovar` | live / normal | `src/app/(auth)/renovar/page.live.tsx` |
| `/reset-password` | extensão comum | `src/app/(auth)/reset-password/page.tsx` |
| `/servico-indisponivel` | live / normal | `src/app/(auth)/servico-indisponivel/page.live.tsx` |
| `/suporte/conta/[id]` | extensão comum | `src/app/suporte/conta/[id]/page.tsx` |
| `/verificar-acesso` | demo | `src/app/(auth)/verificar-acesso/page.demo.tsx` |
| `/verificar-email` | extensão comum | `src/app/(auth)/verificar-email/page.tsx` |
| `/verify-email` | extensão comum | `src/app/(auth)/verify-email/page.tsx` |

## Frontend · Route Handlers

| Caminho | Métodos explícitos e linhas no arquivo | Variante | Arquivo |
|---|---|---|---|
| `/api/account-opening` | GET · 5, POST · 11 | extensão comum | `src/app/api/account-opening/route.ts` |
| `/api/account-opening/application` | GET · 5, POST · 13 | extensão comum | `src/app/api/account-opening/application/route.ts` |
| `/api/account-opening/documents/[side]` | POST · 7 | extensão comum | `src/app/api/account-opening/documents/[side]/route.ts` |
| `/api/account-opening/documents/capture` | POST · 21, GET · 52 | extensão comum | `src/app/api/account-opening/documents/capture/route.ts` |
| `/api/account-opening/documents/capture/[side]` | POST · 6 | extensão comum | `src/app/api/account-opening/documents/capture/[side]/route.ts` |
| `/api/account-opening/documents/capture/start` | POST · 5 | extensão comum | `src/app/api/account-opening/documents/capture/start/route.ts` |
| `/api/account-opening/lookups/[lookup]` | GET · 23 | extensão comum | `src/app/api/account-opening/lookups/[lookup]/route.ts` |
| `/api/admin/account-openings` | GET · 5 | extensão comum | `src/app/api/admin/account-openings/route.ts` |
| `/api/admin/account-openings/[id]` | GET · 6 | extensão comum | `src/app/api/admin/account-openings/[id]/route.ts` |
| `/api/admin/account-openings/[id]/[...action]` | POST · 14 | extensão comum | `src/app/api/admin/account-openings/[id]/[...action]/route.ts` |
| `/api/admin/account-openings/[id]/documents/[documentId]` | GET · 10 | extensão comum | `src/app/api/admin/account-openings/[id]/documents/[documentId]/route.ts` |
| `/api/admin/account-openings/[id]/documents/[documentId]/replacement` | POST · 6 | extensão comum | `src/app/api/admin/account-openings/[id]/documents/[documentId]/replacement/route.ts` |
| `/api/admin/account-openings/[id]/documents/verify` | POST · 6 | extensão comum | `src/app/api/admin/account-openings/[id]/documents/verify/route.ts` |
| `/api/admin/approval-rules` | GET · 7 | extensão comum | `src/app/api/admin/approval-rules/route.ts` |
| `/api/admin/audit` | GET · 5 | extensão comum | `src/app/api/admin/audit/route.ts` |
| `/api/admin/audit/[id]` | GET · 6 | extensão comum | `src/app/api/admin/audit/[id]/route.ts` |
| `/api/admin/balance-positions` | GET · 5 | extensão comum | `src/app/api/admin/balance-positions/route.ts` |
| `/api/admin/client-users` | GET · 5 | extensão comum | `src/app/api/admin/client-users/route.ts` |
| `/api/admin/client-users/[id]` | GET · 6 | extensão comum | `src/app/api/admin/client-users/[id]/route.ts` |
| `/api/admin/client-users/[id]/[...operation]` | POST · 23 | extensão comum | `src/app/api/admin/client-users/[id]/[...operation]/route.ts` |
| `/api/admin/companies` | GET · 5 | extensão comum | `src/app/api/admin/companies/route.ts` |
| `/api/admin/companies/[id]` | GET · 6 | extensão comum | `src/app/api/admin/companies/[id]/route.ts` |
| `/api/admin/companies/[id]/[...section]` | GET · 14, POST · 33 | extensão comum | `src/app/api/admin/companies/[id]/[...section]/route.ts` |
| `/api/admin/dashboard` | GET · 8 | extensão comum | `src/app/api/admin/dashboard/route.ts` |
| `/api/admin/financial-reports` | GET · 5, POST · 17 | extensão comum | `src/app/api/admin/financial-reports/route.ts` |
| `/api/admin/financial-reports/[id]` | GET · 5 | extensão comum | `src/app/api/admin/financial-reports/[id]/route.ts` |
| `/api/admin/financial-reports/preview` | GET · 5 | extensão comum | `src/app/api/admin/financial-reports/preview/route.ts` |
| `/api/admin/global-statement` | GET · 5, POST · 17 | extensão comum | `src/app/api/admin/global-statement/route.ts` |
| `/api/admin/live` | GET · 9 | extensão comum | `src/app/api/admin/live/route.ts` |
| `/api/admin/live-pool-accounts` | GET · 9, POST · 19 | extensão comum | `src/app/api/admin/live-pool-accounts/route.ts` |
| `/api/admin/live-pool-accounts/[...operation]` | GET · 16, POST · 44 | extensão comum | `src/app/api/admin/live-pool-accounts/[...operation]/route.ts` |
| `/api/admin/live-pool-accounts/options` | POST · 6 | extensão comum | `src/app/api/admin/live-pool-accounts/options/route.ts` |
| `/api/admin/notifications` | GET · 6 | extensão comum | `src/app/api/admin/notifications/route.ts` |
| `/api/admin/notifications/read` | POST · 5 | extensão comum | `src/app/api/admin/notifications/read/route.ts` |
| `/api/admin/operational-accounts` | GET · 5 | extensão comum | `src/app/api/admin/operational-accounts/route.ts` |
| `/api/admin/operational-accounts/[id]` | GET · 6 | extensão comum | `src/app/api/admin/operational-accounts/[id]/route.ts` |
| `/api/admin/operational-accounts/[id]/[...operation]` | GET · 23, POST · 38 | extensão comum | `src/app/api/admin/operational-accounts/[id]/[...operation]/route.ts` |
| `/api/admin/payment-providers` | GET · 5, POST · 15 | extensão comum | `src/app/api/admin/payment-providers/route.ts` |
| `/api/admin/payment-providers/options` | POST · 6 | extensão comum | `src/app/api/admin/payment-providers/options/route.ts` |
| `/api/admin/pending` | GET · 6 | extensão comum | `src/app/api/admin/pending/route.ts` |
| `/api/admin/pending/item` | GET · 5 | extensão comum | `src/app/api/admin/pending/item/route.ts` |
| `/api/admin/pix-charges` | GET · 5 | extensão comum | `src/app/api/admin/pix-charges/route.ts` |
| `/api/admin/pix-charges/[id]` | GET · 5 | extensão comum | `src/app/api/admin/pix-charges/[id]/route.ts` |
| `/api/admin/pix-charges/[id]/qr-code` | GET · 5 | extensão comum | `src/app/api/admin/pix-charges/[id]/qr-code/route.ts` |
| `/api/admin/pix-fees` | GET · 5 | extensão comum | `src/app/api/admin/pix-fees/route.ts` |
| `/api/admin/pix-fees/[id]` | GET · 6 | extensão comum | `src/app/api/admin/pix-fees/[id]/route.ts` |
| `/api/admin/pix-fees/[id]/refresh` | POST · 6 | extensão comum | `src/app/api/admin/pix-fees/[id]/refresh/route.ts` |
| `/api/admin/pix-med` | GET · 5, POST · 16 | extensão comum | `src/app/api/admin/pix-med/route.ts` |
| `/api/admin/pix-med/[id]` | GET · 5 | extensão comum | `src/app/api/admin/pix-med/[id]/route.ts` |
| `/api/admin/pix-med/[id]/[action]` | POST · 5 | extensão comum | `src/app/api/admin/pix-med/[id]/[action]/route.ts` |
| `/api/admin/pix-med/filter-options` | GET · 5 | extensão comum | `src/app/api/admin/pix-med/filter-options/route.ts` |
| `/api/admin/pix-transactions` | GET · 5, POST · 17 | extensão comum | `src/app/api/admin/pix-transactions/route.ts` |
| `/api/admin/pix-transactions/[kind]/[id]` | GET · 5 | extensão comum | `src/app/api/admin/pix-transactions/[kind]/[id]/route.ts` |
| `/api/admin/pix-transactions/filter-options` | GET · 5 | extensão comum | `src/app/api/admin/pix-transactions/filter-options/route.ts` |
| `/api/admin/pix-withdrawal-batches` | GET · 5 | extensão comum | `src/app/api/admin/pix-withdrawal-batches/route.ts` |
| `/api/admin/pix-withdrawal-batches/[id]` | GET · 5 | extensão comum | `src/app/api/admin/pix-withdrawal-batches/[id]/route.ts` |
| `/api/admin/pool-accounts/[[...operation]]` | GET · 25, POST · 39 | extensão comum | `src/app/api/admin/pool-accounts/[[...operation]]/route.ts` |
| `/api/admin/preferences` | GET · 7, POST · 14 | extensão comum | `src/app/api/admin/preferences/route.ts` |
| `/api/admin/preferences/checkout-pricing` | GET · 7, POST · 13 | extensão comum | `src/app/api/admin/preferences/checkout-pricing/route.ts` |
| `/api/admin/preferences/checkout-pricing/options` | POST · 7 | extensão comum | `src/app/api/admin/preferences/checkout-pricing/options/route.ts` |
| `/api/admin/preferences/pix-pricing` | GET · 4, POST · 8 | extensão comum | `src/app/api/admin/preferences/pix-pricing/route.ts` |
| `/api/admin/preferences/pix-pricing/options` | POST · 4 | extensão comum | `src/app/api/admin/preferences/pix-pricing/options/route.ts` |
| `/api/admin/support/[id]/[action]` | GET · 11, POST · 26 | extensão comum | `src/app/api/admin/support/[id]/[action]/route.ts` |
| `/api/admin/team` | GET · 5 | extensão comum | `src/app/api/admin/team/route.ts` |
| `/api/admin/team/[id]` | GET · 6 | extensão comum | `src/app/api/admin/team/[id]/route.ts` |
| `/api/admin/team/[id]/[...operation]` | POST · 18 | extensão comum | `src/app/api/admin/team/[id]/[...operation]/route.ts` |
| `/api/admin/team/access-options` | GET · 5 | extensão comum | `src/app/api/admin/team/access-options/route.ts` |
| `/api/admin/team/invite` | POST · 5 | extensão comum | `src/app/api/admin/team/invite/route.ts` |
| `/api/admin/team/invite/options` | POST · 5 | extensão comum | `src/app/api/admin/team/invite/options/route.ts` |
| `/api/admin/webhooks` | GET · 5 | extensão comum | `src/app/api/admin/webhooks/route.ts` |
| `/api/admin/webhooks/[id]` | GET · 6 | extensão comum | `src/app/api/admin/webhooks/[id]/route.ts` |
| `/api/admin/webhooks/[id]/deliveries/[deliveryId]` | GET · 8 | extensão comum | `src/app/api/admin/webhooks/[id]/deliveries/[deliveryId]/route.ts` |
| `/api/admin/withdrawal-approvals` | GET · 5 | extensão comum | `src/app/api/admin/withdrawal-approvals/route.ts` |
| `/api/admin/withdrawal-approvals/[id]` | GET · 5 | extensão comum | `src/app/api/admin/withdrawal-approvals/[id]/route.ts` |
| `/api/auth/[...action]` | POST · 177 | extensão comum | `src/app/api/auth/[...action]/route.ts` |
| `/api/dashboard/expenses/[[...segment]]` | GET · 59, PATCH · 74 | extensão comum | `src/app/api/dashboard/expenses/[[...segment]]/route.ts` |
| `/api/dashboard/indicators` | GET · 18 | extensão comum | `src/app/api/dashboard/indicators/route.ts` |
| `/api/dashboard/transactions` | GET · 17 | extensão comum | `src/app/api/dashboard/transactions/route.ts` |
| `/api/dashboard/transactions/[reference]/receipt-share` | POST · 16 | extensão comum | `src/app/api/dashboard/transactions/[reference]/receipt-share/route.ts` |
| `/api/dashboard/transactions/export` | POST · 10 | extensão comum | `src/app/api/dashboard/transactions/export/route.ts` |
| `/api/integrations/keys/[[...operation]]` | POST · 32 | extensão comum | `src/app/api/integrations/keys/[[...operation]]/route.ts` |
| `/api/integrations/live/[...operation]` | GET · 13, POST · 39 | extensão comum | `src/app/api/integrations/live/[...operation]/route.ts` |
| `/api/integrations/sandbox/[...operation]` | GET · 13, POST · 43 | extensão comum | `src/app/api/integrations/sandbox/[...operation]/route.ts` |
| `/api/integrations/webhooks/[[...operation]]` | GET · 15, POST · 44 | extensão comum | `src/app/api/integrations/webhooks/[[...operation]]/route.ts` |
| `/api/lookup/cnpj` | GET · 78 | demo | `src/app/api/lookup/cnpj/route.demo.ts` |
| `/api/lookup/cpf` | GET · 4 | demo | `src/app/api/lookup/cpf/route.demo.ts` |
| `/api/merchant/checkout/charges/[id]/link` | POST · 7 | extensão comum | `src/app/api/merchant/checkout/charges/[id]/link/route.ts` |
| `/api/merchant/checkout/design` | POST · 6 | extensão comum | `src/app/api/merchant/checkout/design/route.ts` |
| `/api/merchant/checkout/links` | GET · 7, POST · 18 | extensão comum | `src/app/api/merchant/checkout/links/route.ts` |
| `/api/merchant/checkout/links/[id]/share` | GET · 10 | extensão comum | `src/app/api/merchant/checkout/links/[id]/share/route.ts` |
| `/api/merchant/checkout/pricing` | GET · 6 | extensão comum | `src/app/api/merchant/checkout/pricing/route.ts` |
| `/api/merchant/notifications` | GET · 5 | extensão comum | `src/app/api/merchant/notifications/route.ts` |
| `/api/merchant/notifications/read` | POST · 7 | extensão comum | `src/app/api/merchant/notifications/read/route.ts` |
| `/api/merchant/team/[[...operation]]` | GET · 9, POST · 19 | extensão comum | `src/app/api/merchant/team/[[...operation]]/route.ts` |
| `/api/payments/pix` | POST · 13 | extensão comum | `src/app/api/payments/pix/route.ts` |
| `/api/payments/pix-withdrawals` | GET · 5, POST · 9 | extensão comum | `src/app/api/payments/pix-withdrawals/route.ts` |
| `/api/payments/pix-withdrawals/[id]` | GET · 7 | extensão comum | `src/app/api/payments/pix-withdrawals/[id]/route.ts` |
| `/api/payments/pix-withdrawals/batches` | GET · 8, POST · 14 | extensão comum | `src/app/api/payments/pix-withdrawals/batches/route.ts` |
| `/api/payments/pix-withdrawals/batches/[id]` | GET · 7 | extensão comum | `src/app/api/payments/pix-withdrawals/batches/[id]/route.ts` |
| `/api/payments/pix-withdrawals/batches/passkey-options` | POST · 6 | extensão comum | `src/app/api/payments/pix-withdrawals/batches/passkey-options/route.ts` |
| `/api/payments/pix-withdrawals/options` | GET · 5 | extensão comum | `src/app/api/payments/pix-withdrawals/options/route.ts` |
| `/api/payments/pix-withdrawals/passkey-options` | POST · 5 | extensão comum | `src/app/api/payments/pix-withdrawals/passkey-options/route.ts` |
| `/api/payments/pix/[...charge]` | GET · 6, POST · 20 | extensão comum | `src/app/api/payments/pix/[...charge]/route.ts` |
| `/api/payments/pix/conditions` | GET · 5 | extensão comum | `src/app/api/payments/pix/conditions/route.ts` |
| `/api/public/checkout` | POST · 12 | extensão comum | `src/app/api/public/checkout/route.ts` |
| `/api/public/checkout/card` | POST · 11 | extensão comum | `src/app/api/public/checkout/card/route.ts` |
| `/api/public/checkout/start` | POST · 9 | extensão comum | `src/app/api/public/checkout/start/route.ts` |
| `/api/public/receipt` | POST · 10 | extensão comum | `src/app/api/public/receipt/route.ts` |
| `/api/push/device` | POST · 5 | extensão comum | `src/app/api/push/device/route.ts` |
| `/api/push/test` | POST · 6 | extensão comum | `src/app/api/push/test/route.ts` |
| `/checkout/retorno` | GET · 7 | extensão comum | `src/app/checkout/retorno/route.ts` |

## Frontend · declarações complementares

- Diretivas `use server` encontradas por AST nos arquivos pesquisados — nenhuma nesta extração. Confirme importações, variantes e futuras adições durante a auditoria.
- Entradas de metadados com convenção de roteamento — `src/app/manifest.ts`
- Confira também `public/`, cabeçalhos, cache no Next, service worker, layouts, páginas de erro e recursos que carregam fora dos arquivos de página.

### Pontos de despacho a expandir

| Superfície | Fonte para confirmar os caminhos aceitos |
|---|---|
| Painel do lojista | `src/app/(panel)/[...section]/page.live.tsx`, `src/components/layout/panel-sections.ts` e `src/features/transactions/transaction-presentation.ts`. Examine `/pix/receber`, `/pix/saque-direto`, `/pix/saques-em-lote`, `/pix/saques-em-lote/novo`, `/conta`, `/preferencias`, `/mais`, `/ajuda` e os ramos de movimentações, busca, detalhe e comprovantes. Confirme a precedência das páginas dedicadas. |
| Superadmin | `src/app/admin/[[...section]]/page.live.tsx`. Expanda pendências, abertura de contas, empresas e edição, contas, contas bolsão, operações, contestações, cobranças, equipe, redirects de compatibilidade e prévias restritas a dev. |
| Auth e integrações | `src/app/api/auth/[...action]` e `src/app/api/integrations/`. Leia os mapas de ações, segurança de API, chaves, logs, aprovações e webhooks. Verifique encaminhamento, verbos, autenticação e regras de ambiente. |
| Pagamentos e lojista | Catch-alls sob `src/app/api/payments/`, `src/app/api/dashboard/expenses/` e `src/app/api/merchant/team/`. Cruze consulta de cobrança, QR Code, reconciliação, simulação e as operações aceitas por cada handler. |
| APIs do superadmin | Catch-alls sob `src/app/api/admin/` para abertura de contas, contas operacionais, empresas, carteiras live e sandbox, equipe e usuários de clientes. Expanda apenas os ramos presentes em cada handler. |

## Backend · rotas declaradas no NestJS

| Método | Caminho | Metadados relevantes declarados | Arquivo e linha | Handler |
|---|---|---|---|---|
| `GET` | `/` | `Public` | `src/modules/health/presentation/http/health.controller.ts:13` | `HealthController.getHello` |
| `GET` | `/account-opening` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/admin/admin-account-openings.controller.ts:128` | `OwnerAccountOpeningController.status` |
| `GET` | `/account-opening/application` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/admin/admin-account-openings.controller.ts:106` | `OwnerAccountOpeningController.application` |
| `POST` | `/account-opening/application` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/admin/admin-account-openings.controller.ts:111` | `OwnerAccountOpeningController.saveApplication` |
| `POST` | `/account-opening/documents/:side` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/admin/account-opening-documents.controller.ts:77` | `OwnerAccountOpeningDocumentsController.upload` |
| `POST` | `/account-opening/documents/capture/claim` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/admin/account-opening-document-capture.controller.ts:41` | `AccountOpeningDocumentCaptureController.claim` |
| `POST` | `/account-opening/documents/capture/start` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/admin/account-opening-document-capture.controller.ts:35` | `AccountOpeningDocumentCaptureController.start` |
| `GET` | `/account-opening/documents/capture/status` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/admin/account-opening-document-capture.controller.ts:46` | `AccountOpeningDocumentCaptureController.status` |
| `POST` | `/account-opening/documents/capture/upload/:side` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/admin/account-opening-document-capture.controller.ts:51` | `AccountOpeningDocumentCaptureController.upload` |
| `GET` | `/account-opening/lookups/company` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/admin/admin-account-openings.controller.ts:116` | `OwnerAccountOpeningController.company` |
| `GET` | `/account-opening/lookups/postal-code` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/admin/admin-account-openings.controller.ts:122` | `OwnerAccountOpeningController.address` |
| `POST` | `/account-opening/resubmit` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/admin/admin-account-openings.controller.ts:133` | `OwnerAccountOpeningController.resubmit` |
| `GET` | `/admin/account-openings` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.openings.read')` | `src/modules/admin/admin-account-openings.controller.ts:64` | `AdminAccountOpeningsController.list` |
| `GET` | `/admin/account-openings/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.openings.read')` | `src/modules/admin/admin-account-openings.controller.ts:69` | `AdminAccountOpeningsController.detail` |
| `POST` | `/admin/account-openings/:id/approve` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.openings.read')`, `AdminPermissions('admin.openings.decide')` | `src/modules/admin/admin-account-openings.controller.ts:91` | `AdminAccountOpeningsController.approve` |
| `POST` | `/admin/account-openings/:id/approve/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.openings.read')`, `AdminPermissions('admin.openings.decide')` | `src/modules/admin/admin-account-openings.controller.ts:85` | `AdminAccountOpeningsController.approvalOptions` |
| `POST` | `/admin/account-openings/:id/review` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.openings.read')` | `src/modules/admin/admin-account-openings.controller.ts:74` | `AdminAccountOpeningsController.review` |
| `POST` | `/admin/account-openings/:id/review/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.openings.read')`, `AdminPermissions('admin.openings.decide')` | `src/modules/admin/admin-account-openings.controller.ts:79` | `AdminAccountOpeningsController.reviewOptions` |
| `GET` | `/admin/account-openings/:ownerId/documents/:documentId` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.openings.read')` | `src/modules/admin/account-opening-documents.controller.ts:94` | `AdminAccountOpeningDocumentsController.image` |
| `POST` | `/admin/account-openings/:ownerId/documents/:documentId/replacement` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.openings.read')`, `AdminPermissions('admin.openings.review')` | `src/modules/admin/account-opening-documents.controller.ts:111` | `AdminAccountOpeningDocumentsController.replace` |
| `POST` | `/admin/account-openings/:ownerId/documents/verify` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.openings.read')`, `AdminPermissions('admin.openings.review')` | `src/modules/admin/account-opening-documents.controller.ts:104` | `AdminAccountOpeningDocumentsController.verify` |
| `GET` | `/admin/approval-rules` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')` | `src/modules/admin/admin-approval-rules.controller.ts:31` | `AdminApprovalRulesController.list` |
| `GET` | `/admin/audit` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.audit.read')` | `src/modules/admin/admin-audit.controller.ts:39` | `AdminAuditController.list` |
| `GET` | `/admin/audit/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.audit.read')` | `src/modules/admin/admin-audit.controller.ts:44` | `AdminAuditController.detail` |
| `GET` | `/admin/client-users` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.users.read')` | `src/modules/admin/admin-client-users.controller.ts:52` | `AdminClientUsersController.list` |
| `GET` | `/admin/client-users/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.users.read')` | `src/modules/admin/admin-client-users.controller.ts:57` | `AdminClientUsersController.detail` |
| `POST` | `/admin/client-users/:id/close` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.users.read')`, `AdminPermissions('admin.users.close')` | `src/modules/admin/admin-client-users.controller.ts:83` | `AdminClientUsersController.closeAccount` |
| `POST` | `/admin/client-users/:id/close/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.users.read')`, `AdminPermissions('admin.users.close')` | `src/modules/admin/admin-client-users.controller.ts:76` | `AdminClientUsersController.closeOptions` |
| `POST` | `/admin/client-users/:id/delete` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.users.read')`, `AdminPermissions('admin.users.close')` | `src/modules/admin/admin-client-users.controller.ts:69` | `AdminClientUsersController.deleteAccount` |
| `POST` | `/admin/client-users/:id/delete/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.users.read')`, `AdminPermissions('admin.users.close')` | `src/modules/admin/admin-client-users.controller.ts:62` | `AdminClientUsersController.deleteOptions` |
| `GET` | `/admin/companies` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.companies.read')` | `src/modules/admin/admin-companies.controller.ts:97` | `AdminCompaniesController.list` |
| `GET` | `/admin/companies/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.companies.read')` | `src/modules/admin/admin-companies.controller.ts:102` | `AdminCompaniesController.detail` |
| `GET` | `/admin/companies/:id/audit` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.companies.read')`, `AdminPermissions('admin.companies.read', 'admin.audit.read')` | `src/modules/admin/admin-companies.controller.ts:141` | `AdminCompaniesController.audit` |
| `POST` | `/admin/companies/:id/change` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.companies.read')` | `src/modules/admin/admin-companies.controller.ts:152` | `AdminCompaniesController.change` |
| `POST` | `/admin/companies/:id/change/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.companies.read')` | `src/modules/admin/admin-companies.controller.ts:147` | `AdminCompaniesController.options` |
| `POST` | `/admin/companies/:id/close` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.companies.read')`, `AdminPermissions('admin.companies.close')` | `src/modules/admin/admin-companies.controller.ts:114` | `AdminCompaniesController.close` |
| `POST` | `/admin/companies/:id/close/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.companies.read')`, `AdminPermissions('admin.companies.close')` | `src/modules/admin/admin-companies.controller.ts:107` | `AdminCompaniesController.closeOptions` |
| `POST` | `/admin/companies/:id/delete` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.companies.read')`, `AdminPermissions('admin.companies.close')` | `src/modules/admin/admin-companies.controller.ts:128` | `AdminCompaniesController.delete` |
| `POST` | `/admin/companies/:id/delete/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.companies.read')`, `AdminPermissions('admin.companies.close')` | `src/modules/admin/admin-companies.controller.ts:121` | `AdminCompaniesController.deleteOptions` |
| `GET` | `/admin/companies/:id/operations` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.companies.read')`, `DevelopmentOnly` | `src/modules/admin/admin-companies.controller.ts:135` | `AdminCompaniesController.operations` |
| `GET` | `/admin/companies/:id/pix-pricing` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.pricing.global')`, `AdminPermissions('admin.pricing.company')` | `src/modules/admin/admin-pix-pricing.controller.ts:62` | `AdminPixPricingController.company` |
| `POST` | `/admin/companies/:id/pix-pricing` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.pricing.global')`, `AdminPermissions('admin.pricing.company')` | `src/modules/admin/admin-pix-pricing.controller.ts:76` | `AdminPixPricingController.saveCompany` |
| `POST` | `/admin/companies/:id/pix-pricing/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.pricing.global')`, `AdminPermissions('admin.pricing.company')` | `src/modules/admin/admin-pix-pricing.controller.ts:69` | `AdminPixPricingController.companyOptions` |
| `POST` | `/admin/companies/:id/support` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.support.enter')` | `src/modules/admin/admin-account-support.controller.ts:37` | `AdminAccountSupportController.start` |
| `POST` | `/admin/companies/:id/support/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.support.enter')` | `src/modules/admin/admin-account-support.controller.ts:31` | `AdminAccountSupportController.options` |
| `GET` | `/admin/dashboard` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.dashboard.read')` | `src/modules/admin/admin-dashboard.controller.ts:33` | `AdminDashboardController.overview` |
| `GET` | `/admin/financial-reports` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.reports.read')`, `AdminPermissions('admin.reports.export')` | `src/modules/admin/admin-reports.controller.ts:58` | `AdminReportsController.history` |
| `POST` | `/admin/financial-reports` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.reports.read')`, `AdminPermissions('admin.reports.export')` | `src/modules/admin/admin-reports.controller.ts:70` | `AdminReportsController.issue` |
| `GET` | `/admin/financial-reports/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.reports.read')`, `AdminPermissions('admin.reports.export')` | `src/modules/admin/admin-reports.controller.ts:64` | `AdminReportsController.file` |
| `GET` | `/admin/financial-reports/preview` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.reports.read')` | `src/modules/admin/admin-reports.controller.ts:53` | `AdminReportsController.preview` |
| `GET` | `/admin/global-statement` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.movements.read')` | `src/modules/admin/admin-global-statement.controller.ts:42` | `AdminGlobalStatementController.list` |
| `POST` | `/admin/global-statement/export` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.movements.read')`, `AdminPermissions('admin.movements.export')` | `src/modules/admin/admin-global-statement.controller.ts:50` | `AdminGlobalStatementController.export` |
| `GET` | `/admin/live-pool-accounts` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:198` | `AdminLivePoolAccountsController.list` |
| `POST` | `/admin/live-pool-accounts` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.register')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:252` | `AdminLivePoolAccountsController.register` |
| `POST` | `/admin/live-pool-accounts/:id/close` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.close')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:222` | `AdminLivePoolAccountsController.close` |
| `POST` | `/admin/live-pool-accounts/:id/close/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.close')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:215` | `AdminLivePoolAccountsController.closeOptions` |
| `POST` | `/admin/live-pool-accounts/:id/delete` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.delete')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:238` | `AdminLivePoolAccountsController.delete` |
| `POST` | `/admin/live-pool-accounts/:id/delete/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.delete')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:230` | `AdminLivePoolAccountsController.deleteOptions` |
| `POST` | `/admin/live-pool-accounts/:id/key` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.rotate')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:265` | `AdminLivePoolAccountsController.rotate` |
| `POST` | `/admin/live-pool-accounts/:id/key/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.rotate')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:258` | `AdminLivePoolAccountsController.rotationOptions` |
| `POST` | `/admin/live-pool-accounts/controls` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.configure')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:284` | `AdminLivePoolAccountsController.walletApply` |
| `GET` | `/admin/live-pool-accounts/controls/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.configure')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:272` | `AdminLivePoolAccountsController.wallet` |
| `POST` | `/admin/live-pool-accounts/controls/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.configure')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:278` | `AdminLivePoolAccountsController.walletOptions` |
| `GET` | `/admin/live-pool-accounts/eligible` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:307` | `AdminLivePoolAccountsController.eligible` |
| `POST` | `/admin/live-pool-accounts/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.register')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:246` | `AdminLivePoolAccountsController.options` |
| `GET` | `/admin/live-pool-accounts/owners` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:302` | `AdminLivePoolAccountsController.owners` |
| `GET` | `/admin/live-pool-accounts/positions` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:203` | `AdminLivePoolAccountsController.listPositions` |
| `POST` | `/admin/live-pool-accounts/positions/:id/refresh` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.refresh')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:208` | `AdminLivePoolAccountsController.refreshPosition` |
| `POST` | `/admin/live-pool-accounts/routing` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.route')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:323` | `AdminLivePoolAccountsController.routeApply` |
| `GET` | `/admin/live-pool-accounts/routing/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:312` | `AdminLivePoolAccountsController.route` |
| `POST` | `/admin/live-pool-accounts/routing/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.route')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:317` | `AdminLivePoolAccountsController.routeOptions` |
| `POST` | `/admin/live-pool-accounts/wallet-routing` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.configure')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:296` | `AdminLivePoolAccountsController.walletRoutingApply` |
| `POST` | `/admin/live-pool-accounts/wallet-routing/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.configure')` | `src/modules/admin/admin-live-pool-accounts.controller.ts:290` | `AdminLivePoolAccountsController.walletRoutingOptions` |
| `GET` | `/admin/notifications` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.pending.read')` | `src/modules/admin/admin-pending.controller.ts:54` | `AdminPendingController.notifications` |
| `POST` | `/admin/notifications/read` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.pending.read')` | `src/modules/admin/admin-pending.controller.ts:59` | `AdminPendingController.markRead` |
| `GET` | `/admin/operational-accounts` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')` | `src/modules/admin/admin-operational-accounts.controller.ts:59` | `AdminOperationalAccountsController.list` |
| `GET` | `/admin/operational-accounts/:id` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')` | `src/modules/admin/admin-operational-accounts.controller.ts:69` | `AdminOperationalAccountsController.detail` |
| `GET` | `/admin/operational-accounts/:id/audit` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')` | `src/modules/admin/admin-operational-accounts.controller.ts:84` | `AdminOperationalAccountsController.audit` |
| `GET` | `/admin/operational-accounts/:id/keys` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')` | `src/modules/admin/admin-operational-accounts.controller.ts:79` | `AdminOperationalAccountsController.keys` |
| `GET` | `/admin/operational-accounts/:id/operations` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')` | `src/modules/admin/admin-operational-accounts.controller.ts:74` | `AdminOperationalAccountsController.operations` |
| `POST` | `/admin/operational-accounts/:id/refresh` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.refresh')` | `src/modules/admin/admin-operational-accounts.controller.ts:101` | `AdminOperationalAccountsController.refresh` |
| `POST` | `/admin/operational-accounts/:id/status` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.configure')` | `src/modules/admin/admin-operational-accounts.controller.ts:95` | `AdminOperationalAccountsController.change` |
| `POST` | `/admin/operational-accounts/:id/status/options` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.configure')` | `src/modules/admin/admin-operational-accounts.controller.ts:89` | `AdminOperationalAccountsController.options` |
| `GET` | `/admin/operational-accounts/positions` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')` | `src/modules/admin/admin-operational-accounts.controller.ts:64` | `AdminOperationalAccountsController.positions` |
| `GET` | `/admin/payment-providers` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')` | `src/modules/admin/admin-payment-providers.controller.ts:43` | `AdminPaymentProvidersController.list` |
| `POST` | `/admin/payment-providers` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.register')` | `src/modules/admin/admin-payment-providers.controller.ts:54` | `AdminPaymentProvidersController.register` |
| `POST` | `/admin/payment-providers/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.register')` | `src/modules/admin/admin-payment-providers.controller.ts:48` | `AdminPaymentProvidersController.options` |
| `GET` | `/admin/pending` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.pending.read')` | `src/modules/admin/admin-pending.controller.ts:44` | `AdminPendingController.list` |
| `GET` | `/admin/pending/item` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.pending.read')` | `src/modules/admin/admin-pending.controller.ts:49` | `AdminPendingController.item` |
| `GET` | `/admin/pix-charges` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.movements.read')` | `src/modules/admin/admin-pix-charges.controller.ts:43` | `AdminPixChargesController.list` |
| `GET` | `/admin/pix-charges/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.movements.read')` | `src/modules/admin/admin-pix-charges.controller.ts:51` | `AdminPixChargesController.detail` |
| `GET` | `/admin/pix-charges/:id/qr-code` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.movements.read')`, `DevelopmentOnly` | `src/modules/admin/admin-pix-charges.controller.ts:56` | `AdminPixChargesController.qrCode` |
| `GET` | `/admin/pix-fees` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.fees.read')` | `src/modules/admin/admin-pix-fees.controller.ts:32` | `AdminPixFeesController.list` |
| `GET` | `/admin/pix-fees/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.fees.read')` | `src/modules/admin/admin-pix-fees.controller.ts:37` | `AdminPixFeesController.detail` |
| `POST` | `/admin/pix-fees/:id/refresh` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.fees.read')`, `AdminPermissions('admin.fees.refresh')` | `src/modules/admin/admin-pix-fees.controller.ts:42` | `AdminPixFeesController.refresh` |
| `GET` | `/admin/pix-med` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.med.read')` | `src/modules/admin/admin-pix-med.controller.ts:106` | `AdminPixMedController.list` |
| `POST` | `/admin/pix-med` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.med.read')`, `AdminPermissions('admin.med.review')` | `src/modules/admin/admin-pix-med.controller.ts:126` | `AdminPixMedController.register` |
| `GET` | `/admin/pix-med/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.med.read')` | `src/modules/admin/admin-pix-med.controller.ts:121` | `AdminPixMedController.detail` |
| `POST` | `/admin/pix-med/:id/review` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.med.read')`, `AdminPermissions('admin.med.review')` | `src/modules/admin/admin-pix-med.controller.ts:132` | `AdminPixMedController.review` |
| `POST` | `/admin/pix-med/:id/sync` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.med.read')`, `AdminPermissions('admin.med.review')` | `src/modules/admin/admin-pix-med.controller.ts:138` | `AdminPixMedController.sync` |
| `GET` | `/admin/pix-med/filter-options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.med.read')` | `src/modules/admin/admin-pix-med.controller.ts:113` | `AdminPixMedController.filterOptions` |
| `GET` | `/admin/pix-transactions` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.movements.read')` | `src/modules/admin/admin-pix-transactions.controller.ts:56` | `AdminPixTransactionsController.list` |
| `GET` | `/admin/pix-transactions/:kind/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.movements.read')` | `src/modules/admin/admin-pix-transactions.controller.ts:78` | `AdminPixTransactionsController.detail` |
| `POST` | `/admin/pix-transactions/export` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.movements.read')`, `AdminPermissions('admin.movements.export')` | `src/modules/admin/admin-pix-transactions.controller.ts:64` | `AdminPixTransactionsController.export` |
| `GET` | `/admin/pix-transactions/filter-options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.movements.read')` | `src/modules/admin/admin-pix-transactions.controller.ts:73` | `AdminPixTransactionsController.filterOptions` |
| `GET` | `/admin/pix-withdrawal-batches` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.batches.read')` | `src/modules/admin/admin-withdrawal-batches.controller.ts:43` | `AdminWithdrawalBatchesController.list` |
| `GET` | `/admin/pix-withdrawal-batches/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.batches.read')` | `src/modules/admin/admin-withdrawal-batches.controller.ts:50` | `AdminWithdrawalBatchesController.detail` |
| `GET` | `/admin/pool-accounts` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')` | `src/modules/admin/admin-pool-accounts.controller.ts:215` | `AdminPoolAccountsController.list` |
| `POST` | `/admin/pool-accounts` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.register')`, `DevelopmentOnly` | `src/modules/admin/admin-pool-accounts.controller.ts:236` | `AdminPoolAccountsController.register` |
| `POST` | `/admin/pool-accounts/:id/pagbank-payout` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.configure')`, `DevelopmentOnly` | `src/modules/admin/admin-pool-accounts.controller.ts:289` | `AdminPoolAccountsController.pagBankPayout` |
| `POST` | `/admin/pool-accounts/:id/pagbank-payout/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.configure')`, `DevelopmentOnly` | `src/modules/admin/admin-pool-accounts.controller.ts:282` | `AdminPoolAccountsController.pagBankPayoutOptions` |
| `POST` | `/admin/pool-accounts/:id/routing-config` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.configure')`, `DevelopmentOnly` | `src/modules/admin/admin-pool-accounts.controller.ts:261` | `AdminPoolAccountsController.setPoolRoutingConfig` |
| `POST` | `/admin/pool-accounts/:id/routing-config/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.configure')`, `DevelopmentOnly` | `src/modules/admin/admin-pool-accounts.controller.ts:254` | `AdminPoolAccountsController.poolRoutingConfigOptions` |
| `POST` | `/admin/pool-accounts/:id/status` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.configure')`, `DevelopmentOnly` | `src/modules/admin/admin-pool-accounts.controller.ts:248` | `AdminPoolAccountsController.status` |
| `POST` | `/admin/pool-accounts/:id/status/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.configure')`, `DevelopmentOnly` | `src/modules/admin/admin-pool-accounts.controller.ts:242` | `AdminPoolAccountsController.statusOptions` |
| `POST` | `/admin/pool-accounts/:id/webhook-secret` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.configure')`, `DevelopmentOnly` | `src/modules/admin/admin-pool-accounts.controller.ts:275` | `AdminPoolAccountsController.webhookSecret` |
| `POST` | `/admin/pool-accounts/:id/webhook-secret/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.configure')`, `DevelopmentOnly` | `src/modules/admin/admin-pool-accounts.controller.ts:268` | `AdminPoolAccountsController.webhookSecretOptions` |
| `GET` | `/admin/pool-accounts/eligible` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')` | `src/modules/admin/admin-pool-accounts.controller.ts:220` | `AdminPoolAccountsController.eligible` |
| `POST` | `/admin/pool-accounts/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.register')`, `DevelopmentOnly` | `src/modules/admin/admin-pool-accounts.controller.ts:230` | `AdminPoolAccountsController.registerOptions` |
| `GET` | `/admin/pool-accounts/owners` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')` | `src/modules/admin/admin-pool-accounts.controller.ts:225` | `AdminPoolAccountsController.owners` |
| `POST` | `/admin/pool-accounts/owners/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.route')`, `DevelopmentOnly` | `src/modules/admin/admin-pool-accounts.controller.ts:302` | `AdminPoolAccountsController.routing` |
| `POST` | `/admin/pool-accounts/owners/:id/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.read')`, `AdminPermissions('admin.wallets.route')`, `DevelopmentOnly` | `src/modules/admin/admin-pool-accounts.controller.ts:296` | `AdminPoolAccountsController.routingOptions` |
| `GET` | `/admin/preferences` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.preferences.self')` | `src/modules/admin/admin-preferences.controller.ts:47` | `AdminPreferencesController.read` |
| `POST` | `/admin/preferences` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.preferences.self')` | `src/modules/admin/admin-preferences.controller.ts:52` | `AdminPreferencesController.save` |
| `GET` | `/admin/preferences/checkout-pricing` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.pricing.global')` | `src/modules/admin/admin-checkout-pricing.controller.ts:33` | `AdminCheckoutPricingController.read` |
| `POST` | `/admin/preferences/checkout-pricing` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.pricing.global')` | `src/modules/admin/admin-checkout-pricing.controller.ts:43` | `AdminCheckoutPricingController.save` |
| `POST` | `/admin/preferences/checkout-pricing/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.pricing.global')` | `src/modules/admin/admin-checkout-pricing.controller.ts:38` | `AdminCheckoutPricingController.options` |
| `GET` | `/admin/preferences/pix-pricing` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.pricing.global')` | `src/modules/admin/admin-pix-pricing.controller.ts:45` | `AdminPixPricingController.defaults` |
| `POST` | `/admin/preferences/pix-pricing` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.pricing.global')` | `src/modules/admin/admin-pix-pricing.controller.ts:56` | `AdminPixPricingController.saveDefaults` |
| `POST` | `/admin/preferences/pix-pricing/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.pricing.global')` | `src/modules/admin/admin-pix-pricing.controller.ts:50` | `AdminPixPricingController.defaultOptions` |
| `POST` | `/admin/support/:id/activity` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.support.enter')` | `src/modules/admin/admin-account-support.controller.ts:54` | `AdminAccountSupportController.activity` |
| `POST` | `/admin/support/:id/end` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.support.enter')` | `src/modules/admin/admin-account-support.controller.ts:59` | `AdminAccountSupportController.end` |
| `GET` | `/admin/support/:id/overview` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.support.enter')` | `src/modules/admin/admin-account-support.controller.ts:49` | `AdminAccountSupportController.overview` |
| `GET` | `/admin/support/:id/status` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.support.enter')` | `src/modules/admin/admin-account-support.controller.ts:43` | `AdminAccountSupportController.status` |
| `GET` | `/admin/team` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.team.read')` | `src/modules/admin/admin-team.controller.ts:93` | `AdminTeamController.list` |
| `GET` | `/admin/team/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.team.read')` | `src/modules/admin/admin-team.controller.ts:108` | `AdminTeamController.detail` |
| `POST` | `/admin/team/:id/change` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.team.read')`, `AdminPermissions('admin.team.manage')` | `src/modules/admin/admin-team.controller.ts:144` | `AdminTeamController.change` |
| `POST` | `/admin/team/:id/change/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.team.read')`, `AdminPermissions('admin.team.manage')` | `src/modules/admin/admin-team.controller.ts:138` | `AdminTeamController.options` |
| `POST` | `/admin/team/:id/invitation` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.team.read')`, `AdminPermissions('admin.team.manage')` | `src/modules/admin/admin-team.controller.ts:131` | `AdminTeamController.changeInvitation` |
| `POST` | `/admin/team/:id/invitation/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.team.read')`, `AdminPermissions('admin.team.manage')` | `src/modules/admin/admin-team.controller.ts:125` | `AdminTeamController.invitationOptions` |
| `GET` | `/admin/team/access-options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.team.read')`, `AdminPermissions('admin.team.manage')` | `src/modules/admin/admin-team.controller.ts:98` | `AdminTeamController.accessOptions` |
| `POST` | `/admin/team/invite` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.team.read')`, `AdminPermissions('admin.team.manage')` | `src/modules/admin/admin-team.controller.ts:119` | `AdminTeamController.invite` |
| `POST` | `/admin/team/invite/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.team.read')`, `AdminPermissions('admin.team.manage')` | `src/modules/admin/admin-team.controller.ts:113` | `AdminTeamController.inviteOptions` |
| `GET` | `/admin/webhooks` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.webhooks.read')` | `src/modules/admin/admin-webhooks.controller.ts:38` | `AdminWebhooksController.list` |
| `GET` | `/admin/webhooks/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.webhooks.read')` | `src/modules/admin/admin-webhooks.controller.ts:43` | `AdminWebhooksController.history` |
| `GET` | `/admin/webhooks/:id/deliveries/:deliveryId` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.webhooks.read')` | `src/modules/admin/admin-webhooks.controller.ts:48` | `AdminWebhooksController.delivery` |
| `GET` | `/admin/withdrawal-approvals` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.approvals.read')` | `src/modules/admin/admin-withdrawal-approvals.controller.ts:37` | `AdminWithdrawalApprovalsController.list` |
| `GET` | `/admin/withdrawal-approvals/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.approvals.read')` | `src/modules/admin/admin-withdrawal-approvals.controller.ts:42` | `AdminWithdrawalApprovalsController.detail` |
| `POST` | `/auth/2fa/disable` | Verificar guards e políticas aplicáveis | `src/modules/auth/presentation/http/controllers/auth.controller.ts:254` | `AuthController.disable2FA` |
| `POST` | `/auth/2fa/setup` | Verificar guards e políticas aplicáveis | `src/modules/auth/presentation/http/controllers/auth.controller.ts:224` | `AuthController.setup2FA` |
| `POST` | `/auth/2fa/verify` | Verificar guards e políticas aplicáveis | `src/modules/auth/presentation/http/controllers/auth.controller.ts:239` | `AuthController.verify2FA` |
| `POST` | `/auth/email-verification/correct` | `UseAuthMode(AuthMode.SESSION)` | `src/modules/auth/presentation/http/controllers/registration-email.controller.ts:41` | `RegistrationEmailController.correct` |
| `POST` | `/auth/email-verification/request` | `UseAuthMode(AuthMode.SESSION)` | `src/modules/auth/presentation/http/controllers/registration-email.controller.ts:27` | `RegistrationEmailController.request` |
| `POST` | `/auth/email-verification/verify` | `UseAuthMode(AuthMode.SESSION)` | `src/modules/auth/presentation/http/controllers/registration-email.controller.ts:34` | `RegistrationEmailController.verify` |
| `POST` | `/auth/forgot-password` | `Public` | `src/modules/auth/presentation/http/controllers/auth.controller.ts:177` | `AuthController.forgotPassword` |
| `POST` | `/auth/login` | `Public` | `src/modules/auth/presentation/http/controllers/auth.controller.ts:72` | `AuthController.login` |
| `POST` | `/auth/login/2fa` | `Public` | `src/modules/auth/presentation/http/controllers/auth.controller.ts:85` | `AuthController.finishTwoFactorLogin` |
| `POST` | `/auth/logout` | `Public` | `src/modules/auth/presentation/http/controllers/auth.controller.ts:110` | `AuthController.logout` |
| `POST` | `/auth/logout-all` | Verificar guards e políticas aplicáveis | `src/modules/auth/presentation/http/controllers/auth.controller.ts:121` | `AuthController.logoutAll` |
| `GET` | `/auth/me` | Verificar guards e políticas aplicáveis | `src/modules/auth/presentation/http/controllers/auth.controller.ts:267` | `AuthController.getProfile` |
| `POST` | `/auth/passkeys/credentials` | Verificar guards e políticas aplicáveis | `src/modules/auth/presentation/http/controllers/session-access.controller.ts:65` | `SessionAccessController.credentials` |
| `POST` | `/auth/passkeys/login` | `Public` | `src/modules/auth/presentation/http/controllers/session-access.controller.ts:47` | `SessionAccessController.loginWithPasskey` |
| `POST` | `/auth/passkeys/login/options` | `Public` | `src/modules/auth/presentation/http/controllers/session-access.controller.ts:38` | `SessionAccessController.loginOptions` |
| `POST` | `/auth/passkeys/register` | `RequireRecentAuth` | `src/modules/auth/presentation/http/controllers/session-access.controller.ts:91` | `SessionAccessController.register` |
| `POST` | `/auth/passkeys/register/options` | `RequireRecentAuth` | `src/modules/auth/presentation/http/controllers/session-access.controller.ts:81` | `SessionAccessController.registrationOptions` |
| `POST` | `/auth/passkeys/replace` | `RequireRecentAuth` | `src/modules/auth/presentation/http/controllers/session-access.controller.ts:110` | `SessionAccessController.replace` |
| `POST` | `/auth/passkeys/replace/options` | `RequireRecentAuth` | `src/modules/auth/presentation/http/controllers/session-access.controller.ts:100` | `SessionAccessController.replaceOptions` |
| `POST` | `/auth/passkeys/security/options` | Verificar guards e políticas aplicáveis | `src/modules/auth/presentation/http/controllers/session-access.controller.ts:56` | `SessionAccessController.securityOptions` |
| `POST` | `/auth/passkeys/test` | Verificar guards e políticas aplicáveis | `src/modules/auth/presentation/http/controllers/session-access.controller.ts:73` | `SessionAccessController.test` |
| `POST` | `/auth/passkeys/unlock` | `Public` | `src/modules/auth/presentation/http/controllers/session-access.controller.ts:128` | `SessionAccessController.unlockWithPasskey` |
| `POST` | `/auth/passkeys/unlock/options` | `Public` | `src/modules/auth/presentation/http/controllers/session-access.controller.ts:120` | `SessionAccessController.authenticationOptions` |
| `POST` | `/auth/password-change/complete` | `UseAuthMode(AuthMode.SESSION)` | `src/modules/auth/presentation/http/controllers/account-password-change.controller.ts:43` | `AccountPasswordChangeController.complete` |
| `POST` | `/auth/password-change/request` | `UseAuthMode(AuthMode.SESSION)` | `src/modules/auth/presentation/http/controllers/account-password-change.controller.ts:29` | `AccountPasswordChangeController.request` |
| `POST` | `/auth/password-change/verify` | `UseAuthMode(AuthMode.SESSION)` | `src/modules/auth/presentation/http/controllers/account-password-change.controller.ts:36` | `AccountPasswordChangeController.verify` |
| `GET` | `/auth/profile` | `UseAuthMode(AuthMode.SESSION)` | `src/modules/auth/presentation/http/controllers/account-profile.controller.ts:42` | `AccountProfileController.getDetails` |
| `POST` | `/auth/profile/phone` | `UseAuthMode(AuthMode.SESSION)` | `src/modules/auth/presentation/http/controllers/account-profile.controller.ts:59` | `AccountProfileController.updatePhone` |
| `POST` | `/auth/reauth` | Verificar guards e políticas aplicáveis | `src/modules/auth/presentation/http/controllers/auth.controller.ts:131` | `AuthController.reauth` |
| `POST` | `/auth/refresh` | `Public` | `src/modules/auth/presentation/http/controllers/auth.controller.ts:98` | `AuthController.refresh` |
| `POST` | `/auth/register` | `Public` | `src/modules/auth/presentation/http/controllers/auth.controller.ts:59` | `AuthController.register` |
| `POST` | `/auth/resend-verification` | Verificar guards e políticas aplicáveis | `src/modules/auth/presentation/http/controllers/auth.controller.ts:212` | `AuthController.resendVerification` |
| `POST` | `/auth/reset-password` | `Public` | `src/modules/auth/presentation/http/controllers/auth.controller.ts:189` | `AuthController.resetPassword` |
| `POST` | `/auth/session/activity` | Verificar guards e políticas aplicáveis | `src/modules/auth/presentation/http/controllers/session-access.controller.ts:28` | `SessionAccessController.activity` |
| `POST` | `/auth/session/status` | `Public` | `src/modules/auth/presentation/http/controllers/session-access.controller.ts:20` | `SessionAccessController.status` |
| `POST` | `/auth/session/unlock` | `Public` | `src/modules/auth/presentation/http/controllers/session-access.controller.ts:137` | `SessionAccessController.unlockWithPassword` |
| `GET` | `/auth/sessions` | Verificar guards e políticas aplicáveis | `src/modules/auth/presentation/http/controllers/auth.controller.ts:144` | `AuthController.getSessions` |
| `DELETE` | `/auth/sessions/:id` | Verificar guards e políticas aplicáveis | `src/modules/auth/presentation/http/controllers/auth.controller.ts:164` | `AuthController.revokeSession` |
| `POST` | `/auth/verify-email` | `Public` | `src/modules/auth/presentation/http/controllers/auth.controller.ts:201` | `AuthController.verifyEmail` |
| `POST` | `/checkout/card` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/checkout/checkout.controller.ts:165` | `PublicCheckoutController.startCard` |
| `POST` | `/checkout/resolve` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/checkout/checkout.controller.ts:154` | `PublicCheckoutController.resolve` |
| `POST` | `/checkout/start` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/checkout/checkout.controller.ts:159` | `PublicCheckoutController.start` |
| `GET` | `/dashboard/expenses` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/dashboard/dashboard.controller.ts:103` | `DashboardController.expenseSummary` |
| `GET` | `/dashboard/expenses/items` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/dashboard/dashboard.controller.ts:109` | `DashboardController.expenseList` |
| `PATCH` | `/dashboard/expenses/items/:reference` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/dashboard/dashboard.controller.ts:115` | `DashboardController.categorizeExpense` |
| `GET` | `/dashboard/indicators` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)`, `Roles(UserRoleEnum.MERCHANT, UserRoleEnum.OPERATOR, UserRoleEnum.AUDITOR)` | `src/modules/dashboard/dashboard.controller.ts:81` | `DashboardController.indicators` |
| `GET` | `/dashboard/operations/:reference` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/dashboard/dashboard.controller.ts:269` | `DashboardController.operation` |
| `GET` | `/dashboard/overview` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)`, `Roles(UserRoleEnum.MERCHANT, UserRoleEnum.OPERATOR, UserRoleEnum.AUDITOR)` | `src/modules/dashboard/dashboard.controller.ts:150` | `DashboardController.overview` |
| `GET` | `/dashboard/summary` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/dashboard/dashboard.controller.ts:125` | `DashboardController.summary` |
| `GET` | `/dashboard/transactions` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)`, `Roles(UserRoleEnum.MERCHANT, UserRoleEnum.OPERATOR, UserRoleEnum.AUDITOR)` | `src/modules/dashboard/dashboard.controller.ts:63` | `DashboardController.listTransactions` |
| `GET` | `/dashboard/transactions/:reference` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)`, `Roles(UserRoleEnum.MERCHANT, UserRoleEnum.OPERATOR, UserRoleEnum.AUDITOR)` | `src/modules/dashboard/dashboard.controller.ts:88` | `DashboardController.transaction` |
| `POST` | `/dashboard/transactions/:reference/receipt-share` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/dashboard/dashboard.controller.ts:95` | `DashboardController.shareReceipt` |
| `POST` | `/dashboard/transactions/export` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/dashboard/dashboard.controller.ts:73` | `DashboardController.exportTransactions` |
| `GET` | `/health` | `Public` | `src/modules/health/presentation/http/health.controller.ts:18` | `HealthController.check` |
| `GET` | `/integrations/:environment/api-keys` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/integrations.controller.ts:211` | `MerchantIntegrationsController.listKeys` |
| `POST` | `/integrations/:environment/api-keys` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/integrations.controller.ts:216` | `MerchantIntegrationsController.createKey` |
| `POST` | `/integrations/:environment/api-keys/:id/passkey-options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/integrations.controller.ts:238` | `MerchantIntegrationsController.changeOptions` |
| `POST` | `/integrations/:environment/api-keys/:id/status` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/integrations.controller.ts:227` | `MerchantIntegrationsController.changeKey` |
| `POST` | `/integrations/:environment/api-keys/passkey-options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/integrations.controller.ts:221` | `MerchantIntegrationsController.createOptions` |
| `GET` | `/integrations/:environment/api-security` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/integrations.controller.ts:188` | `MerchantIntegrationsController.apiSecurity` |
| `POST` | `/integrations/:environment/api-security` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/integrations.controller.ts:199` | `MerchantIntegrationsController.updateApiSecurity` |
| `POST` | `/integrations/:environment/api-security/passkey-options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/integrations.controller.ts:193` | `MerchantIntegrationsController.apiSecurityOptions` |
| `GET` | `/integrations/:environment/request-logs` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/integrations.controller.ts:205` | `MerchantIntegrationsController.requestLogs` |
| `GET` | `/integrations/:environment/status` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/integrations.controller.ts:182` | `MerchantIntegrationsController.status` |
| `GET` | `/integrations/:environment/webhooks` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/webhooks/integration-webhooks.controller.ts:117` | `IntegrationWebhooksController.list` |
| `GET` | `/integrations/:environment/webhooks/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/webhooks/integration-webhooks.controller.ts:136` | `IntegrationWebhooksController.get` |
| `POST` | `/integrations/:environment/webhooks/:id/verify` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/webhooks/integration-webhooks.controller.ts:154` | `IntegrationWebhooksController.verify` |
| `POST` | `/integrations/:environment/webhooks/actions` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/webhooks/integration-webhooks.controller.ts:148` | `IntegrationWebhooksController.action` |
| `GET` | `/integrations/:environment/webhooks/logs` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/webhooks/integration-webhooks.controller.ts:122` | `IntegrationWebhooksController.deliveries` |
| `GET` | `/integrations/:environment/webhooks/logs/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/webhooks/integration-webhooks.controller.ts:130` | `IntegrationWebhooksController.delivery` |
| `POST` | `/integrations/:environment/webhooks/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/webhooks/integration-webhooks.controller.ts:142` | `IntegrationWebhooksController.options` |
| `GET` | `/integrations/live/withdrawal-approvals` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:392` | `LiveWithdrawalApprovalsController.list` |
| `GET` | `/integrations/live/withdrawal-approvals/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:398` | `LiveWithdrawalApprovalsController.review` |
| `POST` | `/integrations/live/withdrawal-approvals/:id/actions` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:412` | `LiveWithdrawalApprovalsController.decide` |
| `POST` | `/integrations/live/withdrawal-approvals/:id/passkey-options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:404` | `LiveWithdrawalApprovalsController.options` |
| `GET` | `/integrations/sandbox/withdrawal-approvals` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:451` | `IntegrationWithdrawalApprovalsController.list` |
| `GET` | `/integrations/sandbox/withdrawal-approvals/:id` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:456` | `IntegrationWithdrawalApprovalsController.review` |
| `POST` | `/integrations/sandbox/withdrawal-approvals/:id/actions` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:468` | `IntegrationWithdrawalApprovalsController.decide` |
| `POST` | `/integrations/sandbox/withdrawal-approvals/:id/passkey-options` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:461` | `IntegrationWithdrawalApprovalsController.options` |
| `POST` | `/internal/integrations/sandbox/accounts` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.configure')`, `RequireRecentAuth` | `src/modules/integrations/integrations.controller.ts:129` | `ProvisionSandboxAccountController.connect` |
| `POST` | `/internal/integrations/sandbox/accounts/:ownerId/rotate-credential` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.configure')`, `RequireRecentAuth` | `src/modules/integrations/integrations.controller.ts:134` | `ProvisionSandboxAccountController.rotateCredential` |
| `POST` | `/internal/integrations/sandbox/accounts/:ownerId/rotate-webhook-token` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.configure')`, `RequireRecentAuth` | `src/modules/integrations/integrations.controller.ts:144` | `ProvisionSandboxAccountController.rotateWebhookToken` |
| `POST` | `/internal/integrations/sandbox/accounts/:ownerId/withdrawal-authorization/status` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.configure')`, `RequireRecentAuth` | `src/modules/integrations/integrations.controller.ts:156` | `ProvisionSandboxAccountController.withdrawalAuthorizationStatus` |
| `POST` | `/internal/integrations/sandbox/accounts/:ownerId/withdrawal-authorization/token` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.ADMIN)`, `AdminPermissions('admin.wallets.configure')`, `RequireRecentAuth` | `src/modules/integrations/integrations.controller.ts:150` | `ProvisionSandboxAccountController.withdrawalAuthorizationToken` |
| `POST` | `/merchant/checkout/charges/:id/link` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/checkout/checkout.controller.ts:143` | `MerchantCheckoutController.share` |
| `GET` | `/merchant/checkout/design` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/checkout/checkout.controller.ts:111` | `MerchantCheckoutController.design` |
| `POST` | `/merchant/checkout/design` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/checkout/checkout.controller.ts:121` | `MerchantCheckoutController.save` |
| `GET` | `/merchant/checkout/links` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/checkout/checkout.controller.ts:133` | `MerchantCheckoutController.listLinks` |
| `POST` | `/merchant/checkout/links` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/checkout/checkout.controller.ts:127` | `MerchantCheckoutController.createLink` |
| `GET` | `/merchant/checkout/links/:id/share` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/checkout/checkout.controller.ts:138` | `MerchantCheckoutController.shareLink` |
| `GET` | `/merchant/checkout/pricing` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/checkout/checkout.controller.ts:116` | `MerchantCheckoutController.pricing` |
| `GET` | `/merchant/notifications` | `UseAuthMode(AuthMode.SESSION)`, `Roles('MERCHANT')` | `src/modules/push/merchant-notifications.controller.ts:36` | `MerchantNotificationsController.list` |
| `POST` | `/merchant/notifications/read` | `UseAuthMode(AuthMode.SESSION)`, `Roles('MERCHANT')` | `src/modules/push/merchant-notifications.controller.ts:57` | `MerchantNotificationsController.read` |
| `GET` | `/merchant/team` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/merchant-team.controller.ts:54` | `MerchantTeamController.list` |
| `POST` | `/merchant/team` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/merchant-team.controller.ts:64` | `MerchantTeamController.apply` |
| `POST` | `/merchant/team/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/integrations/merchant-team.controller.ts:59` | `MerchantTeamController.options` |
| `POST` | `/payments` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/payment.controller.ts:45` | `PaymentController.create` |
| `GET` | `/payments/:id` | `DevelopmentOnly`, `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/payment.controller.ts:83` | `PaymentController.findById` |
| `POST` | `/payments/pix` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)`, `Roles(UserRoleEnum.MERCHANT, UserRoleEnum.OPERATOR)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:142` | `AsaasPixController.create` |
| `GET` | `/payments/pix-withdrawals` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:599` | `AsaasPixWithdrawalController.recent` |
| `POST` | `/payments/pix-withdrawals` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:670` | `AsaasPixWithdrawalController.create` |
| `GET` | `/payments/pix-withdrawals/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:661` | `AsaasPixWithdrawalController.get` |
| `GET` | `/payments/pix-withdrawals/batches` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:632` | `AsaasPixWithdrawalController.batches` |
| `POST` | `/payments/pix-withdrawals/batches` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:647` | `AsaasPixWithdrawalController.createBatch` |
| `GET` | `/payments/pix-withdrawals/batches/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:641` | `AsaasPixWithdrawalController.batch` |
| `POST` | `/payments/pix-withdrawals/batches/passkey-options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:622` | `AsaasPixWithdrawalController.batchPasskeyOptions` |
| `GET` | `/payments/pix-withdrawals/options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:605` | `AsaasPixWithdrawalController.options` |
| `POST` | `/payments/pix-withdrawals/passkey-options` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:611` | `AsaasPixWithdrawalController.passkeyOptions` |
| `GET` | `/payments/pix/:id` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)`, `Roles(UserRoleEnum.MERCHANT, UserRoleEnum.OPERATOR)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:175` | `AsaasPixController.get` |
| `GET` | `/payments/pix/:id/qr-code` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)`, `Roles(UserRoleEnum.MERCHANT, UserRoleEnum.OPERATOR)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:185` | `AsaasPixController.qrCode` |
| `POST` | `/payments/pix/:id/reconcile` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)`, `DevelopmentOnly` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:205` | `AsaasPixController.reconcile` |
| `POST` | `/payments/pix/:id/simulate` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)`, `DevelopmentOnly` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:195` | `AsaasPixController.simulate` |
| `GET` | `/payments/pix/conditions` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)`, `Roles(UserRoleEnum.MERCHANT, UserRoleEnum.OPERATOR)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:159` | `AsaasPixController.conditions` |
| `GET` | `/payments/pix/live-statement` | `UseAuthMode(AuthMode.SESSION)`, `Roles(UserRoleEnum.MERCHANT)`, `Roles(UserRoleEnum.MERCHANT, UserRoleEnum.OPERATOR, UserRoleEnum.AUDITOR)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:167` | `AsaasPixController.liveStatement` |
| `POST` | `/push/device` | `UseAuthMode(AuthMode.SESSION)`, `Roles('MERCHANT')` | `src/modules/push/push.controller.ts:48` | `PushController.device` |
| `POST` | `/push/test` | `UseAuthMode(AuthMode.SESSION)`, `Roles('MERCHANT')`, `DevelopmentOnly` | `src/modules/push/push.controller.ts:58` | `PushController.test` |
| `GET` | `/ready` | `Public` | `src/modules/health/presentation/http/health.controller.ts:27` | `HealthController.ready` |
| `POST` | `/receipts/resolve` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/dashboard/shared-receipt.controller.ts:10` | `SharedReceiptController.resolve` |
| `POST` | `/v1/checkouts` | `UseAuthMode(AuthMode.LIVE_API_KEY)`, `RequirePermissions('checkouts:create')` | `src/modules/checkout/checkout.controller.ts:88` | `ApiCheckoutController.create` |
| `GET` | `/v1/checkouts/:checkoutId` | `UseAuthMode(AuthMode.LIVE_API_KEY)`, `RequirePermissions('checkouts:read')` | `src/modules/checkout/checkout.controller.ts:96` | `ApiCheckoutController.read` |
| `GET` | `/v1/pix/charges` | `UseAuthMode(AuthMode.LIVE_API_KEY)`, `RequirePermissions('pix:charges:read')` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:292` | `LiveIntegrationPixController.list` |
| `POST` | `/v1/pix/charges` | `UseAuthMode(AuthMode.LIVE_API_KEY)`, `RequirePermissions('pix:charges:create')` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:283` | `LiveIntegrationPixController.create` |
| `GET` | `/v1/pix/charges/:id` | `UseAuthMode(AuthMode.LIVE_API_KEY)`, `RequirePermissions('pix:charges:read')` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:299` | `LiveIntegrationPixController.get` |
| `GET` | `/v1/pix/charges/:id/qr-code` | `UseAuthMode(AuthMode.LIVE_API_KEY)`, `RequirePermissions('pix:charges:read')` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:306` | `LiveIntegrationPixController.qr` |
| `POST` | `/v1/pix/withdrawals` | `UseAuthMode(AuthMode.LIVE_API_KEY)`, `RequirePermissions('pix:withdrawals:request')` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:368` | `LiveIntegrationWithdrawalsController.request` |
| `GET` | `/v1/pix/withdrawals/:id` | `UseAuthMode(AuthMode.LIVE_API_KEY)`, `RequirePermissions('pix:withdrawals:read')` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:377` | `LiveIntegrationWithdrawalsController.get` |
| `GET` | `/v1/postbacks/public-key` | `UseAuthMode(AuthMode.LIVE_API_KEY)` | `src/modules/integrations/webhooks/postback-key.controller.ts:15` | `PostbackKeyController.live` |
| `GET` | `/v1/sandbox/pix/charges` | `DevelopmentOnly`, `UseAuthMode(AuthMode.API_KEY)`, `RequirePermissions('pix:charges:read')` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:242` | `IntegrationPixController.list` |
| `POST` | `/v1/sandbox/pix/charges` | `DevelopmentOnly`, `UseAuthMode(AuthMode.API_KEY)`, `RequirePermissions('pix:charges:create')` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:220` | `IntegrationPixController.create` |
| `GET` | `/v1/sandbox/pix/charges/:id` | `DevelopmentOnly`, `UseAuthMode(AuthMode.API_KEY)`, `RequirePermissions('pix:charges:read')` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:233` | `IntegrationPixController.get` |
| `GET` | `/v1/sandbox/pix/charges/:id/qr-code` | `DevelopmentOnly`, `UseAuthMode(AuthMode.API_KEY)`, `RequirePermissions('pix:charges:read')` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:248` | `IntegrationPixController.qrCode` |
| `POST` | `/v1/sandbox/pix/withdrawals` | `DevelopmentOnly`, `UseAuthMode(AuthMode.API_KEY)`, `RequirePermissions('pix:withdrawals:request')` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:427` | `IntegrationWithdrawalsController.request` |
| `GET` | `/v1/sandbox/pix/withdrawals/:id` | `DevelopmentOnly`, `UseAuthMode(AuthMode.API_KEY)`, `RequirePermissions('pix:withdrawals:read')` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:436` | `IntegrationWithdrawalsController.get` |
| `GET` | `/v1/sandbox/postbacks/public-key` | `DevelopmentOnly`, `UseAuthMode(AuthMode.API_KEY)` | `src/modules/integrations/webhooks/postback-key.controller.ts:22` | `PostbackKeyController.sandbox` |
| `POST` | `/webhooks/asaas` | `DevelopmentOnly`, `UseAuthMode(AuthMode.ASAAS_WEBHOOK)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:768` | `AsaasWebhookController.receive` |
| `POST` | `/webhooks/asaas/accounts/:connectionId` | `DevelopmentOnly`, `UseAuthMode(AuthMode.ASAAS_WEBHOOK)`, `UseAuthMode(AuthMode.ASAAS_INTEGRATION_WEBHOOK)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:793` | `AsaasWebhookController.receiveForConnection` |
| `POST` | `/webhooks/asaas/accounts/:connectionId/withdrawal-authorization` | `DevelopmentOnly`, `UseAuthMode(AuthMode.ASAAS_WEBHOOK)`, `UseAuthMode(AuthMode.ASAAS_INTEGRATION_WITHDRAWAL_AUTHORIZATION)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:755` | `AsaasWebhookController.authorizeForConnection` |
| `POST` | `/webhooks/asaas/live/:poolId` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:695` | `AsaasLiveWebhookController.event` |
| `POST` | `/webhooks/asaas/live/:poolId/withdrawal-authorization` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:701` | `AsaasLiveWebhookController.authorize` |
| `POST` | `/webhooks/asaas/pool-accounts/:poolId` | `DevelopmentOnly`, `UseAuthMode(AuthMode.ASAAS_WEBHOOK)`, `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:818` | `AsaasWebhookController.receiveForPool` |
| `POST` | `/webhooks/asaas/withdrawal-authorization` | `DevelopmentOnly`, `UseAuthMode(AuthMode.ASAAS_WEBHOOK)`, `UseAuthMode(AuthMode.ASAAS_WITHDRAWAL_AUTHORIZATION)` | `src/modules/payment/presentation/http/controllers/asaas-pix.controller.ts:746` | `AsaasWebhookController.authorize` |
| `POST` | `/webhooks/efi/live/:poolId` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/payment/presentation/http/controllers/efi-pix-webhook.controller.ts:24` | `EfiPixWebhookController.receive` |
| `POST` | `/webhooks/efi/live/:poolId/pix` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/payment/presentation/http/controllers/efi-pix-webhook.controller.ts:24` | `EfiPixWebhookController.receive` |
| `POST` | `/webhooks/inter/live/:poolId` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/payment/presentation/http/controllers/inter-pix-webhook.controller.ts:53` | `InterPixWebhookController.receive` |
| `POST` | `/webhooks/inter/live/:poolId/pix` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/payment/presentation/http/controllers/inter-pix-webhook.controller.ts:53` | `InterPixWebhookController.receive` |
| `POST` | `/webhooks/inter/live/:poolId/pix-pagamento` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/payment/presentation/http/controllers/inter-pix-webhook.controller.ts:53` | `InterPixWebhookController.receive` |
| `POST` | `/webhooks/mercado-pago/live/:poolId` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/payment/presentation/http/controllers/mercado-pago-webhook.controller.ts:60` | `MercadoPagoWebhookController.liveOrder` |
| `POST` | `/webhooks/mercado-pago/live/:poolId/payouts/:withdrawalId/:code` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/payment/presentation/http/controllers/mercado-pago-webhook.controller.ts:81` | `MercadoPagoWebhookController.livePayout` |
| `POST` | `/webhooks/mercado-pago/sandbox/:poolId` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/payment/presentation/http/controllers/mercado-pago-webhook.controller.ts:26` | `MercadoPagoWebhookController.order` |
| `POST` | `/webhooks/mercado-pago/sandbox/:poolId/payouts/:withdrawalId/:code` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/payment/presentation/http/controllers/mercado-pago-webhook.controller.ts:47` | `MercadoPagoWebhookController.payout` |
| `POST` | `/webhooks/pagbank/sandbox/:poolId` | `UseAuthMode(AuthMode.PUBLIC)`, `DevelopmentOnly` | `src/modules/payment/presentation/http/controllers/pagbank-webhook.controller.ts:45` | `PagBankWebhookController.order` |
| `POST` | `/webhooks/pagbank/sandbox/payouts/:withdrawalId/:token` | `UseAuthMode(AuthMode.PUBLIC)`, `DevelopmentOnly` | `src/modules/payment/presentation/http/controllers/pagbank-webhook.controller.ts:27` | `PagBankWebhookController.payout` |
| `POST` | `/webhooks/woovi/live/:poolId` | `UseAuthMode(AuthMode.PUBLIC)` | `src/modules/payment/presentation/http/controllers/woovi-webhook.controller.ts:82` | `WooviWebhookController.receiveLive` |
| `POST` | `/webhooks/woovi/sandbox/:poolId` | `UseAuthMode(AuthMode.PUBLIC)`, `DevelopmentOnly` | `src/modules/payment/presentation/http/controllers/woovi-webhook.controller.ts:48` | `WooviWebhookController.receive` |
