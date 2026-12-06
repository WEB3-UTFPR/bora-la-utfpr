# Parecer de Código — Tarefa 3 (Issue #11, US02, rodada 1)

**Veredito:** APROVADO

Base da revisão: `git diff --cached` contra e153226, com 7 arquivos staged e nada fora do stage. Régua: `/home/user/bora-la-utfpr/docs/architecture.md`. O despacho não trouxe o caminho do spec nem o texto da tarefa. Usei `/home/user/bora-la-utfpr/specs/11-entrar-sair-conta/plan.md` (Tarefa 3 e o ajuste técnico de 2026-12-06 que inclui `findAccountById`) e `spec.md` só para contexto.

Verificação:
- `npx ng test --watch=false`: 31 arquivos e 409 testes, todos passaram.
- `npx ng lint`: "All files pass linting."

## Apontamentos (bloqueiam)
Nenhum.

O que conferi contra a arquitetura:
- **Camadas (§2.1 e §3):** o HTTP continua só no `MockAuthData` (`findAccountById`, `GET /mockAuthAccounts/:id`). O `SessionStore` fica em `core/auth/` e não chama o servidor. O `AuthService` é o único dono de entrar, sair e retomar a sessão, como manda o §2.1.
- **Padrões (§2):** usa `inject()`, guarda o estado em signals e cria os tokens com `providedIn: 'root'`. O `provideAppInitializer` está no lugar certo.
- **Erros (§2.1 e §6, US05):** defeito interno vai para o `ErrorHandler`. Só `HttpErrorResponse` e `TimeoutError` são absorvidos, e de propósito: o comportamento está documentado e testado.
- **Segredos:** a sessão guardada no navegador tem só `accountId` e `userId`, e há teste provando que não leva senha, resumo nem sal. Nenhuma URL ou chave está escrita no código. Os pontos simulados levam `// TODO #22`.
- **Sem duplicação:** o único outro uso de storage é o `TripSearchStore`, para a última busca, sem regra em comum com a sessão.

## Sugestões (não bloqueiam)
- **Uma sessão estragada na aba apaga a sessão lembrada válida** (`session-store.ts`, `read()`). O `read()` escolhe o texto com `tabStorage.getItem(...) ?? persistentStorage.getItem(...)` antes de interpretar. Se o `sessionStorage` tiver lixo e o `localStorage` uma sessão válida, `read()` devolve `null` e o `restoreSession()` chama `clear()`, que apaga as duas. Só acontece com o storage adulterado; interpretar cada uma e usar a primeira válida resolveria.
- **Falha de rede na retomada não deixa rastro** (`auth.ts`, `catchError` do `restoreSession`). Com o servidor fora ou lento, a pessoa aparece desconectada sem aviso nem log. É coerente com o "sem erro na tela" do spec e a sessão guardada é mantida para a próxima abertura. Mas o spec só cobre conta apagada e sessão estragada, não falha de rede. Vale o revisor de conformidade e o usuário confirmarem que esse silêncio é o comportamento desejado.
- **`signOut()` limpa só os três signals de sessão.** `lastDeliveryStatus` e `pendingRegistration`, que são da US01, sobrevivem à saída. Hoje não vejo prejuízo concreto. Um `clearSession()` privado, simétrico ao `startSession()`, deixaria explícito o que "sair" zera.
- **Tokens `PERSISTENT_SESSION_STORAGE` e `TAB_SESSION_STORAGE`** (`session-store.ts`). Só um teste usa a injeção; os outros vão no `localStorage`/`sessionStorage` reais. É um custo pequeno e facilita a troca na E3, então fica só o registro de que a indireção ainda tem um único uso.
- **Testes:** `session-store.spec.ts` ("should use the \"bora-la.session\" key") fixa o valor literal da chave e quebra se ela for renomeada, sem defeito de comportamento. O último teste de `signOut` em `auth.spec.ts` só faz sentido porque `currentAccount` e `currentUser` são signals graváveis públicos; ele protege um invariante, mas fica preso a essa escolha.

## Observações fora do escopo deste diff
- `currentAccount` e `currentUser` são `signal` públicos e graváveis no `AuthService`, o que vem da US01. Qualquer consumidor pode gravar neles; o próprio comentário do serviço reconhece isso e o crachá `signedInAccountId` compensa. Expor só leitura seria candidato a Issue de manutenção.
- O §6 do `architecture.md` ainda não tem linha da US02 (`AuthService.restoreSession/signOut`, `SessionStore`, chave `bora-la.session`). Normalmente isso entra no fim da Issue, não nesta tarefa.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/app.config.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/session-store.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/session-store.spec.ts

Não editei nenhum arquivo, não fiz commit e não usei stash. Cabe ao fluxo gravar este parecer em `specs/11-entrar-sair-conta/reviews/tarefa-03-codigo-r1.md`.
