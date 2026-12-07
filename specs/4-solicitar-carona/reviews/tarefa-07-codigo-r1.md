# Parecer de Código — Tarefa 7 (Issue #4, rodada 1)

**Veredito:** APONTAMENTOS

Revisado: `git diff --cached HEAD -- apps`, com 8 arquivos (`app.routes.ts`, `app.spec.ts`, `features/my-trips/my-trips-page.ts`, `.html`, `.spec.ts`, `shared/layout/navigation/navigation.html`, `.spec.ts` e `styles.css`), comparado com `docs/architecture.md`.

Verificações executadas:
- Suíte inteira (`npx ng test --watch=false`): 38 arquivos e 714 testes, todos passando.
- Lint (`npx ng lint`): "All files pass linting."

Está conforme a arquitetura:
- **Rota:** `/my-trips` é lazy (`loadComponent`), protegida por `signedInGuard` e filha do `AppShell`, como prevê o §4.
- **Camada de dados:** a tela acessa os dados só pelo `RideService`, via `inject()` (§2.1).
- **Estado:** fica em signals. `toSignal`/`toObservable` fazem a ponte entre RxJS e signals (ID25), e `computed()` deriva o estado.
- **Templates:** usam `@if`/`@for` com `track`, `DatePipe` para formatar e componentes do PrimeNG.
- **Erros:** os erros normalizados mostram a própria `message`. Os defeitos vão para o `ErrorHandler` com uma mensagem genérica (padrão do §6, apoio da US05), e nada é engolido.
- **Assinaturas:** `takeUntilDestroyed` encerra a assinatura das decisões.
- **Navegação:** `shared/layout/navigation` só ganhou um `routerLink` e não importa a feature (§3).
- **Testes:** usam o DOM e um `RideService` simulado, sem acoplar a detalhes internos.

## Apontamentos (bloqueiam)

**A. Repete uma regra que já existe no repositório: a lista de códigos de erro e o `isRideServiceError`** — `apps/web/src/app/features/my-trips/my-trips-page.ts:38-55`

O trecho `RIDE_ERROR_CODES` + `isRideServiceError` é uma cópia literal de `apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts:33-50`, que já está no `HEAD` desde a Tarefa 6.

Regra violada: `docs/architecture.md` §2.1, "Respostas e erros". Converter e reconhecer o erro normalizado é tarefa da camada de dados ("O formato externo é convertido na camada de dados"). Pelo §3, a comunicação entre funcionalidades "passa pelos Services compartilhados" (`core/`), e uma feature não pode importar outra. O repositório já tem esse padrão: `isAddressServiceError` (`core/address/address.service.ts:45`), `isRouteServiceError` (`core/trips/route.service.ts:27`) e `isPublishFailedError` (`core/trips/trip.service.ts:142`) são exportados pelo `core/`.

Prejuízo concreto:
- A lista é um `readonly RideErrorCode[]` escrito à mão, e o compilador não acusa quando falta um código.
- A Tarefa 8 (mesma página, fluxo do passageiro) e as próximas histórias tendem a criar códigos em `RideErrorCode`.
- Se um código novo entrar no `ride.model.ts` e numa só das duas cópias, a tela que ficou sem ele passa a tratar um erro de negócio como defeito interno. Ela chama o `ErrorHandler` e troca a mensagem da spec pela genérica "Algo deu errado...". Os testes de uma tela não pegam o esquecimento na outra.

Como resolver: exportar um único reconhecedor de `core/rides/` (por exemplo, ao lado de `rideError` no `ride.service.ts` ou no `ride.model.ts`), de preferência derivado de um `Record<RideErrorCode, …>` ou de um `as const` para que o compilador exija todos os códigos. As duas páginas passam a usá-lo.

## Sugestões (não bloqueiam)

- **A lista some enquanto recarrega:** `my-trips-page.ts:181`. O `startWith({ status: 'loading' })` em `loadReceived()` também vale para as recargas depois de uma decisão. Cada "Aceitar" ou "Recusar" (e cada recusa por lotada, cancelada ou já saiu) troca a lista inteira por "Carregando os pedidos recebidos..." até a resposta chegar. O alerta do pedido também some nesse intervalo, porque está dentro do `@for`. Uma saída é aplicar o `startWith` só na primeira carga ou manter a última lista carregada durante a recarga.
- **Lista desatualizada depois de um defeito:** `my-trips-page.ts:146-153`. Quando a decisão falha por defeito (por exemplo, o `RideService` lança `Error` porque o pedido não está mais `pending`, `ride.service.ts:382`), a lista não é recarregada. Um pedido já decidido em outra aba continua com "Aceitar" e "Recusar", e cada toque repete o defeito. Recarregar a lista também nesse caso (como já acontece para os códigos que não são `RIDE_FAILED`) mostraria a situação real.
- **Duas fontes para o mesmo texto:** `my-trips-page.ts:17`. `EMPTY_RECEIVED_MESSAGE` é exportado, mas o spec redefine o texto em vez de importá-lo. Isso é aceitável, porque o teste fica preso ao texto da spec. Se for proposital, o `export` pode sair. Se não for, vale importar no teste.
- **Padrão de nomes dos manipuladores:** `onAccept`, `onDecline` e `onRetryReceived` são públicos, enquanto o restante da classe é `protected`. Isso não prejudica, mas tornar os três `protected` seguiria o padrão das outras propriedades usadas no template.

## Observações fora do escopo deste diff

- **Mesma duplicação em telas de viagens:** há uma duplicação parecida, já existente, de `isTripServiceError` em `features/trips/trips-page.ts:66` e `features/trips/trip-form/trip-form-page.ts:103`, com critérios diferentes entre as duas cópias. É candidata a Issue de manutenção para centralizar o reconhecimento em `core/trips/`.
- **Tabela de rotas sem a US08:** o `docs/architecture.md` §6 (mapa de domínios e rotas) ainda não tem a linha da US08 (`/my-trips`, `MyTripsPage`, `RideService.listReceivedRequests`/`accept`/`decline`, coleções `rideRequests` e `reservations`). O `plan.md` não prevê nenhuma tarefa que atualize esse documento. Vale o usuário decidir em qual tarefa isso entra antes do PR.
- **Para o revisor de conformidade:** o rótulo "Aguardando confirmação do passageiro" (`my-trips-page.ts:31`) é diferente do texto da tabela "Situações de um pedido" da spec ("Aguardando sua confirmação"). O comentário no código justifica a troca pela perspectiva do motorista. Decidir se isso é aceitável cabe à revisão de conformidade, não a esta.
