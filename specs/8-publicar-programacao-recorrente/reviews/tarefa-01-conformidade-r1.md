# Parecer de Conformidade — Tarefa 1

**Veredito:** APONTAMENTOS

Testes: `cd apps/web && npx ng test --watch=false`: 16 arquivos, 186 testes, todos passando. Pelo diff, o `trip-form-page.spec.ts` só ganhou linhas (+190 / -0). Nenhum teste da US05 foi alterado.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA10: com "Viagem Avulsa", a tela funciona exatamente como na US05 e os testes da US05 continuam passando | atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:284` (controles da programação desabilitados por padrão), `:481` (`syncScheduleControls`); testes em `trip-form-page.spec.ts:280` e `:377`; os testes da US05 seguem sem mudança, de `:421` em diante |
| Tela: "Viagem Avulsa" (padrão) / "Recorrente (Semestre)" no topo | atendido | `trip-form-page.html:25-35`, `trip-form-page.ts:113`; teste `spec.ts:280` |
| Tela: com recorrente, a data vira "Começa em" | atendido | `trip-form-page.html:161`; teste `spec.ts:302` |
| Tela: dias de segunda a sábado | atendido | `trip-form-page.ts:103`, `trip-form-page.html:170-180`; teste `spec.ts:302` |
| CA3 (parte de tela): por padrão um único horário vale para todos os dias marcados | atendido | `trip-form-page.ts:284` (`sameTime` começa em `true`), `trip-form-page.html:199-206`; teste `spec.ts:302` |
| CA2 (parte de tela): "Horário diferente por dia" mostra um horário para cada dia marcado e esconde o único | atendido em comportamento; o nome da opção diverge (apontamento 2) | `trip-form-page.html:188-196` e `:207-223`; teste `spec.ts:345` |
| Aviso "Válido até <DD/MM/AAAA>" abaixo dos dias, com a data da última ocorrência | não atendido (apontamento 1) | `trip-form-page.html:181-185`, `trip-form-page.ts:124-137`; teste `spec.ts:329` e `:336` |
| Voltar para "Viagem Avulsa" esconde tudo isso | atendido | `trip-form-page.html:168`, `:199`; teste `spec.ts:377` |

Sobre as três decisões que o implementador relatou:
- **`scheduleForm` separado:** está conforme. A spec não define como os formulários se organizam. Deixar o `tripForm` intacto é justamente o que protege o CA10, e o teste `spec.ts:377` mostra que os controles escondidos não bloqueiam a viagem avulsa.
- **Cálculo aproximado do "Válido até":** não está conforme. Veja o apontamento 1.
- **Rótulo "Frequência":** não reprovo. É só o nome visível do grupo, exigido pelo `ariaLabelledBy` (`trip-form-page.html:26`). Não acrescenta nenhum comportamento que a spec não peça. Se o protótipo do Stitch não tiver esse rótulo, quem decide se ele fica é o usuário.

## Apontamentos
1. **"Válido até" mostra uma data que não é de nenhuma viagem, o teste fixa esse valor errado e o plano não prevê quem vai corrigir** — `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:124-137`, `trip-form-page.spec.ts:329` e `:336`
   Critério violado: spec, linha 29: "Abaixo dos dias aparece o aviso "Válido até <DD/MM/AAAA>" com a data da última ocorrência." A linha 31 diz ainda: "Uma viagem para cada dia marcado, de "Começa em" até seis meses depois da primeira viagem (RN11)."
   Evidência: `approximateValidUntil` pega a primeira ocorrência e soma 6 meses com `setMonth` (`:135`). O resultado quase nunca cai num dia marcado. No próprio teste, só a quarta-feira está marcada e a primeira é 06/03/2030. A tela mostra "Válido até 06/09/2030", mas 06/09/2030 é uma sexta (`getDay()` = 5). A última quarta dentro dos seis meses é 04/09/2030. O mesmo acontece em `:336`: 13/09/2030 é sexta, e o certo seria 11/09/2030. O teste exige um valor que contraria a spec, então ele não prova o critério. Ele ainda trava o comportamento errado. O comentário diz que a "Tarefa 3 a troca", mas a Tarefa 3 do `plan.md` (linhas 30-33) só lista `core/trips/recurrence.ts` e `recurrence.spec.ts`. Nenhuma tarefa futura prevê trocar o cálculo em `trip-form-page.ts` nem corrigir essas asserções. Do jeito que o plano está, a aproximação ficaria no produto final. Há dois caminhos: corrigir agora, mostrando a data de fato da última ocorrência, ou registrar a troca no plano. Os dois dependem da triagem do usuário, porque mexer no plano é decisão dele.

2. **A opção do CA2 não aparece na tela com o nome que a spec dá** — `apps/web/src/app/features/trips/trip-form/trip-form-page.html:188-196`
   Critério violado: spec, linha 30: "A opção "Horário diferente por dia" mostra um campo de horário para cada dia marcado (CA2)." CA2, linha 53: "Dado que escolhi "Horário diferente por dia"…"
   Evidência: a opção que a pessoa aciona é um interruptor chamado "Mesmo horário para todos os dias", que já vem ligado. "Horário diferente por dia" só aparece como `legend` (`:209`), depois que esse interruptor é desligado. Ninguém escolhe algo com o nome da spec. O teste `spec.ts:345` diz provar "with 'Horário diferente por dia'", mas na verdade clica em `#trip-form-same-time`. O comportamento (horário único por padrão, um horário por dia marcado quando o interruptor está desligado) está certo. Só o nome diverge. Não achei o protótipo no repositório. Se o Stitch usa "Mesmo horário para todos os dias", o usuário pode recusar este apontamento citando o protótipo, como fez no ajuste registrado na spec, linhas 66-68.
