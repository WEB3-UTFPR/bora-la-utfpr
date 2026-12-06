# Parecer de Código: Tarefa 2 ("Entrar com e-mail e senha no serviço"), Issue #11, rodada 1

**Veredito:** APROVADO

Base: `git diff --cached` sobre HEAD 3d49ff4. Revisei os 5 arquivos staged em `apps/web/src/app/core/auth/` contra `docs/architecture.md`.
Verificação em `apps/web`: `npx ng test --watch=false` passou com 29 arquivos e 365 testes, e `npx ng lint` deu "All files pass linting".

## Apontamentos (bloqueiam)

Nenhum.

O que conferi e está de acordo:
- **Camadas (§2.1 e §3):** o HTTP fica só no `MockAuthData` (`findAccountByEmail` e `findUserByAuthUserId`, com `HttpParams`). O `AuthService` só orquestra. A consulta por igualdade (`?email=`, `?authUserId=`) segue o padrão já usado em `VehicleService` e `TripService` com o json-server 1.0.0-beta.15.
- **Padrões (§2):** usa `inject()`. O estado está em `signal` e `computed` (`isSignedIn`, `isBlocked`, `canDrive`, `permissions`). RxJS cuida do assíncrono e Signals cuidam do estado (§2.1, "Assíncrono ↔ reativo").
- **Erros (§2.1, "Respostas e erros"):** a saída segue o formato `{ code, message }` em português. `HttpErrorResponse` e `TimeoutError` viram `SIGN_IN_FAILED`. O defeito interno segue adiante, e um teste prova isso com `toBe(defect)`. Nenhuma falha é engolida. Conta sem perfil vira `SIGN_IN_FAILED`, o que é coerente. Nenhum sinal é preenchido quando dá erro.
- **Segredos (§5.3):** o diff não adiciona chave nem URL nova.
- **Testes:** `AUTH_CLOCK` é injetado e as datas `blockedUntil` dos testes não têm "Z", então o resultado não depende do fuso. O teste de tempo esgotado confere a fronteira 14 999 / 15 000 ms. Os casos cobrem conta sem resumo, bloqueio vencido, bloqueio igual a "agora", bloqueio ausente e bloqueio `null`. No `MockAuthData`, os testes passam pelo `HttpTestingController`. O mock do `MockAuthData` no `auth.spec.ts` só simula a camada de dados, que é a fronteira certa.

## Sugestões (não bloqueiam)

1. **`SignInResult` entrega a conta crua do json-server para as telas.** Fica em `apps/web/src/app/core/auth/auth.model.ts:78` e `auth.ts:240`.
   - `account: MockAuthAccount` leva `passwordHash`, `passwordSalt` e `confirmationLinks[].token` a qualquer componente que assine `signIn`.
   - O §2.1 diz "Senhas e tokens não são expostos" e "a interface não interpreta formatos específicos do json-server". O §5 diz "A troca da fonte altera somente a camada de dados".
   - Não bloqueio porque o mesmo padrão já existe no código (`SignUpResult.authAccount`, linha 62, e o `currentAccount` público), e a decisão foi declarada.
   - Mesmo assim, este é um contrato novo. A tela da Tarefa 4 só precisa saber que deu certo, então devolver `User` (ou `void`) diminui o que muda na E3. O `rememberMe` devolvido só repete o que a própria tela enviou.

2. **A data é formatada à mão no service.** Fica em `auth.ts:77-89` (`padTwoDigits` e `formatLocalDateTime`).
   - O §2 pede "Pipes para formatação", e o resto do repositório formata `dd/MM/yyyy` e `HH:mm` com `DatePipe` (`trips-page.html:8`, `trip-detail-page.html:23`, `trip-form-page.html:189`).
   - Montar a mensagem no service é aceitável, porque o §2.1 dá aos Services a `message` em português.
   - Mas `formatDate(blockedUntil, 'dd/MM/yyyy HH:mm', 'en-US')`, de `@angular/common`, usa o mesmo mecanismo do `DatePipe` sem depender de `toLocaleString`, e evita um segundo formatador. Hoje há um quase igual em `core/trips/local-date.ts`.

3. **O `computed` que lê o relógio não é puro.** Fica em `auth.ts:197-207` (`activeBlockEnd`).
   - `this.clock()` não é um signal. O valor depende do momento da primeira leitura depois da troca de conta, e não exatamente "de quando a conta muda", como diz o comentário.
   - O efeito prático é o que o comentário já admite: um bloqueio que vence com a aba aberta continua valendo até a conta mudar ou a página recarregar.
   - O §2 diz "`computed()` deriva estado". Vale ajustar o comentário para "na primeira leitura após a troca de conta", ou registrar a limitação na spec.

4. **`AUTH_CLOCK` vem de `mock-auth-data.ts`.** Fica em `auth.ts:26`.
   - O relógio agora serve a uma regra que não é simulação: o bloqueio (RN18).
   - Na E3, quando o `mock-auth-data.ts` for removido (`// TODO #22`), o `AuthService` quebra por um motivo que não tem relação com a simulação. Mover o token para um arquivo próprio em `core/auth/` evita isso.

5. **O e-mail é normalizado duas vezes.** Isso acontece em `auth.ts:220` e `mock-auth-data.ts:89`.
   - `trim().toLowerCase()` roda nos dois pontos da mesma chamada.
   - Esse padrão já existia em `signUp`, `createAccount` e `registerOrReconcileAccount`, e o diff acrescenta mais duas cópias.
   - Uma função `normalizeEmail` única evita que as cópias divirjam se a regra mudar.

## Observações fora do escopo deste diff (candidatas a Issue de manutenção)

- **`AUTH_API_URL` repete o `API_BASE_URL`.** Em `mock-auth-data.ts:19-22`, a URL `'http://localhost:3000'` está fixa no código. O §6 diz que o `API_BASE_URL` (`core/api/`) é "usado por todos os Services".
- **O código antigo não usa as consultas novas.** `registerOrReconcileAccount` (`mock-auth-data.ts:128`) e `reconcileUserForAccount` (`:177`) buscam todas as contas e todos os perfis e filtram no navegador. `findAccountByEmail` e `findUserByAuthUserId` já fazem esse filtro no servidor.
- **`crypto.subtle` só existe em contexto seguro.** Isso vem do `password-hash.ts` da Tarefa 1. Num teste do PWA pelo celular via `http://<IP da rede local>`, o cadastro e a entrada caem no defeito interno e a tela mostra a mensagem genérica. O ideal é documentar a limitação ou testar sempre em `localhost` ou HTTPS.

Arquivos revisados:
- `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.model.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.spec.ts`
