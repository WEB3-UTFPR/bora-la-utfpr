# Parecer de Conformidade — Tarefa 5

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA6: um resolver busca a viagem antes de a tela aparecer | atendido | `apps/web/src/app/features/trips/trip-detail/trip.resolver.ts:13-26`, `apps/web/src/app/features/trips/trips.routes.ts` (`resolve: { resolvedTrip: tripResolver }`) |
| CA6: o detalhe usa a viagem resolvida sem buscar de novo | atendido | `trip-detail-page.ts` (`attempt === 0 && resolved` → `loaded`). O teste "should show the trip fetched by the resolver without fetching it again" usa `expectNone` para `/trips/trip-1` e para as reservas |
| CA7 (viagem inexistente): vai para "Página não encontrada" | atendido | O resolver devolve `RedirectCommand('/not-found', { skipLocationChange: true })` só para `TRIP_NOT_FOUND`. O teste da página confirma `NotFoundPage`, o texto e que o endereço digitado continua na barra. A rota `not-found` existe em `app.routes.ts:37` |
| Ampliação de 08/12: `getPublicTrip` tem código próprio para 404; cancelada, lotada e já saída continuam com o aviso de indisponível (US07 CA5) | atendido | `trip.model.ts` (`TRIP_NOT_FOUND`), `trip.service.ts` (`NOT_FOUND_ERROR`, que mantém `TRIP_UNAVAILABLE_MESSAGE`). Testes do resolver (`TRIP_UNAVAILABLE` → `null`) e da página (aviso para cancelada) |
| Falha de rede devolve `null` (abandono: a rede cai) | atendido | `trip.resolver.spec.ts`. O teste da página confirma que "Tentar novamente" aparece depois de o resolver devolver `null` |

Testes: os 3 arquivos e os 122 testes passaram (`ng test` com os três `--include` do despacho).

## Apontamentos

Observação, não é apontamento: `apps/web/src/app/app.spec.ts` foi alterado, e ele não está nos arquivos previstos. A mudança fica só na infraestrutura de teste: o helper `stabilize()` responde às requisições feitas enquanto a navegação espera o resolver. Não acrescenta comportamento de produção, por isso não é escopo inflado.
