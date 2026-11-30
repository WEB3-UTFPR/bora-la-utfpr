# Plano — Issue #5

## Decisões técnicas

- **Escopo e arquitetura:** implementação da história `US04 — Cadastrar e remover veículos` (Issue `#5`) conforme `specs/5-cadastrar-remover-veiculos/spec.md`, `docs/architecture.md` e `.agents/rules/01-angular-strict-rules.md`.
- **Regras estritas de Angular 21 e estilo (`.agents/rules/01-angular-strict-rules.md`):**
  - Componentes standalone por padrão (**proibido** escrever `standalone: true` no decorator `@Component`).
  - Controle de fluxo exclusivamente com `@if`, `@for` (com `track`) e `@switch`.
  - Estado local com `signal()` e `computed()`; ponte assíncrona RxJS ↔ Signals com `toSignal()` e `toObservable()` na fronteira entre Service e apresentação (ID25).
  - Comunicação entre componentes pai/filho com `input()` e `output()` (ID14); injeção de dependências exclusivamente via `inject()` (ID15).
  - Formulário construído com **Reactive Forms** tipados (`FormGroup`, `FormControl`, `Validators`), mensagens em português e botão de submit desabilitado enquanto inválido ou enviando (ID24).
  - Componentes de UI do **PrimeNG** (`p-button`, `p-inputtext`, `p-message` ou elementos nativos estilizados com classes globais). **Proibido criar arquivos `.css` ou `.scss` por componente** (`styleUrl` / `styles` por componente não devem ser criados; novos componentes não possuem arquivo `.css` próprio): todo estilo adicional vive exclusivamente em `apps/web/src/styles.css` usando apenas variáveis de `docs/design-tokens.md` (`var(--color-*)`, `var(--space-*)`, `var(--font-*)`, `var(--text-*)`).
- **Camada de dados (`core/vehicles/`):**
  - `apps/web/src/app/core/vehicles/vehicle.model.ts`: interfaces tipadas `Vehicle` (`id`, `userId`, `licensePlate`, `color`, `passengerCapacity`), `CreateVehicleInput`, `TripSummary` (`id`, `vehicleId`, `departureAt`, `status`) e `VehicleServiceError` (`code`, `message`, `fieldErrors`).
  - `apps/web/src/app/core/vehicles/vehicle.service.ts`: único ponto de comunicação com o `json-server` (`http://localhost:3000/vehicles` e `http://localhost:3000/trips`) via `HttpClient`. Expõe Signals de leitura para os veículos do usuário ativo (`userId` de demonstração `'user-demo-1'`), elegibilidade como motorista (`hasVehicles` / `canOfferTrips`), contagem e limite máximo de 3 veículos (RN05). Inclui comentários de rastreabilidade `// TODO #22` (migração para Supabase com RLS e Auth real na E3) e `// TODO #6`, `// TODO #8` (integração com publicação de viagens avulsas e recorrentes).
- **Pipe customizado (`shared/pipes/`):**
  - `apps/web/src/app/shared/pipes/license-plate.pipe.ts`: Pipe standalone (`LicensePlatePipe`) que formata placas normalizadas para exibição (`ABC1234` → `ABC-1234`, `ABC1D23` → `ABC1D23`), cobrindo o ID8 do checklist.
- **Rotas e componentes (`features/vehicles/`):**
  - `apps/web/src/app/app.routes.ts` e `apps/web/src/app/features/vehicles/vehicles.routes.ts`: lazy loading das rotas `/vehicles` e `/vehicles/new` (com redirect inicial de `''` para `/vehicles`).
  - `apps/web/src/app/features/vehicles/vehicles-page.ts` (+ `.html`, `.spec.ts`): página de gerenciamento que exibe a lista de veículos do usuário com `@for (...; track vehicle.id)`, estado vazio orientando o cadastro do primeiro veículo para oferecer viagens (CA4), indicador de habilitação como motorista (CA1/CA3) e incorpora ou navega para o formulário de cadastro.
  - `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.ts` (+ `.html`, `.spec.ts`): componente de formulário reativo reutilizável/rota `/vehicles/new`, comunicando via `input()` e `output()`.
- **Contrato do `db.json` (MVP):**
  - Coleções `vehicles` e `trips` na raiz do `db.json`, permitindo testar imediatamente com `npm run api` tanto veículos sem viagem quanto veículos com viagem futura ativa vinculada (CA5 e CA6).

## Tarefas

