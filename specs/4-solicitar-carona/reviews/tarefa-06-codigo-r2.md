# Parecer de Código: Tarefa 6, rodada 2

**Issue:** #4 (US08, solicitar carona)
**Régua:** `docs/architecture.md`
**Diff:** `git diff --cached HEAD -- apps` tem 10 arquivos, +581 / −16. Em relação à rodada 1 entraram 2 arquivos novos, `features/auth/sign-in/sign-in.ts` e `sign-in.spec.ts`, que trazem a correção do apontamento A de conformidade (`tarefa-06-decisoes-r1.md`).
**Verificação:**
- `sign-in.spec.ts`: 29 de 29 testes passando.
- Suíte inteira (`npx ng test --watch=false`): 37 arquivos e 699 testes, todos passando. Eram 694 na r1; a diferença de 5 corresponde aos casos novos do `sign-in.spec.ts`.
- `npx ng lint`: "All files pass linting."

**Veredito:** APROVADO

## Apontamentos (bloqueiam)

Nenhum.

O que conferi na correção:

- **Redirecionamento aberto.** Em `sign-in.ts:151-159`, `destination()` passou a chamar `isInternalPath(returnUrl)` antes de qualquer outra coisa. Endereço que não seja caminho interno (`https://…`, `//…`, `/\…`, `javascript:`, relativo ou vazio) sempre manda para `/trips`, pode a conta dirigir ou não. A regex `TRIP_DETAIL_PATH` (`sign-in.ts:30`) tem âncora em `^\/trips\/` e só roda depois dessa barreira, então não abre nenhum destino externo novo. O destino continua indo para `router.navigateByUrl`, que navega dentro do app e não troca `location`. O teste novo "still ignores a returnUrl that is not an internal path when the account cannot drive" (`//malicioso.example/trips/trip-1`) prova a proteção no ramo novo. Os casos antigos de `CA1 — ida depois de entrar` seguem cobrindo o ramo de quem pode dirigir.
- **A regra da US02 continua valendo.** Conta pendente ou bloqueada com `returnUrl` em `/vehicles`, `/trips/new` ou `/trips/new?from=menu` ainda vai para `/trips`. O `it.each` em `sign-in.spec.ts` fixa isso. `/trips/<id>/edit` não casa com a regex, porque o `[^/?#]+` para na barra, e cai em `/trips`.
- **Formas de escapar da regex não abrem tela de motorista.** `/trips/new;x=1` (matrix param) e `/trips/%6Eew` passam pela regex, mas o Angular resolve esses endereços para a rota `new`. Ela está protegida por `signedInGuard` e `driverGuard` (`features/trips/trips.routes.ts:11`), e o `driverGuard` devolve a conta pendente ou bloqueada para `/trips`. A barreira de verdade continua no guard (§4: "guards funcionais controlam o acesso na navegação"), então isso não é falha.
- **Camadas e sintaxe (§2, §2.1, §3).** A mudança fica toda no componente: lê `canDrive()` do `AuthService` por `inject()` e não acessa servidor. `sign-in.ts` não importa nada de `features/trips`. Nenhum padrão do §2 foi quebrado.
- **O resto do diff** (`trip-detail-page.*`, `trip.service.*`, `trip.model.ts`, `auth.ts`, `styles.css`) já tinha sido aprovado na r1. Pela contagem de testes e pela lista de arquivos, a correção não mexeu nele.

## Sugestões (não bloqueiam)

- **Referência errada de história nos comentários.** `sign-in.ts:149` e o comentário antes do `it.each` de "goes back to the trip detail" em `sign-in.spec.ts` citam "US04 CA11". O critério é o CA11 da **US08** (Issue #4). A US04 é a de veículos (§4 do architecture, `/vehicles`). Quem seguir a referência para entender por que conta pendente volta ao detalhe vai cair na spec errada. Basta trocar para "US08 CA11".
- **O `it.each(['e-mail pendente', 'conta bloqueada'])` roda o mesmo cenário duas vezes.** O rótulo é ignorado (a função não recebe parâmetro) e os dois casos só fazem `canDrive.set(false)`. O relatório de testes mostra dois cenários, mas a cobertura é de um. A diferença entre pendente e bloqueada está no `AuthService`, não no `SignIn`. Um único `it` ("cannot drive") diria a verdade sobre o que está sendo provado.
- **A regex repete, em texto, um pedaço da tabela de rotas.** `TRIP_DETAIL_PATH` sabe que `/trips/new` é tela de motorista e que `/trips/:id` é pública, e isso também está em `trips.routes.ts`. Hoje o efeito de uma divergência é pequeno, porque os guards seguram o acesso, como mostrado acima. Mas se o caminho do detalhe mudar ou surgir outra rota estática pública sob `/trips/`, a regex fica desatualizada sem nenhum teste avisar. Há duas alternativas, ambas para avaliar depois e não nesta rodada. Uma é decidir pelo resultado de `router.parseUrl(returnUrl)`, olhando os segmentos. A outra é sempre devolver o `returnUrl` interno e deixar o `driverGuard`, que já manda conta pendente ou bloqueada para `/trips`, cuidar das telas de motorista.
- **Faltam dois casos de teste no ramo novo:** `/trips/trip-1/edit` e `/trips/trip-1?x=1` com conta que não dirige. O primeiro deve ir para `/trips`, o segundo deve voltar ao detalhe. Os dois deixariam a fronteira da regex documentada.
- Continuam valendo as sugestões da r1 que não foram promovidas: exportar `isRideServiceError`, a leitura da sessão repetida e os testes da tela presos à sequência HTTP do `RideService`.

## Observações fora do escopo deste diff

- `apps/web/src/app/core/auth/auth.ts:208` ainda tem `// TODO #9`, mesmo com a US07 já implementada. É candidato a Issue de manutenção, como já registrado na r1.
- O §6 do `docs/architecture.md` ainda não registra a US08 nem a exceção de `returnUrl` para o detalhe da viagem no `SignIn`. A atualização é esperada no fechamento da Issue.

Arquivos revisados nesta rodada:
- `/home/user/bora-la-utfpr/apps/web/src/app/features/auth/sign-in/sign-in.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/auth/sign-in/sign-in.spec.ts`
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips.routes.ts` (só leitura, para conferir os guards)
- `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.guards.ts` (só leitura, para conferir os guards)
- O restante do diff da Tarefa 6, já revisado na r1
