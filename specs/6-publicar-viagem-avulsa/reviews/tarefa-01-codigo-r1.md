# Parecer de Código — Tarefa 1

**Veredito:** APROVADO

Verificação: `npx ng test --watch=false` passou (14 arquivos, 121 testes). `npx ng lint` passou sem erros. Diff revisado: `git diff 3cd3034084f97dcb74fc24c9312f9020af613aed` (7 arquivos, +407/-3). Bash usado só para diff, testes e lint, sem alterar arquivo.

O código segue o architecture.md:
- A rota é lazy (`loadComponent`), e `new` vem antes de `:tripId` (§4).
- O componente é standalone, sem `standalone: true`, e usa `inject()`.
- Os dados chegam por Signals do `VehicleService` (§2.1). O componente não faz chamada HTTP.
- O formulário é um Reactive Form tipado (`nonNullable`). A ponte RxJS para Signal usa `toSignal`, e origem e destino vêm de `computed()`.
- O template usa `@if`/`@else if`.
- As importações respeitam as camadas: a feature importa só `core/`, `shared/` e a própria feature (§3). `layout/` só ganhou um `routerLink`.
- Não há URL de ambiente nem segredo no código de produção. Os testes usam `http://localhost:3000`, como os testes que já existiam.

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
- **`CAMPUS_NAME` está na camada errada para a Tarefa 5** — `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:15`. O plan.md prevê que `TripService.publishTrip` (em `core/trips/`) grave `origin`/`destination` com o campus fixo. Pelo §3, `core/` não importa features. Assim, a Tarefa 5 teria que duplicar a string ou violar a camada. A string também repete o `name` do place `place-utfpr` do `db.json`. Vale levar a constante para `core/trips/` (por exemplo `trip.model.ts`) antes da Tarefa 5.
- **`DIRECTION_OPTIONS` vem do arquivo de outro componente** — `trip-form-page.ts:12` importa de `../trip-search-form/trip-search-form`. Está dentro da mesma feature, então não viola o §3. Mesmo assim, liga a tela de publicar ao componente de busca. Um arquivo de constantes da feature, ou `core/trips/trip.model.ts`, deixaria a dependência explícita.
- **O erro não tem como ser tentado de novo** — `trip-form-page.html:6-9`. O `VehicleService` é `providedIn: 'root'` e carrega uma vez só. Se essa carga falhar, o erro fica até o navegador recarregar a página, mesmo saindo e voltando para `/trips/new`. O §2.1 diz "mostra a mensagem e permite nova tentativa quando aplicável", e o service já tem `reload()`. Não bloqueia porque o mesmo comportamento já existe na `VehiclesPage` e a falha aparece na tela.
- **Teste preso a detalhe interno** — `trip-form-page.spec.ts`, no teste de CA2. Ele troca o sentido com `page.tripForm.controls.direction.setValue('from-campus')`, sem clicar no `p-selectbutton`, e confere `Object.keys(page.tripForm.controls)`. Se o formulário mudar de nome ou de estrutura, o teste quebra sem mudança de comportamento. A asserção negativa sobre `origin`/`destination` também passa à toa se o campo tiver outro nome. Seria melhor clicar na opção "Voltando da UTFPR" e garantir só pelo DOM que não há campo editável com o campus. O teste de veículos já faz assim com o `p-select`.
- **Botão dentro de link** — `trip-form-page.html:13-15`. `<a routerLink><p-button>` coloca um elemento interativo dentro de outro: a tecla Tab para duas vezes e o leitor de tela fica confuso. O padrão foi copiado da `VehiclesPage`. Um `<a>` com a aparência de botão (classe `p-button` ou a diretiva `pButton` no próprio `<a>`) resolve.

## Observações fora do escopo deste diff
- `apps/web/src/app/features/vehicles/vehicles-page.html:9-11` e `:48-50`: o mesmo `<a><p-button></a>` com interativo aninhado. Candidata a Issue de manutenção de acessibilidade.
- `VehicleService` (`apps/web/src/app/core/vehicles/vehicle.service.ts`) e `VehiclesPage`: depois de falhar na carga, nada chama `reload()`. Isso afeta toda tela que usa o service. Candidata a Issue de manutenção sobre a nova tentativa do §2.1.
- `vehicle.service.ts`, comentário `// TODO #6`: com esta tarefa a tela já usa `vehicles()`, mas não `canOfferTrips()`, que continua sem uso. Conferir no fim da Issue #6 se o TODO pode sair.
