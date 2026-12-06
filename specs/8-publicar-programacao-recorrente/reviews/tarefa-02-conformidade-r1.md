# Parecer de Conformidade — Tarefa 2

**Veredito:** APONTAMENTOS

O implementador tem razão sobre a premissa: pela spec, a regra "Nenhuma viagem cai depois de agora" não tem como acontecer. A checagem dele, porém, não registra isso. Ela inventa uma regra mais estreita, que só olha a primeira semana. Essa regra bloqueia programações que a spec manda publicar, e um teste passou a exigir esse comportamento.

Testes: `cd apps/web && npx ng test --watch=false` passou: 16 arquivos e 191 testes, os da US05 incluídos.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA6: nenhum dia marcado mostra "Escolha pelo menos um dia da semana." e desabilita "Publicar" | atendido | `trip-form-page.ts:256`, `trip-form-page.ts:450-455`, `trip-form-page.html:184`, teste em `trip-form-page.spec.ts:486` |
| CA6: horário único vazio mostra "Informe o horário de saída." e desabilita "Publicar" | atendido | `trip-form-page.html:209`, teste em `trip-form-page.spec.ts:502` |
| CA6: horário de um dia vazio mostra "Informe o horário de <dia>." e desabilita "Publicar"; o horário único escondido não bloqueia | atendido | `trip-form-page.ts:66-69`, `trip-form-page.ts:433-447`, `trip-form-page.html:227`, teste em `trip-form-page.spec.ts:514` |
| CA6: "Começa em" no passado mostra "A programação precisa começar hoje ou depois." e desabilita "Publicar"; hoje é aceito | atendido | `trip-form-page.ts:281-283`, `trip-form-page.ts:533-539`, `trip-form-page.html:167`, teste em `trip-form-page.spec.ts:543` |
| CA6: "Começa em" vazio ou outra informação obrigatória (vale a regra da US05 para campos em comum) | atendido | `trip-form-page.ts:101-110`, testes da US05 em `trip-form-page.spec.ts:600` e `:635` |
| CA6: nenhuma ocorrência no futuro mostra "Nenhuma viagem cai depois de agora..." e desabilita "Publicar" | não atendido (regra diverge da spec) | `trip-form-page.ts:156-181`, `trip-form-page.ts:293`, teste em `trip-form-page.spec.ts:560-591` |
| CA6: "Publicar" desabilitado mesmo com a rota calculada | atendido | `trip-form-page.ts:497-506`; todos os testes confirmam "Rota calculada" |
| CA10: viagem avulsa igual à US05 | atendido | `trip-form-page.ts:274-279`; a suíte da US05 continua passando |

## Apontamentos
1. **A checagem de "nenhuma ocorrência no futuro" olha só a primeira semana. Isso bloqueia programações válidas, e um teste exige esse comportamento errado.** Está em `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:167` (`for (let offset = 0; offset < 7; offset++)`) e em `apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts:566-582`.
   Critério violado: spec, tabela "Ocorrências": "Uma viagem para cada dia marcado, de 'Começa em' até seis meses depois da primeira viagem (RN11) [...] Ocorrências cujo horário já passou não são criadas." Também o CA1: "cria uma viagem `scheduled` para cada dia marcado, da primeira ocorrência até seis meses depois dela".
   Evidência: o teste fixa agora em quarta, 06/03/2030, às 10:00, com "Começa em" hoje, só quarta marcada e saída às 08:00. Ele espera a mensagem "Nenhuma viagem cai depois de agora" e "Publicar" desabilitado. Pela spec, a ocorrência de hoje fica de fora e a programação segue com as quartas a partir de 13/03/2030, cerca de 26 viagens. É uma programação válida, e o código a recusa. A tela também se contradiz: `approximateValidUntil` (`trip-form-page.ts:141-154`) mostra "Válido até" com data de setembro de 2030 e, ao mesmo tempo, diz que nenhuma viagem cai depois de agora. O trecho em `spec.ts:580` (por dia, 09:59) tem o mesmo problema.

2. **O relato do implementador procede. Pela spec, a regra "Nenhuma viagem cai depois de agora" nunca dispara. Isso é uma lacuna da spec, e a decisão cabe ao usuário.** Envolve `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:281-293` e `specs/8-publicar-programacao-recorrente/spec.md:45` e `:57`.
   Critério violado: a mensagem da linha 45, com o exemplo "só hoje, com horário que já passou", e o trecho do CA6 "ou nenhuma ocorrência cai no futuro". Pela tabela "Ocorrências", eles não têm como acontecer.
   Evidência: "Começa em" ≥ hoje é obrigatório (`:281`). A checagem só roda com pelo menos um dia marcado e todos com horário (`:290`). A janela vai até seis meses depois da primeira viagem que de fato acontece. Logo, o mesmo dia da semana seguinte sempre cai no futuro. Nenhum dado de entrada válido produz zero ocorrências. Ao perceber isso, o implementador escolheu a regra da "primeira semana", que não está na spec e reduz o CA1. Ele deveria ter parado e levado a dúvida ao usuário. A seção "Dúvidas em aberto" da spec está vazia, então nada autoriza essa leitura.
   Não cabe a este revisor dizer como resolver. Fica registrado que o usuário precisa decidir entre ajustar a spec (retirar ou redefinir a mensagem e o trecho do CA6) e manter a checagem apenas como proteção. Em nenhum dos dois casos ela pode bloquear uma programação que a spec manda publicar.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.spec.ts
- /home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/spec.md
- /home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/plan.md

Nenhum arquivo foi alterado. Este parecer ainda precisa ser gravado em `specs/8-publicar-programacao-recorrente/reviews/tarefa-02-conformidade-r1.md` pelo fluxo.
