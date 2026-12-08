# Parecer de Conformidade — Tarefa 1

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA9: sem veículo, `/trips/new` mostra "Cadastre um veículo antes de oferecer uma carona." com link para `/vehicles/new` e não mostra o formulário | atendido | `apps/web/src/app/features/trips/trip-form/trip-form-page.html:10-16`; teste em `trip-form-page.spec.ts:70-79` (verifica a mensagem, `a[href="/vehicles/new"]` e que `form` é null) |
| Tabela "Veículo": a lista traz só os veículos da pessoa e vem do mesmo serviço de "Meus veículos" | atendido | `trip-form-page.ts:42-47` usa `VehicleService`; o teste `trip-form-page.spec.ts:91-121` devolve um veículo de outra pessoa (`user-other-2`), abre o overlay do `p-select` e confirma que aparecem só as duas opções da pessoa ativa |
| CA2: o campus Guarapuava é o destino na ida e a origem na volta, e não dá para trocá-lo | atendido | `trip-form-page.ts:64-70` calcula origem e destino a partir do sentido. O campus aparece como texto em `dl/dd` (`trip-form-page.html:31-40`) e não é controle do formulário. O teste em `spec.ts:123-144` alterna o sentido e confirma que não existe controle `origin`/`destination` nem input com o nome do campus. O nome bate com o place `place-utfpr` em `/home/user/bora-la-utfpr/db.json:137` |
| Tabela "Tela": `/trips/new` dentro do layout comum, com o link "Oferecer carona" no cabeçalho | atendido | `trips.routes.ts` ganhou a rota `new` antes de `:tripId`; `layout/app-shell.html:4-6`. Em `app.spec.ts`, o teste novo clica no link, confirma a URL `/trips/new`, o h1 "Oferecer carona" e que não houve requisição a `/trips/new`, ou seja, a rota não caiu no detalhe da viagem |
| Sentido: "Indo para a UTFPR" / "Voltando da UTFPR" | atendido | Reaproveita `DIRECTION_OPTIONS`; teste em `spec.ts:146-152` |
| CA1, CA3–CA8, CA10 (validações, CEP, rota, publicação, abandono) | fora desta tarefa | Ficam para as Tarefas 2 a 5, como diz o despacho |

Testes: `npx ng test --watch=false` passou, com 14 arquivos e 121 testes.

Os estados de carregamento e de erro do serviço (`trip-form-page.html:4-9`) não inflam o escopo. Eles impedem que a orientação de "sem veículo" apareça enquanto a lista carrega ou quando a consulta falha, o que protege o próprio CA9. Também há teste para o carregamento, em `spec.ts:81-89`.

Os termos do código (`direction`, `vehicleId`, `Vehicle`, `passengerCapacity`) batem com o glossário de `docs/architecture.md` §5.1.

## Apontamentos

