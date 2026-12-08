# Parecer de Conformidade — Tarefa 8

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA3: o motorista cancela a viagem e vê "Viagem cancelada. Os passageiros foram avisados."; o botão só aparece para o motorista | atendido | `apps/web/src/app/features/trips/trip-detail/trip-detail-page.ts` (`cancelButton`, `onConfirmCancelTrip`); `trip-detail-page.html` (bloco `cancelButton()`); testes: motorista, outra pessoa e visitante |
| CA4/CA5: "Apenas hoje" aparece só em viagem de programação e é repassada ao serviço (`true`/`false`) | atendido | `trip-detail-page.html` (`[offerOnlyToday]="trip.isRecurring"`); `core/trips/trip.service.ts` (`isRecurring: record.recurringScheduleId != null`); `trip.service.spec.ts` (bloco `isRecurring`); teste `it.each` de CA4/CA5 em `trip-detail-page.spec.ts` |
| CA6: com motivo de menos de três palavras, nada é gravado e a caixa mostra a mensagem | atendido | teste CA6 em `trip-detail-page.spec.ts` (`cancelTrip` não chamado e a mensagem aparece na caixa) |
| CA7 (aviso): o texto da infração é somado ao da viagem cancelada | atendido | `trip-detail-page.ts` (`tripCancelledMessage`); teste CA7 |
| CA10: a falha é informada, a viagem continua como estava, a nova tentativa funciona e o botão fica desabilitado durante o envio | atendido | `trip-detail-page.ts` (`RIDE_FAILED` não recarrega a viagem; o estado `sending` desabilita o botão); dois testes CA10 |
| CA11: mensagens "Este compromisso já foi cancelado." e "Encerrado: a viagem já saiu." | atendido | `trip-detail-page.ts` (mostra `error.message` e recarrega a viagem); teste `it.each` de CA11 |

Testes: `npm run test:ci` — 41 arquivos e 883 testes, todos passando.

Arquitetura: nenhuma violação bloqueante. A tela só consome o `CancellationService`. Erros normalizados são separados de defeito interno, que vai para o `ErrorHandler`. A regra de cancelamento não foi duplicada na tela: a validação do motivo fica no `CancelReasonDialog` compartilhado.

## Apontamentos

