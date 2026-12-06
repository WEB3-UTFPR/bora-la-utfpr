# Parecer de Código — Tarefa 6 (rodada 1)

**Veredito:** APONTAMENTOS

Verificação: `npm run test:ci` passou (33 arquivos, 458 testes). `npx ng lint` em `apps/web` não acusou nada ("All files pass linting"). Diff lido inteiro: `git diff 907c9ce73b790036cb94ddd007198f85fb5641fa`, 8 arquivos.

O que está conforme a arquitetura:
- Os guards são funcionais (`CanActivateFn`), ficam em `core/auth/` e usam `inject()` (§3, §4).
- As features importam só de `core/`.
- O estado da tela é feito com signals e `computed()`, e o template usa `@if`.
- Os erros do reenvio chegam normalizados pelo `AuthService` (`normalizeResendError`). A tela mostra a mensagem e deixa tentar de novo, sem esconder a falha (§2.1).
- O `canActivate` está nas rotas lazy de `vehicles` e de `trips/new` (§4).

## Apontamentos (bloqueiam)

1. **A tela repete a regra e o texto do aviso de bloqueio, que já existem no `AuthService`.** Arquivos: `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.html:10-16` e `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.ts:102-117`.
   O `core/auth/auth.ts:148-170` (`deriveAccountPermissions`, que já existia antes deste diff) monta a frase `"Sua conta está suspensa até ${formatDate(blockedUntil, 'dd/MM/yyyy HH:mm', ...)}. Enquanto isso, você só pode consultar viagens."`. A mesma função já decide que "o bloqueio prevalece sobre o e-mail pendente". O resultado sai pronto em `authService.permissions().offerRide.reason`, e `features/auth/components/account-permissions` já o usa.
   A `TripsPage` refaz as duas coisas. O template tem o texto e o pipe `date: 'dd/MM/yyyy HH:mm'`. Os `computed` `blockedUntil` e `emailPending` refazem a regra de quem prevalece. Além disso, a tela lê `currentAccount()?.blockedUntil` cru, enquanto o serviço guarda o fim já validado como privado (`activeBlockEnd`).
   Regra violada: no revisor, "duplicação de regra que já existe em outro lugar do repo". No `architecture.md` §2.1, o acesso a dados e às regras de conta passa pelos Services e as telas consomem o contrato deles. O §3 diz que a comunicação entre features passa pelos Services compartilhados.
   Prejuízo concreto: o aviso de suspensão passa a ter duas fontes. Se alguém mexer no formato, no fuso ou no texto em `deriveAccountPermissions`, ou se a E3 trocar a origem do bloqueio (RN18 virá do Supabase, `// TODO #22`), a busca e o quadro de permissões da conta mostram mensagens diferentes para a mesma pessoa. O mesmo vale para quem prevalece entre bloqueio e pendência. Nenhum teste pega isso, porque o `trips-page.spec.ts` simula `isBlocked`/`currentAccount` à parte e confere só o texto escrito no template.

## Sugestões (não bloqueiam)
- **Reenvio de confirmação duplicado.** O fluxo do reenvio (ler o `status` `sent`/`not-found`, a mensagem de falha padrão e as três frases) foi copiado de `features/auth/components/demo-mailbox/demo-mailbox.ts:39-55` para `features/trips/trips-page.ts:31-37,192-218`. Uma feature não pode importar a outra, então o lugar certo para essas mensagens (ou para um pequeno helper) seria o `core/auth/`. Deixei como sugestão porque corrigir de verdade mexe na `demo-mailbox`, que está fora dos arquivos previstos na tarefa. Se ficar como está, as duas cópias podem divergir.
- **Teste com nome maior do que o que prova.** `features/trips/trips-page.spec.ts:768` se chama "should not show any notice to a confirmed, unblocked person or to who has not signed in", mas só monta o caso sem sessão (`isSignedIn: false, emailConfirmed: false`). Falta montar o caso confirmado e sem bloqueio, ou renomear o teste.
- **`driverGuard` depende da ordem dos guards.** Ele só funciona depois do `signedInGuard`, e isso está escrito apenas num comentário. Hoje está correto: `canDrive` já exige sessão, então o pior caso é cair em `/trips` em vez de `/auth/sign-in`. Só vale registrar.
- **Status `already-confirmed` sem retorno na tela.** Em `trips-page.ts:205-212`, o `next` não faz nada quando o resultado é `already-confirmed`. O aviso some porque o serviço atualiza `currentAccount`, então funciona. Um comentário de uma linha deixaria isso claro para quem ler depois.
- **Imports separados do mesmo módulo.** Em `trips-page.spec.ts:9,15` há dois imports de `rxjs`, e em `:3,14` há dois de `@angular/core`. É só cosmético.

## Observações fora do escopo deste diff
- `AuthService.activeBlockEnd` lê o relógio sem signal, como diz o próprio comentário em `auth.ts:198-200`. Um bloqueio que vence com a aba aberta continua barrando o `driverGuard` até a conta mudar ou a página recarregar. O problema já existia; serve de candidato a Issue de manutenção.
