# Parecer de Código: Auditoria final (ajuste TODO #6)

**Veredito:** APROVADO. O ajuste não gera apontamentos que bloqueiam, e a suíte passa.

O ajuste segue o item 1 de `/home/user/bora-la-utfpr/specs/6-publicar-viagem-avulsa/reviews/auditoria-final-decisoes-r1.md`, aceito com a opção "Usar canOfferTrips e tirar o TODO". Revisei o diff no stage (`git diff --cached`, base HEAD 5d5db5c) usando `docs/architecture.md` como régua.

Arquivos alterados:
- `/home/user/bora-la-utfpr/apps/web/src/app/core/vehicles/vehicle.service.ts`: sai o `// TODO #6`, e o `// TODO #8` (US06) continua.
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.ts`: as linhas 177 e 219 passam a usar `canOfferTrips` no lugar de `hasVehicles`.
- `/home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.html`: a linha 10 passa a ler `@else if (!canOfferTrips())`.
- `/home/user/bora-la-utfpr/specs/6-publicar-viagem-avulsa/reviews/auditoria-final-decisoes-r1.md`: arquivo novo com as decisões. É documento, não código.

Testes (`cd apps/web && npx ng test --watch=false`): 16 arquivos e 182 testes, todos passaram.

## Apontamentos (bloqueiam)
Nenhum.

Conferi as regras do `architecture.md`:
- **Camadas (§2.1):** a tela continua lendo o estado do `VehicleService`, que ela recebe por `inject()`. Não chama o servidor direto.
- **Sintaxe (§2):** o template usa `@if`/`@else if` e o estado continua em signals (`computed` no Service).
- **Ponte entre RxJS e signals (§2.1, ID25):** `toObservable(this.canOfferTrips)` continua na fronteira do estado de apresentação. Como `canOfferTrips` é `computed(() => this.hasVehicles())`, `filter(Boolean)` e `take(1)` se comportam como antes: a lista de locais só carrega depois que a página confirma que o motorista pode oferecer carona.
- **Duplicação de regra:** o diff não cria regra nova. Ele passa a usar a regra que já existia no Service (`canOfferTrips`), que é a mesma que `vehicles-page` usa. A tela agora consulta a regra de negócio ("pode oferecer carona?") em vez do fato bruto ("tem veículo?"), que era o objetivo do ajuste.
- **Segredos e URLs no código, erro engolido, abstração para um caso só:** nada disso aparece no diff.
- **Testes:** o diff não altera nenhum teste. A suíte continua passando e nenhum teste quebrou com a troca de nome, o que indica que os testes da tela não dependem de `hasVehicles` (a busca por `hasVehicles` e `canOfferTrips` nos `.spec.ts` de `features/trips/trip-form/` não encontrou nada).

## Sugestões (não bloqueiam)
- **Nome do bloco "sem veículo":** o `aria-label` da seção em `trip-form-page.html:11` continua "Nenhum veículo cadastrado". Hoje está correto, porque `canOfferTrips` equivale a `hasVehicles`. Se outra regra entrar em `canOfferTrips` mais tarde (por exemplo, bloqueio temporário, RN do PRD), esse texto e a `noVehicleMessage` vão descrever o motivo errado. Hoje isso não causa problema concreto. Cabe registrar na Issue que mudar essa regra.

## Observações fora do escopo deste diff
- `/home/user/bora-la-utfpr/apps/web/src/app/features/vehicles/vehicles-page.ts:32-33` expõe `hasVehicles` e `canOfferTrips` ao mesmo tempo, e o template usa os dois (`vehicles-page.html:26` e `:44`). Hoje são equivalentes, mas usar os dois na mesma tela pode confundir quando `canOfferTrips` ganhar outra condição. Pode virar uma Issue de manutenção (`manutencao`), se a equipe achar relevante.
- O `// TODO #8` (US06) continua em `vehicle.service.ts:90`, como deve: ele pertence a outra Issue.
