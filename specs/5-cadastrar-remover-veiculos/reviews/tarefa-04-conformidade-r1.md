# Parecer de Conformidade — Tarefa 4
**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA5: sem viagem futura ativa, executa `DELETE /vehicles/:id`, remove o item da lista e libera espaço no limite de 3 | atendido | `vehicle.service.ts` `removeVehicle` (`tap` com filter); `vehicle.service.spec.ts` (teste CA5 verifica `hasReachedLimit()` false); `vehicles-page.spec.ts` (item some e aparece `0/3`) |
| CA6: viagem futura ativa (status diferente de cancelled/completed e `departureAt` no futuro) impede o `DELETE`, mantém o veículo e exibe a mensagem literal | atendido | `vehicle.service.ts` (filtro de status e data, `throwError(blockedError)`); `vehicle.service.spec.ts` (`expectNone` no DELETE, código e mensagem, lista intacta); `vehicles-page.spec.ts` (mensagem exibida, veículo mantido) |
| CA6: o filtro ignora viagens canceladas, concluídas e passadas | atendido | teste CA5 do service, com viagens cancelled, completed e uma agendada no passado |
| CA9: bloqueia cliques repetidos durante a remoção | atendido | `vehicles-page.ts` (`removingVehicleId` com guard); `vehicles-page.html` (`[disabled]` e `[loading]`); `vehicles-page.spec.ts` (botão desabilitado e segundo clique sem requisição extra, verificado por `httpMock.verify`) |
| CA9: falha de rede na consulta de `trips` ou no `DELETE` mantém o veículo, encerra o carregamento e mostra "Não foi possível conectar ao servidor…" | atendido | `vehicle.service.ts` (`catchError` nos dois pontos); `vehicles-page.ts` (reseta o estado e define `removeError`); specs do service (consulta e DELETE) e da página (botão reabilitado) |
| Abandono: servidor indisponível na remoção deixa o veículo visível e avisa o usuário | atendido | mesmos pontos do CA9 |
| Testes e lint | atendido | `/tmp/tarefa-04-tests.log`: 33 testes passam, lint sem erros |

## Apontamentos
(nenhum)

Observações, sem reprovar:
- A mensagem de erro de remoção usa `role="alert"` com `p-message`, o que é compatível com a spec.
- Os arquivos alterados são exatamente os previstos na tarefa e não há escopo extra.
- Os termos `Vehicle`, `Trip`, `vehicleId`, `departureAt` e `status` seguem o glossário de `docs/architecture.md`.

