# Plano — Issue #6

## Decisões técnicas

- **Regras de Angular e estilo:** as mesmas da US04 e da US07 (`.agents/rules/01-angular-strict-rules.md`): standalone, Signals, `inject()`, `@if`/`@for`, Reactive Forms tipados, PrimeNG, estilos só em `apps/web/src/styles.css` com tokens.
- **Rota:** `features/trips/trips.routes.ts` ganha `new` (antes de `:tripId`) → `TripFormPage`. O cabeçalho do `AppShell` ganha o link "Oferecer carona" → `/trips/new`.
- **Endereço pela ViaCEP (ID20):** `core/address/address.service.ts` com `lookupCep(cep)` → `GET https://viacep.com.br/ws/<cep>/json/`. Converte para `Address { street, neighborhood, city, state }`. `{ erro: true }` vira `{ code: 'CEP_NOT_FOUND' }`; falha HTTP vira `{ code: 'CEP_SERVICE_UNAVAILABLE' }`. Só erros HTTP são traduzidos (lição da US07). Sem token: API pública.
- **Rota de exemplo:** `core/trips/route.service.ts` com `calculateRoute(placeId, direction)`: busca o ponto (`GET /places/:id`) e o campus, e devolve uma linha com alguns pontos entre os dois (na ida, do ponto ao campus; na volta, o contrário). Falha vira `{ code: 'ROUTE_FAILED' }`. `// TODO #22` (OpenRouteService na E3).
- **Publicação:** `TripService.publishTrip(input)` → `POST /trips` com `driverId` da pessoa de demonstração, `vehicleId`, `direction`, `origin`/`destination` (campus fixo conforme o sentido, RN06), `meetingAddress`, `route`, `departureAt` (data + horário locais em ISO), `offeredSeats`, `status: 'scheduled'`. Falha HTTP vira `{ code: 'PUBLISH_FAILED' }`.
- **Veículos (ID15):** a tela usa o `VehicleService` que já existe (o mesmo de "Meus veículos") para listar só os veículos da pessoa e saber se ela tem algum.
- **Formulário:** `features/trips/trip-form/trip-form-page.ts` (+ `.html`, `.spec.ts`), Reactive Form tipado: `direction`, `cep`, `street`, `number`, `neighborhood`, `city`, `placeId`, `date`, `time`, `vehicleId`, `offeredSeats`. Validador das vagas depende do veículo escolhido; validador de saída no passado olha data + horário. Signal `route` guarda a rota calculada; mudar `direction` ou `placeId` limpa a rota. "Publicar" desabilitado com formulário inválido, sem rota ou enviando.
- **Contrato do `db.json`:** `trips` aceita o campo novo `meetingAddress` (texto). Nenhuma coleção nova.

## Tarefas

- [x] **Tarefa 1 — Abrir a tela de oferecer carona com os veículos da pessoa**
  - Cobre: CA9, CA2 (campus fixo pelo sentido).
  - Teste primeiro: `trip-form-page.spec.ts` prova que, sem veículos, aparece "Cadastre um veículo antes de oferecer uma carona." com link para `/vehicles/new` e sem formulário; com veículos, o seletor só mostra os da pessoa, e o campus aparece como destino na ida e origem na volta, sem campo editável; `app.spec.ts` prova o link "Oferecer carona" no cabeçalho.
  - Arquivos previstos: `trips.routes.ts`, `layout/app-shell.html`, `app.spec.ts`, `features/trips/trip-form/trip-form-page.ts`, `.html`, `.spec.ts`, `styles.css`.

- [x] **Tarefa 2 — Validar os campos, as vagas pelo veículo e a saída no futuro**
  - Cobre: CA3, CA5, CA10.
  - Teste primeiro: `trip-form-page.spec.ts` prova cada mensagem de campo obrigatório, vagas de 1 até a capacidade (trocar para veículo menor mostra o erro), saída no passado com "A saída precisa ser depois de agora.", botão "Publicar" desabilitado com erro, e que sair da tela não faz nenhum `POST`.
  - Arquivos previstos: `trip-form-page.ts`, `.html`, `.spec.ts`, `styles.css`.

- [x] **Tarefa 3 — Preencher o endereço pelo CEP com a ViaCEP**
  - Cobre: CA8.
  - Teste primeiro: `address.service.spec.ts` prova o `GET https://viacep.com.br/ws/85053525/json/`, a conversão para `Address`, CEP inexistente e ViaCEP fora do ar; `trip-form-page.spec.ts` prova "Informe um CEP com 8 números.", o preenchimento de rua, bairro e cidade, as duas mensagens de falha e que os campos continuam editáveis à mão.
  - Arquivos previstos: `core/address/address.model.ts`, `address.service.ts`, `address.service.spec.ts`, `trip-form-page.ts`, `.html`, `.spec.ts`.

- [x] **Tarefa 4 — Calcular a rota de exemplo e liberar a publicação**
  - Cobre: CA1, CA6.
  - Teste primeiro: `route.service.spec.ts` prova a rota do ponto ao campus na ida e do campus ao ponto na volta, e a falha como `ROUTE_FAILED`; `trip-form-page.spec.ts` prova que "Calcular rota" mostra a rota e libera "Publicar", que mudar sentido ou ponto bloqueia de novo, e que a falha mostra a mensagem de rota sem apagar os campos.
  - Arquivos previstos: `core/trips/route.service.ts`, `route.service.spec.ts`, `trip-form-page.ts`, `.html`, `.spec.ts`.

- [ ] **Tarefa 5 — Publicar a viagem e abrir o detalhe dela**
  - Cobre: CA4, CA7.
  - Teste primeiro: `trip.service.spec.ts` prova o `POST /trips` com o corpo certo (campus no lugar certo, `status: 'scheduled'`, data e hora em ISO) e a falha como `PUBLISH_FAILED`; `trip-form-page.spec.ts` prova a ida para `/trips/<id>` depois de publicar, o botão desabilitado durante o envio (sem clique duplo) e, na falha, a mensagem com os campos mantidos e nova tentativa possível; a viagem publicada passa no filtro da busca da US07.
  - Arquivos previstos: `core/trips/trip.model.ts`, `trip.service.ts`, `trip.service.spec.ts`, `trip-form-page.ts`, `.html`, `.spec.ts`.

## Critérios sem tarefa

