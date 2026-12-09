# Parecer de Conformidade — Tarefa 3

**Veredito:** APONTAMENTOS

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA4: o passageiro confirmado continua vendo a placa e a cor, agora lidas do Supabase | atendido | `apps/web/src/app/core/rides/ride.service.ts:643-668`; teste em `ride.service.spec.ts:1973` (confere a tabela `vehicles`, as colunas `license_plate,color`, o filtro `id`, o mapeamento e a ausência de `GET /vehicles`) |
| Pedido do plano: sem reserva confirmada, o Supabase nem é chamado | atendido | `ride.service.spec.ts:1998` (`expect(database.from).not.toHaveBeenCalled()`). O mesmo vale para viagem já saída e para quem não está conectado |
| CA4 de ponta a ponta na tela | atendido | `trip-detail-page.spec.ts` (`answerVehicle`) e `app.spec.ts` (US08 ponta a ponta) |
| Abandono / CA5: rede cai ou o Supabase recusa ao ler o veículo | atendido | `ride.service.ts:654-668` (`catchError` vira `RIDE_FAILED`); testes `fail()` e `reject()` no spec |

Testes: os 2 arquivos e os 203 testes passaram (`ng test` com os dois `--include`).

## Apontamentos
1. **Veículo que não vem na resposta agora vira `null` em silêncio, quando antes virava `RIDE_FAILED`** — `apps/web/src/app/core/rides/ride.service.ts:662-663`; teste novo em `ride.service.spec.ts:1986` ("should give null when the vehicle is not in Supabase")
   Critério violado: CA4, "continuo vendo a placa e a cor" (a spec só troca a origem e diz que as telas não mudam). Também a seção "Abandono no meio": "Sessão do Supabase expira: a chamada vai sem dono e o banco recusa (CA3)".
   Evidência: antes, um veículo que não existia gerava 404 no json-server, que virava `RIDE_FAILED`. Agora uma resposta vazia devolve `null`, que é o mesmo resultado de "não é passageiro confirmado". Com o RLS, uma sessão expirada também volta como lista vazia (CA3). Nesse caso o passageiro confirmado deixa de ver placa e cor sem nenhum erro. A spec não pediu essa mudança de comportamento, então ela precisa de uma decisão sua: aceitar o `null` ou tratar como `RIDE_FAILED`.

Observação, não é apontamento: o diff também altera `app.spec.ts` e `trip-detail-page.spec.ts`, que não estavam entre os arquivos previstos. As mudanças só trocam o dublê HTTP pelo dublê do Supabase, consequência direta da troca, e não acrescentam comportamento.
