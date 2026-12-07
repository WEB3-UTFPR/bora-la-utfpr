# Parecer de Código: Tarefa 6, rodada 1

**Issue:** #4 (US08, solicitar carona)
**Régua:** `docs/architecture.md`
**Diff:** `git diff --cached HEAD -- apps` (8 arquivos, +546 / −11)
**Verificação:** suíte inteira `npx ng test --watch=false` com 37 arquivos e 694 testes, todos passando. `npx ng lint` não acusou nada ("All files pass linting").

**Veredito:** APROVADO

## Apontamentos (bloqueiam)

Nenhum.

Pontos conferidos no diff:
- **Camadas (§2.1, §3):** o `TripDetailPage` (`features/trips/trip-detail/`) só fala com o servidor pelo `RideService` e pelo `TripService`. Ele usa o `AuthService` só para ler a sessão e as permissões, como os guards e a `Navigation` já fazem. Não importa outra feature. O `isOwnTrip` é calculado no `TripService`, a camada de dados, e o `driverId` não sai de lá (o teste em `trip.service.spec.ts` confere isso). Isso segue a separação entre dados públicos e privados do §2.1.
- **Padrões de sintaxe (§2):** usa `inject()`, `@if` com `as`, estado em signals (`linkedSignal` reinicia o pedido quando o `tripId` muda, `computed` deriva `requestButton` e `rideRequestError`), e `takeUntilDestroyed` na assinatura. Não há `*ngIf`, injeção por construtor nem estado fora de signals.
- **Erros (§2.1, "Respostas e erros"; §6, apoio da US05):** erro normalizado do `RideService` mostra a própria `message`. Defeito interno vai para o `ErrorHandler` e a tela mostra uma mensagem genérica com nova tentativa. A falha não é engolida, e o teste do defeito cobre isso.
- **Segredos e URLs:** nada escrito no código. As URLs aparecem só nos testes, como nos specs que já existiam.
- **CSS:** `--space-sm`, `--color-text-muted` e `--text-compact` existem em `styles.css`.
- **`core/auth/auth.ts`:** o `// TODO #4` virou um comentário que descreve o uso real. A lógica não mudou.

## Sugestões (não bloqueiam)

- **A guarda `isRideServiceError` e a lista `RIDE_ERROR_CODES` ficam na tela e repetem a união `RideErrorCode`.** Em `apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts:33-50`, o array copia à mão a união de `core/rides/ride.model.ts`. Se um código novo entrar no modelo sem entrar nesse array, um erro normalizado passa a ser tratado como defeito: vai para o `ErrorHandler` e mostra a mensagem genérica no lugar da certa. As Tarefas 7 e 8 ("Minhas viagens") vão tratar os mesmos erros do `RideService` e precisariam da mesma guarda. Seria a segunda cópia. O repositório já exporta guardas desse tipo pela camada de dados (`isRouteServiceError`, `isAddressServiceError`, `isPublishFailedError`). Exportar `isRideServiceError` de `core/rides/` antes da Tarefa 7 evita a duplicação. Não bloqueia porque hoje existe uma cópia só, e `trips-page.ts` e `trip-form-page.ts` já usam guardas locais.
- **Mesma leitura da sessão repetida.** `TripService.sessionUserId()` (`apps/web/src/app/core/trips/trip.service.ts:320-323`) repete, na mesma classe, a leitura `isSignedIn() ? currentUser()` de `driverId()`. O `RideService` também tem a sua. São três linhas e não chega a ser uma regra de negócio. Se aparecer um quarto uso, um `computed` com o id da sessão no `AuthService` resolveria.
- **Os testes da tela dependem da sequência HTTP do `RideService`.** `answerRideChecks` em `trip-detail-page.spec.ts` espera exatamente `GET /trips/trip-1`, `GET /rideRequests?...` e `GET /reservations?...`, nessa ordem. Isso segue a convenção do arquivo, que já faz o mesmo com o `TripService`. Mas a Tarefa 9 vai mexer no `ride.service.ts`: se ela acrescentar ou reordenar uma consulta em `requestRide`, cinco testes da tela quebram sem mudança de comportamento. Uma saída é reunir essas expectativas num único helper compartilhado ou trocar o `RideService` por um dublê nos casos que testam só a tela (como o teste do defeito já faz).
- **`isOwnTrip` é calculado uma vez, quando a viagem carrega.** Se a sessão mudar com o detalhe aberto sem nova navegação, o valor fica desatualizado até recarregar. Hoje entrar e sair sempre navegam, então não há defeito visível. Vale um comentário no `toPublicTrip` registrando essa premissa.

## Observações fora do escopo deste diff

- `apps/web/src/app/core/auth/auth.ts:208` ainda tem `// TODO #9: a consulta de viagens será implementada na US07`. A US07 (#9) já está implementada (§6 do architecture). É candidata a uma Issue de manutenção para limpar o TODO.
- `docs/architecture.md` §6 ainda não tem as linhas da US08 (`RideService`, botão no `/trips/:tripId`, `isOwnTrip` em `PublicTrip`). Isso é esperado no fechamento da Issue, não nesta tarefa.

Arquivos revisados:
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.html`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.model.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts`
- `/home/user/bora-la-utfpr/apps/web/src/styles.css`
