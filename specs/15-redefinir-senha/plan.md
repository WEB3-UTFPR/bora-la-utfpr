# Plano — Issue #15

## Decisões técnicas

- **Regras de Angular e estilo:** as mesmas das histórias anteriores (`.agents/rules/01-angular-strict-rules.md`): standalone, Signals, `inject()`, `@if`/`@for`, Reactive Forms tipados, PrimeNG, estilos em `apps/web/src/styles.css` com tokens. Só erro HTTP ou tempo esgotado vira mensagem de falha do serviço; defeito interno vai para o `ErrorHandler` e a tela mostra uma mensagem genérica com uma ação (padrão da US02).
- **Contrato do `db.json`:** `MockAuthAccount` ganha o campo opcional `passwordResetLinks: PasswordResetLink[]`, com `{ token, issuedAt, expiresAt, status: 'active' | 'superseded' | 'used' }` (mesma forma do `ConfirmationLink` da US01). Opcional porque as contas que já existem não o têm; o `db.json` não precisa mudar. O `lastMessage` (mensagem de confirmação da US01) não é tocado. `// TODO #22`.
- **Pedir o link (CA1, CA5, CA6):** `AuthService.requestPasswordReset(email)` devolve `{ demoMessage: MockAuthMessage | null }`:
  1. com "Simular falha no envio" ligada (o mesmo sinal `simulateDeliveryFailure` da US01), falha com `{ code: 'RESET_REQUEST_FAILED' }` antes de gravar qualquer coisa;
  2. `MockAuthData.findAccountByEmail`; sem conta, devolve `demoMessage: null` sem gravar nada (CA5);
  3. com conta, `MockAuthData.issuePasswordResetLink(account)`: marca os links `active` como `superseded`, acrescenta um novo com validade de 1 hora (`AUTH_CLOCK` e `AUTH_TOKEN_GENERATOR`) num único `PATCH /mockAuthAccounts/:id`, e devolve a mensagem `{ recipient, link: '/auth/reset-password?token=<token>', sentAt }`;
  4. erro HTTP ou tempo esgotado (15 s) vira `RESET_REQUEST_FAILED`.
- **Conferir o link ao abrir (CA4):** `AuthService.checkPasswordResetToken(token)` devolve `'valid' | 'invalid'`. Inválido: token vazio ou desconhecido, link `superseded` ou `used`, ou 1 hora ou mais desde a emissão. Como na confirmação da US01, o json-server não filtra a lista dentro da conta, então `GET /mockAuthAccounts` traz as contas e o navegador procura o token (`// TODO #22`).
- **Trocar a senha (CA2, CA3, CA4, CA6, CA9):** `AuthService.resetPassword(token, newPassword)` devolve `'reset' | 'invalid'`:
  1. procura e confere o link de novo (pode ter vencido com a tela aberta);
  2. gera um sal novo, calcula o resumo com `hashPassword` e grava **num único `PATCH`** o `passwordSalt`, o `passwordHash` e o link marcado como `used`, para que nunca fique link usado sem senha trocada;
  3. erro HTTP com resposta do servidor, ou falha antes do `PATCH`, vira `{ code: 'RESET_FAILED' }` (a senha anterior vale);
  4. conexão caída durante o `PATCH` (status 0) ou tempo esgotado (15 s) vira `{ code: 'RESET_UNKNOWN' }` (CA9).

  A troca não conecta a pessoa, não muda `emailConfirmedAt` nem `blockedUntil`.

- **Rotas e telas:** filhas de `/auth` em `features/auth/auth.routes.ts`, ambas públicas.
  - `/auth/forgot-password` → `features/auth/forgot-password/forgot-password.{ts,html,spec.ts}`: formulário tipado com `email`; depois do pedido, mostra a frase única da spec; a caixa de demonstração fica na própria tela (aviso "nenhum e-mail real foi enviado", caixa "Simular falha no envio" ligada ao `setSimulateDeliveryFailure`, e o link "Criar nova senha" só quando `demoMessage` não é nulo).
  - `/auth/reset-password?token=` → `features/auth/reset-password/reset-password.{ts,html,spec.ts}`: o token chega por `input()` (`withComponentInputBinding`); ao abrir, chama `checkPasswordResetToken`; válido mostra o formulário (`password`, `confirmPassword`, com o mesmo validador de confirmação do cadastro); inválido mostra a orientação com link para `/auth/forgot-password`.
  - A tela de entrada (`sign-in.html`) ganha o link "Esqueci minha senha?" para `/auth/forgot-password`, embaixo do campo de senha; o teste da US02 que garantia a ausência do link é trocado pelo que garante a presença.
- **Textos:** todos vêm da tabela "Mensagens exibidas" da spec.

## Tarefas

