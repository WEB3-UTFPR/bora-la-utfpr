# Plano — Issue #22

## Decisões técnicas

- Pacote `@supabase/supabase-js`. URL e chave publicável em `apps/web/src/environments/environment.ts` (e `environment.development.ts`), projeto `lwzpfulqjrtpllrdmvos` (São Paulo).
- `core/auth/supabase-client.ts`: `InjectionToken` `SUPABASE_CLIENT` criado a partir do environment. Nos testes ele é trocado por um dublê, então nenhum teste fala com a internet.
- "Lembrar de mim": o cliente do Supabase recebe um `storage` próprio que grava no `localStorage` (lembrar) ou no `sessionStorage` (só esta aba), reaproveitando a ideia do `SessionStore` de hoje.
- `AuthService` mantém o mesmo contrato para as telas (`signIn`, `signUp`, `signOut`, `restoreSession`, `isSignedIn`, `canDrive`, `currentUser`). Por dentro: `signInWithPassword`, `signUp` (com `firstName`/`lastName` nos metadados), `signOut`, `getSession`. Erros do Supabase são convertidos para o `AuthError` de hoje (código + mensagem em português).
- `currentAccount` passa a ser montado da sessão do Supabase: `id`, `email`, `emailConfirmedAt` (de `email_confirmed_at`), `blockedUntil: null`.
- Perfil: `GET /users?authUserId=<id do Supabase>`; se não existir, `POST /users` com o nome dos metadados (CA10).
- `AuthService` expõe `accessToken` (signal) atualizado por `onAuthStateChange`.
- `core/auth/auth.interceptor.ts`: `HttpInterceptorFn` que, se a URL começa com `API_BASE_URL` e há token, clona a requisição com `Authorization: Bearer <token>`. Registrado em `app.config.ts` com `provideHttpClient(withInterceptors([authInterceptor]))`.
- Guards (`signedInGuard`, `driverGuard`) não mudam de código: passam a ler o estado real.

## Tarefas

- [x] **Tarefa 1 — Ligar o app ao Supabase (passo técnico)**
  - Cobre: destrava CA1 a CA10 (sozinha não prova critério)
  - Teste primeiro: o `storage` do "Lembrar de mim" grava no `localStorage` quando lembrar está ligado e no `sessionStorage` quando não está; e o token `SUPABASE_CLIENT` usa a URL e a chave do environment.
  - Arquivos previstos: `package.json`, `src/environments/*`, `core/auth/supabase-client.ts`, `core/auth/remember-me-storage.ts` (+ specs)

- [x] **Tarefa 2 — Entrar, lembrar e sair pelo Supabase**
  - Cobre: CA1, CA2, CA3 (entrar), CA4, CA5, CA10
  - Teste primeiro: `auth.spec.ts` com dublê do Supabase: senha certa conecta e carrega o perfil; senha errada dá a mensagem do CA2; erro/tempo esgotado dá a mensagem do CA3; sem perfil, cria o perfil com os metadados; `signOut` chama o Supabase e limpa tudo; `restoreSession` retoma a sessão guardada.
  - Arquivos previstos: `core/auth/auth.ts`, `core/auth/auth.spec.ts`, `features/auth/sign-in/*` (só se a navegação pós-login precisar de ajuste)
  - Ampliada em 08/12 (decisão do Gabriel): também `app.spec.ts`, `features/trips/trips-page.spec.ts` e `features/trips/trip-detail/trip-detail-page.spec.ts`, que entravam pelo login simulado e passam a usar um dublê do `SUPABASE_CLIENT`.

- [x] **Tarefa 3 — Criar conta pelo Supabase**
  - Cobre: CA6, CA7, CA3 (cadastro)
  - Teste primeiro: cadastro válido cria no Supabase com o nome nos metadados, cria o perfil e conecta; e-mail repetido devolve `fieldErrors.email` "Este e-mail já está cadastrado."; falha do Supabase devolve a mensagem do CA3.
  - Arquivos previstos: `core/auth/auth.ts`, `core/auth/auth.spec.ts`, `features/auth/sign-up/*`

- [x] **Tarefa 4 — Interceptor que leva o token**
  - Cobre: CA9 (e confirma CA8 com o estado real)
  - Teste primeiro: `auth.interceptor.spec.ts` com `HttpTestingController`: conectado + URL do `API_BASE_URL` → tem `Authorization`; URL do ViaCEP → não tem; desconectado → não tem. Guard: o teste existente continua passando com o `AuthService` novo.
  - Arquivos previstos: `core/auth/auth.interceptor.ts` (+ spec), `app.config.ts`

## Critérios sem tarefa

-