- [x] **Tarefa 1 — Estruturar camada de dados de veículos, pipe de placa e listagem com estado vazio**
  - Cobre: CA3, CA4.
  - Teste primeiro: verificar em `vehicle.service.spec.ts` que a consulta carrega via `HttpClient` apenas os veículos pertencentes ao usuário ativo (CA3) e deriva o estado de elegibilidade como motorista; verificar em `license-plate.pipe.spec.ts` a formatação de placas antigas e Mercosul; verificar em `vehicles-page.spec.ts` e `app.spec.ts` que, quando o usuário não possui veículos, a tela `/vehicles` exibe a orientação de estado vazio informando a necessidade de cadastrar um veículo primeiro para oferecer viagens (CA4). Os testes falham antes da criação do serviço, do pipe, das rotas e da página.
  - Arquivos previstos: `db.json`, `apps/web/src/styles.css`, `apps/web/src/app/app.ts`, `apps/web/src/app/app.html`, `apps/web/src/app/app.spec.ts`, `apps/web/src/app/app.routes.ts`, `apps/web/src/app/core/vehicles/vehicle.model.ts`, `apps/web/src/app/core/vehicles/vehicle.service.ts`, `apps/web/src/app/core/vehicles/vehicle.service.spec.ts`, `apps/web/src/app/shared/pipes/license-plate.pipe.ts`, `apps/web/src/app/shared/pipes/license-plate.pipe.spec.ts`, `apps/web/src/app/features/vehicles/vehicles.routes.ts`, `apps/web/src/app/features/vehicles/vehicles-page.ts`, `apps/web/src/app/features/vehicles/vehicles-page.html`, `apps/web/src/app/features/vehicles/vehicles-page.spec.ts`.

- [x] **Tarefa 2 — Validar o formulário reativo de cadastro de veículo**
  - Cobre: CA7, CA8.
  - Teste primeiro: verificar em `vehicle-form.spec.ts` que campos vazios, placa fora do padrão brasileiro/Mercosul (`AAA1234` ou `AAA1A23`), cor com menos de 3 caracteres e capacidade não inteira ou fora do intervalo de 1 a 6 passageiros exibem exatamente as mensagens da tabela da `spec.md` e mantêm o botão de submit desabilitado (CA7); verificar que corrigir os valores habilita o botão e que cancelar/abandonar o preenchimento antes do envio não dispara requisição `POST` (CA8). Os testes falham antes da implementação do `VehicleForm`.
  - Arquivos previstos: `apps/web/src/styles.css`, `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.ts`, `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.html`, `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.spec.ts`, `apps/web/src/app/features/vehicles/vehicles.routes.ts`, `apps/web/src/app/features/vehicles/vehicles-page.ts`, `apps/web/src/app/features/vehicles/vehicles-page.html`.

- [ ] **Tarefa 3 — Cadastrar veículo com proteção contra limite de 3 veículos, placa duplicada, clique duplo e servidor fora do ar**
  - Cobre: CA1, CA2, CA9 (no fluxo de cadastro).
  - Teste primeiro: verificar em `vehicle.service.spec.ts` e `vehicles-page.spec.ts` que enviar dados válidos com menos de 3 veículos normaliza a placa em maiúsculas sem hífen, persiste via `POST /vehicles`, exibe o veículo na lista formatado pelo `LicensePlatePipe` e habilita a conta como motorista (CA1); verificar que tentar cadastrar quando já existem 3 veículos ou com placa já existente impede o `POST` e exibe a mensagem de erro correspondente (CA2); verificar que durante o envio o botão fica desabilitado contra clique duplo e que, se o servidor responder com erro de rede/indisponibilidade, o carregamento encerra, os valores digitados permanecem intactos no formulário e a mensagem `"Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente."` é exibida (CA9).
  - Arquivos previstos: `apps/web/src/app/core/vehicles/vehicle.service.ts`, `apps/web/src/app/core/vehicles/vehicle.service.spec.ts`, `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.ts`, `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.html`, `apps/web/src/app/features/vehicles/vehicle-form/vehicle-form.spec.ts`, `apps/web/src/app/features/vehicles/vehicles-page.ts`, `apps/web/src/app/features/vehicles/vehicles-page.html`, `apps/web/src/app/features/vehicles/vehicles-page.spec.ts`.

- [ ] **Tarefa 4 — Remover veículo com verificação de viagens futuras vinculadas e tratamento de falha de rede**
  - Cobre: CA5, CA6, CA9 (no fluxo de remoção).
  - Teste primeiro: verificar em `vehicle.service.spec.ts` e `vehicles-page.spec.ts` que acionar a remoção de um veículo sem viagens futuras ativas executa `DELETE /vehicles/:id`, remove o item da lista e libera espaço no limite de 3 veículos (CA5); verificar que tentar remover um veículo que possui viagem futura ativa em `trips` impede o `DELETE`, mantém o veículo na lista e exibe `"Não é possível remover este veículo porque ele possui viagens futuras vinculadas. Troque o veículo dessas viagens ou cancele-as primeiro."` (CA6); verificar bloqueio de cliques repetidos durante a remoção e exibição da mensagem de servidor indisponível mantendo o veículo na lista caso a requisição falhe (CA9).
  - Arquivos previstos: `apps/web/src/app/core/vehicles/vehicle.service.ts`, `apps/web/src/app/core/vehicles/vehicle.service.spec.ts`, `apps/web/src/app/features/vehicles/vehicles-page.ts`, `apps/web/src/app/features/vehicles/vehicles-page.html`, `apps/web/src/app/features/vehicles/vehicles-page.spec.ts`.

## Critérios sem tarefa

