# Parecer de Código: Tarefa 2 (Issue #7, US11), rodada 1

**Veredito:** COM APONTAMENTOS

Base da revisão: `git diff f472667c0215731ea3f1d9114f7e3eff088322c0`. O diff muda três arquivos: `apps/web/src/app/core/rides/cancellation.service.ts`, `apps/web/src/app/core/rides/cancellation.service.spec.ts` e `apps/web/src/app/core/rides/ride.model.ts`.

Verificações:
- `npm run test:ci`: 40 arquivos e 804 testes, todos passando.
- `npm run lint`: "All files pass linting."
- `npx prettier --check` nos três arquivos: sem divergência.

O que está conforme:
- **Camadas:** o acesso HTTP fica no Service em `core/rides/`, que recebe as dependências por `inject()` e usa `API_BASE_URL` (§2.1, §3). Nenhuma URL está fixa no código.
- **Erros:** só `HttpErrorResponse` vira `RIDE_FAILED`, por `toRideFailed`. Um defeito interno continua propagando, então nenhuma falha é engolida.
- **Ordem das gravações e nova tentativa:** seguem o plano. A infração é procurada por `cancellationId` antes de gravar, e o `infractionCount` é recalculado pela contagem, sem somar 1.
- **Pendências registradas:** o `// TODO #22` e o `// TODO #14` estão no código.

## Apontamentos (bloqueiam)

1. **Mudar o status da reserva quebrou um trecho do `RideService` que tratava toda reserva como confirmada.** Evidência: `apps/web/src/app/core/rides/ride.model.ts:26` e `:40` contra `apps/web/src/app/core/rides/ride.service.ts:234-241`.
   - **O que mudou:** o diff ampliou `Reservation.status` de `'confirmed'` para `ReservationStatus = 'confirmed' | 'cancelled'`.
   - **O trecho afetado:** `RideService.requestRide` busca `reservations?tripId=…&passengerId=…` sem filtrar por status. Depois disso, `if (active || reservations.length > 0)` devolve `ALREADY_REQUESTED`. Até esta tarefa a consulta estava certa, porque toda reserva gravada era confirmada. Com este diff, uma reserva `cancelled` passa a contar como "reserva".
   - **Regra violada:**
     - `docs/architecture.md` §5.1 chama de "Reserva confirmada" o `Reservation`.
     - O §6 (US08) e o plano ("Contrato do `db.json`": "só a confirmada ocupa vaga, como já é hoje") definem que a reserva válida é a que tem `status=confirmed`. Os outros consumidores já filtram assim: `trip.service.ts:395`, `ride.service.ts:395` e `ride.service.ts:551`.
     - O §2.1 diz que uma mudança de contrato deve ser acertada nos Services. Aqui o contrato mudou e um consumidor ficou para trás.
   - **Prejuízo concreto:** um passageiro cancela a reserva (o CA2 que esta tarefa entrega) e depois tenta pedir carona de novo na mesma viagem. Ele recebe "Você já tem um pedido ou reserva nesta viagem." sem ter pedido nem reserva. Isso contraria o CA9 da US08 (`specs/4-solicitar-carona/spec.md:79`, PRD linha 209). Nenhum teste cobre o caso, por isso a suíte passa.
   - **Correção esperada:** acrescentar `&status=confirmed` ou filtrar por status nesse ponto, com um teste que prove o pedido de novo depois de reserva cancelada.
   - **Escopo:** se o usuário entender que isso fica fora da tarefa, precisa virar Issue antes da Tarefa 4, que expõe o botão na tela.

## Sugestões (não bloqueiam)

- **O `infractionCount` conta todas as infrações, não só as do ciclo atual.**
  - `cancellation.service.ts:224-230` grava `infractions?userId=` inteiro.
  - O glossário (`docs/architecture.md` §5.1, parágrafo dos contadores) define o campo como "as infrações acumuladas no ciclo atual".
  - O plano aprovado escolheu a contagem total e hoje ainda não existe ciclo (US12), então não há prejuízo agora. Vale incluir no `// TODO #14` (linhas 197-198) que a recontagem vai precisar respeitar o ciclo quando o bloqueio ou a recuperação zerarem o contador. Do contrário, a US12 herda um contador que nunca volta a zero.
- **O perfil em memória fica desatualizado depois do `PATCH /users/{id}`.** O `PATCH` em `cancellation.service.ts:228` não atualiza o `AuthService.currentUser()`, que continua com o `infractionCount` antigo até a sessão ser restaurada. Hoje nenhuma tela lê esse campo, mas isso também cabe no `// TODO #14`.
- **O `cancelReservations` trata uma reserva como lista.** Em `cancellation.service.ts:237-249`, ele usa `forkJoin` sobre um array, mas o `rideRequestId` é único na reserva (§5.1: "no máximo uma reserva"). O `PATCH` direto de `reservations[0]`, quando existir, seria mais simples e diria a regra no código. O custo hoje é pequeno.
- **Linha longa no JSDoc.** Em `cancellation.service.ts:193` a linha passa da largura das vizinhas, e o Prettier não quebra comentários. É só aparência.
- **Duas constantes de 15 minutos, para regras diferentes.** `LATE_CANCELLATION_MS` (`cancellation.service.ts:35`, RN15, comparação `<`) tem o mesmo valor que `LAST_MINUTE_MS` (`ride.service.ts:123`, RN10, comparação `<=`). Não é duplicação da mesma regra, e os comentários citam a RN de cada uma, então manter separado está correto. Registro apenas para que ninguém as "unifique" numa refatoração futura.

## Observações fora do escopo deste diff

- Nenhuma além do apontamento 1. A consulta sem filtro já existia antes, mas só virou defeito com este diff, por isso entrou como apontamento e não como observação.
