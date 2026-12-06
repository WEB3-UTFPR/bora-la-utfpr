# Parecer de Código — Tarefa 7 (rodada 1)

**Veredito:** APROVADO

Verificação feita:
- Diff lido inteiro (`git diff --cached 162dcee…`). São 6 arquivos: `core/vehicles/vehicle.service.ts` e `.spec.ts`, `core/trips/trip.service.ts` e `.spec.ts`, `features/vehicles/vehicles-page.spec.ts` e `features/trips/trip-form/trip-form-page.spec.ts`.
- `npm run test:ci`: 33 arquivos e 464 testes, todos passando.
- `npx ng lint`: "All files pass linting."
- No código de produção não sobrou `ACTIVE_DEMO_USER_ID`, `// TODO #11` nem `user-demo-1` (busca em `apps/web/src` fora dos `.spec.ts`).

Conferência contra o `docs/architecture.md`:
- **Camadas (§2.1, §3):** o `AuthService` entra nos dois Services de `core/` por `inject()`. Nenhuma tela passou a ler a sessão para montar requisição, e `core/` não importa nenhuma feature.
- **Estado (§2):** o usuário ativo do `VehicleService` virou `computed()` derivado do `AuthService`. A ligação com o RxJS continua por `toObservable`/`toSignal` (ID25).
- **Erros (§2.1, §6, apoio da US05):** a falta de sessão gera um `Error` comum (é defeito, e as rotas já têm `signedInGuard`). Em `publishTrip`, o `translateHttpError` repassa sem tradução tudo o que não é HTTP. Em `publishSchedule`, o erro sai do `defer`. Em `createVehicle`, é um `throwError`. Nenhum desses caminhos engole a falha. Em `publishTrip`, o `defer` faz a sessão ser lida no momento da assinatura, e não quando o Observable é criado.
- **Segredos e URLs:** nada novo. As URLs continuam vindo de `API_BASE_URL`.
- **Testes:** os testes dos Services trocam o `AuthService` por um dublê que só tem os dois sinais que o código lê (`currentUser`, `isSignedIn`). Usam `user-session-7`/`8` e verificam o comportamento visível: URL e corpo das requisições, lista vazia sem sessão, troca de pessoa e recusa sem sessão. Não dependem de detalhe interno.

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
- **Regra de "perfil de quem entrou" escrita em dois lugares.** A expressão `isSignedIn() ? currentUser()?.id : null` aparece em `apps/web/src/app/core/vehicles/vehicle.service.ts:42-44` e em `apps/web/src/app/core/trips/trip.service.ts:301-306`. A trava pelo `isSignedIn` importa e não é óbvia. O próprio `AuthService` (`core/auth/auth.ts:203-206`) avisa que `currentAccount` pode guardar a conta de outra pessoa, e o `signUp` preenche `currentUser`. Um `computed` no `AuthService` (por exemplo `signedInUserId`) deixaria a regra num lugar só. Assim, quem usar a sessão depois não esqueceria a trava, e a troca para o Supabase na E3 mexeria num ponto só. Hoje as duas cópias estão corretas e testadas, por isso fica como sugestão.
- **Campo comum guardando estado dentro do fluxo RxJS.** `private listedUserId` (`vehicle.service.ts:47` e o `tap` em `68-73`) é um campo comum alterado dentro do `tap`. Não chega à tela, então não viola a regra de estado em signals. Daria para obter o mesmo efeito com o próprio fluxo (`pairwise`/`scan` ou comparação no `distinctUntilChanged`), sem guardar estado à parte.
- **Dublê de sessão copiado nos testes.** A constante `SIGNED_IN_SESSION` está repetida igual em `features/vehicles/vehicles-page.spec.ts:12-26` e `features/trips/trip-form/trip-form-page.spec.ts:40-55`, e `vehicle.service.spec.ts` e `trip.service.spec.ts` têm cada um a sua variação. Se o `AuthService` ganhar outro sinal que os Services leiam, serão quatro arquivos para acertar. Um auxiliar de teste comum em `core/auth/` resolveria.
- **Mensagem técnica pode aparecer na tela.** Sem sessão, `createVehicle` rejeita com um `Error` cuja `message` ("Cadastro de veículo sem pessoa conectada.") é mostrada como está em `vehicles-page.ts:79-80`, porque a tela lê `err.message`. Com o guard isso não deve acontecer. Se acontecer, aparece um texto técnico, e não a mensagem genérica que o §6 (apoio da US05) prevê para defeitos.

## Observações fora do escopo deste diff
- `docs/architecture.md` §6, linhas 427-428, ainda diz "O usuário ativo é um substituto fixo (`user-demo-1`, `// TODO #22`)". Depois deste diff a frase está errada. O `plan.md` (linha 12) deixa a atualização dos documentos para o fim da história, então isso entra lá, não nesta tarefa.

Arquivos citados:
- /home/user/bora-la-utfpr/apps/web/src/app/core/vehicles/vehicle.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/vehicles/vehicles-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/vehicles/vehicles-page.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts
- /home/user/bora-la-utfpr/docs/architecture.md
