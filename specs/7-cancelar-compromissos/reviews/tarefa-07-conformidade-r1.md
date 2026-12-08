# Parecer de Conformidade — Tarefa 7

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Decisão "Onde o motorista cancela": "Minhas viagens" ganha "Viagens que ofereço" com as viagens futuras e agendadas do motorista | atendido | apps/web/src/app/core/trips/trip.service.ts (`listMyOfferedTrips`, filtro por `driverId` da sessão, `status === 'scheduled'`, `departureAt > now`, ordena da mais próxima para a mais distante); teste em trip.service.spec.ts `listMyOfferedTrips (US11)`, com relógio falso em 2099-01-15 06:00 (linha 113), de modo que `trip-gone` (05:59) fica de fora de verdade |
| Cada viagem com link para o detalhe (`/trips/:tripId`) | atendido | apps/web/src/app/features/my-trips/my-trips-page.html (`[routerLink]="['/trips', trip.id]"`); my-trips-page.spec.ts confere `href` `/trips/trip-1` e `/trips/trip-2` |
| Mensagem "Você não tem viagens agendadas." | atendido | my-trips-page.ts (`EMPTY_OFFERED_TRIPS_MESSAGE`); my-trips-page.spec.ts, teste do estado vazio |
| Falha com nova tentativa (erro normalizado; defeito interno vai para o `ErrorHandler`) | atendido | my-trips-page.ts (`offered`, `onRetryOfferedTrips`); trip.service.spec.ts normaliza falha de rede e 500 em `NETWORK_ERROR`; my-trips-page.spec.ts cobre "Tentar novamente" e o defeito interno |
| Sem sessão, nada é consultado | atendido | trip.service.spec.ts, "should not list anything without a session" |
| `app.spec.ts` só responde à consulta nova | atendido | apps/web/src/app/app.spec.ts:459-461 |
| Testes rodam | atendido | `npm run test:ci`: 41 arquivos, 866 testes passando |

Nenhuma violação bloqueante de `docs/architecture.md` encontrada: a tela usa o serviço de `core/trips`, e as falhas HTTP chegam à tela como `TripServiceError` normalizado.

## Apontamentos

