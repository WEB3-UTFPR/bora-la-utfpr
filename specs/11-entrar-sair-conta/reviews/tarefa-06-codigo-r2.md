# Parecer de Código: Tarefa 6 (rodada 2)

**Veredito:** APROVADO

O que verifiquei:
- Li o diff inteiro com `git diff --cached 907c9ce73b790036cb94ddd007198f85fb5641fa -- apps/`. São 9 arquivos, com 602 linhas a mais e 42 a menos.
- `npm run test:ci` passou: 33 arquivos e 458 testes.
- `cd apps/web && npx ng lint` terminou com "All files pass linting."

## O apontamento 1 da r1 foi corrigido

A tela repetia a regra e o texto do aviso de bloqueio. Isso foi resolvido.

- O `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts` agora tem uma só função para o texto do bloqueio, `describeBlock`. Ela é usada nos dois lugares que mostram esse texto:
  - o `deriveAccountPermissions`, que monta o `offerRide.reason` e o `requestRide.reason`;
  - o novo `accountNotice`.
- O `accountNotice` decide sozinho que o bloqueio vale mais que o e-mail pendente. Ele usa o `activeBlockEnd`, que continua privado e já chega validado. A tela deixou de ler o `currentAccount()?.blockedUntil` sem tratamento.
- A `TripsPage` (`/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.ts:100`) só repassa o `authService.accountNotice`. O template (`trips-page.html:10-33`) mostra o `notice.message` e escolhe o botão de reenvio pelo `notice.kind`. Não sobrou pipe de data nem texto do aviso escrito no template. A tela segue a regra do §2.1 (as telas consomem o contrato do Service) e a do §3 (comunicação entre features passa pelo Service compartilhado).
- O `trips-page.spec.ts` agora usa o `AuthService` de verdade e só troca o `MockAuthData` por um dublê. Assim o teste prova o texto que o serviço monta, não uma cópia feita na tela. Na linha 777, o teste também confere que `accountNotice().message === permissions().offerRide.reason`. Esse era exatamente o risco de divergência apontado na r1, e agora há um teste que o pega.

O resto do diff segue a arquitetura, como já estava na r1:
- os guards são funcionais, ficam em `core/auth/` e usam `inject()` (§4);
- o estado da tela usa signals e o template usa `@if`;
- os erros do reenvio chegam normalizados e permitem tentar de novo (§2.1);
- a feature `trips` importa só de `core/`;
- não há URL de ambiente nem segredo novo no código de produção. As URLs `http://localhost:3000/...` aparecem só nas expectativas do `HttpTestingController` nos specs, como nos specs que já existiam.

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)

As sugestões da r1 foram recusadas pelo usuário e não estão repetidas aqui. Só há sugestões sobre a parte nova:

- **`accountNotice` não tem teste próprio no `core/auth/auth.spec.ts`.** Hoje ele é testado só de forma indireta, pelos testes da `TripsPage` e do `app.spec.ts`. Um teste no serviço deixaria o contrato da `core` protegido mesmo que a tela mude. Ele cobriria quatro casos: sem sessão dá `null`, confirmado e sem bloqueio dá `null`, pendente dá `email-pending`, e pendente e bloqueado ao mesmo tempo dá `blocked`.
- **`PENDING_EMAIL_NOTICE` é exportado, mas só o `auth.ts` usa.** O `trips-page.spec.ts:639` e o `app.spec.ts:443` escrevem o texto inteiro de novo. Isso é aceitável, porque teste conferindo o texto da spec é intencional. Então o `export` não tem uso hoje e poderia sair.

## Observações fora do escopo deste diff

- Continua valendo a observação da r1 (é candidata a Issue de manutenção): o `AuthService.activeBlockEnd` lê o relógio sem signal. Um bloqueio que vence com a aba aberta continua barrando o `driverGuard` e mostrando o aviso de bloqueio até a conta mudar ou a página recarregar. O novo `accountNotice` herda esse comportamento.
