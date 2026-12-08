# Parecer de Conformidade: Tarefa 3

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA4: o passageiro confirmado continua vendo placa e cor, agora lidas do Supabase | atendido | `apps/web/src/app/core/rides/ride.service.ts:643-670` (`vehicleOf`). O teste em `ride.service.spec.ts` (#36 CA4) confere a tabela `vehicles`, as colunas `license_plate,color`, o filtro `id`, o mapeamento e que o `GET /vehicles` não é chamado |
| Pedido do plano: sem reserva confirmada, o Supabase nem é chamado | atendido | `ride.service.spec.ts` usa `expect(database.from).not.toHaveBeenCalled()` em três casos: sem reserva, viagem que já saiu e sem sessão |
| CA4 de ponta a ponta na tela | atendido | `trip-detail-page.spec.ts` (`answerVehicle`) e `app.spec.ts` (US08) |
| Abandono / CA5: o Supabase recusa ou a rede cai | atendido | `ride.service.ts`: `catchError` converte para `RIDE_FAILED`. Há testes para `fail()` e `reject()` |
| Apontamento 1 da r1 (aceito): veículo ausente virava `null` sem nenhum erro | atendido | `ride.service.ts:662-664`: uma resposta vazia agora gera `RIDE_FAILED_ERROR`. O teste em `ride.service.spec.ts:1986` passou de "should give null" para "should normalize to RIDE_FAILED when the vehicle is not in Supabase" e confere `outcome.error` igual a `RIDE_FAILED` e `vehicle` indefinido |

Testes: os 2 arquivos rodaram e os 203 testes passaram, com o comando do despacho.

## Apontamentos
Nenhum.

Observação, não é apontamento: como na r1, o diff também mexe em `app.spec.ts` e `trip-detail-page.spec.ts`. Essas mudanças só trocam o dublê HTTP pelo dublê do Supabase. Nenhum comportamento foi acrescentado.

Não gravei este parecer em arquivo porque sou somente leitura. Cabe ao fluxo salvá-lo em `/home/user/bora-la-utfpr/specs/36-veiculos-no-supabase/reviews/tarefa-03-conformidade-r2.md`.