- [x] **Tarefa 1 — Pedir o link de recuperação no serviço**
  - Cobre: CA1 e CA5 (serviço) e CA6 (falha no envio, serviço).
  - Teste primeiro: `mock-auth-data.spec.ts` prova que `issuePasswordResetLink` faz um único `PATCH` com o link novo válido por 1 hora e os anteriores como `superseded`; `auth.spec.ts` prova que `requestPasswordReset` devolve a mensagem de demonstração para conta existente, devolve `null` sem nenhum `POST`/`PATCH` para e-mail sem conta, e falha com `RESET_REQUEST_FAILED` na falha simulada (sem gravar), em erro HTTP e em tempo esgotado. Falha antes do código porque os métodos não existem.
  - Arquivos previstos: `core/auth/auth.model.ts`, `core/auth/mock-auth-data.ts`, `.spec.ts`, `core/auth/auth.ts`, `auth.spec.ts`.

- [x] **Tarefa 2 — Conferir o link e trocar a senha no serviço**
  - Cobre: CA2, CA3 e CA4 (serviço), CA6 (falha na troca) e CA9 (serviço).
  - Teste primeiro: `mock-auth-data.spec.ts` e `auth.spec.ts` provam que `checkPasswordResetToken` dá `valid` para o link ativo e `invalid` para token desconhecido, substituído, usado e com 1 hora ou mais; que `resetPassword` grava num único `PATCH` sal novo, resumo novo (nunca a senha) e o link como `used`, sem mexer em `emailConfirmedAt` e `blockedUntil`; que depois disso o `signIn` aceita a nova senha e recusa a antiga com `INVALID_CREDENTIALS`; que link inválido não grava nada; e que erro do servidor vira `RESET_FAILED` e conexão caída no `PATCH` ou tempo esgotado vira `RESET_UNKNOWN`.
  - Arquivos previstos: `core/auth/auth.model.ts`, `core/auth/mock-auth-data.ts`, `.spec.ts`, `core/auth/auth.ts`, `auth.spec.ts`.
  - Ajuste técnico registrado na triagem da rodada 1 (2026-12-06, decisão de Gabriel, `reviews/tarefa-02-decisoes-r1.md`): `checkPasswordResetToken` ganha tempo limite de 15 s e converte erro HTTP ou tempo esgotado em `{ code: 'RESET_CHECK_FAILED' }` com a mensagem "Não foi possível conferir o link agora. Verifique sua conexão e tente de novo." A Tarefa 4 mostra essa mensagem na tela.

- [x] **Tarefa 3 — Tela "Esqueci minha senha"**
  - Cobre: CA1, CA5 e CA6 (tela de pedido) e CA8 (campo de e-mail).
  - Teste primeiro: `forgot-password.spec.ts` prova as mensagens do campo e "Enviar link" desabilitado; a mesma frase para conta existente e para e-mail sem conta; o link "Criar nova senha" na caixa de demonstração só quando há mensagem; o aviso "nenhum e-mail real foi enviado"; a mensagem de falha com o e-mail mantido e nova tentativa; e o botão desabilitado durante o envio.
  - Arquivos previstos: `features/auth/forgot-password/forgot-password.ts`, `.html`, `.spec.ts`, `features/auth/auth.routes.ts`, `styles.css`.
  - Ajuste técnico registrado na triagem da rodada 1 (2026-12-06, decisão de Gabriel, `reviews/tarefa-03-decisoes-r1.md`): a leitura do token de dentro do link simulado vira uma função única em `core/auth/` (com teste próprio), usada pela tela de pedido e pela caixa de demonstração da US01. Por isso `features/auth/components/demo-mailbox/demo-mailbox.ts` (e seu teste, se preciso) entra na lista de arquivos.

- [x] **Tarefa 4 — Tela "Criar nova senha"**
  - Cobre: CA2, CA4, CA6 (tela de troca), CA8 (campos de senha) e CA9 (tela).
  - Teste primeiro: `reset-password.spec.ts` prova que link inválido não mostra o formulário e leva a `/auth/forgot-password`; as mensagens dos campos (vazia, curta, confirmação diferente) e o botão desabilitado; o sucesso com "Senha alterada. Entre com a nova senha." e o link para a tela de entrada, sem conectar a pessoa; a falha com os campos mantidos e nova tentativa; a mensagem de resposta perdida; e o botão desabilitado durante o envio.
  - Arquivos previstos: `features/auth/reset-password/reset-password.ts`, `.html`, `.spec.ts`, `features/auth/auth.routes.ts`, `styles.css`.

- [x] **Tarefa 5 — "Esqueci minha senha?" na entrada, ponta a ponta**
  - Cobre: CA7 e CA3 (inteiro, pelas telas).
  - Teste primeiro: `sign-in.spec.ts` prova o link "Esqueci minha senha?" para `/auth/forgot-password`; `app.spec.ts` prova o caminho inteiro pelo roteador: tocar no link, pedir o link, abrir o link da caixa de demonstração, salvar a nova senha e entrar com ela, com a senha antiga recusada.
  - Arquivos previstos: `features/auth/sign-in/sign-in.html`, `sign-in.spec.ts`, `app.spec.ts`.

## Critérios sem tarefa
