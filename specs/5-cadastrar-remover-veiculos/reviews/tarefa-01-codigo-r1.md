# Parecer de Código — Tarefa 1
**Veredito:** APROVADO

## Apontamentos (bloqueiam)
- Nenhum apontamento bloqueante. O código obedece rigorosamente ao `docs/architecture.md` e a `.agents/rules/01-angular-strict-rules.md`:
  - **Camadas e estrutura (`core/`, `shared/`, `features/`)**: `VehicleService` e `vehicle.model.ts` estão em `core/vehicles/`; `LicensePlatePipe` está em `shared/pipes/` sem dependências de features; `VehiclesPage` e `vehicles.routes.ts` estão isolados em `features/vehicles/` e acessam dados exclusivamente via `VehicleService` injetado por `inject()`.
  - **Paradigma Angular 21 & Zoneless**: componentes e pipe standalone sem declarar `standalone: true` nem `NgModule`; controle de fluxo com `@if`, `@else` e `@for (...; track vehicle.id)`; estado reativo em `signal()` e `computed()` com fronteira assíncrona via `HttpClient` + `toObservable()`/`toSignal()`; tipagem estrita sem uso de `any`; lazy loading de rotas configurado em `app.routes.ts` e `vehicles.routes.ts`.
  - **Design Tokens e Estilo**: toda estilização concentrada em `apps/web/src/styles.css` (sem arquivos `.css` por componente), utilizando exclusivamente as variáveis semânticas de `docs/design-tokens.md` (`--color-*`, `--space-*`, `--font-*`, `--text-*`, `--layout-*`) e componentes PrimeNG (`p-button`, `p-message`).
  - **Tratamento de Erros e Glossário**: erros normalizados no padrão `{ code, message, fieldErrors? }` em português sem engolir falhas silenciosamente, e nomenclatura fiel ao Glossário Técnico (`Vehicle`, `userId`, `licensePlate`, `color`, `passengerCapacity`).
  - **Testes e TDD**: suíte Vitest com `HttpTestingController` validando o comportamento observável para CA3, CA4 e `LicensePlatePipe` (`9 passed`, `ng lint` sem avisos).

## Sugestões (não bloqueiam)
- **`apps/web/src/app/core/vehicles/vehicle.service.ts:276-324`**: `initialLoad` é criado via `toSignal(...)` apenas para manter a subscrição ativa quando lido dentro de `vehicles = computed(...)`, enquanto o array real vem de `loadedVehiclesState` atualizado por `tap`. Nas próximas tarefas (quando entrarem `create` e `remove` mutando a lista local), vale considerar fazer `loadedVehiclesState` derivar ou sincronizar diretamente do fluxo para não precisar manter dois signals paralelos para a mesma coleção.
- **`apps/web/src/app/features/vehicles/vehicles-page.html:30`**: quando a requisição inicial ainda está em voo (`isLoading()` é `true`), `!hasVehicles()` já é verdadeiro e o bloco de estado vazio aparece brevemente antes da resposta do servidor. Se desejado nas próximas tarefas, condicionar `@if (!isLoading() && !hasVehicles())` evita esse flash inicial em conexões mais lentas.

## Observações fora do escopo deste diff
- `apps/web/src/app/app.css` deixou de ser referenciado por `App` após a remoção de `styleUrl: './app.css'` em `app.ts`. Verificar se o arquivo vazio remanescente do scaffold inicial já foi removido ou se deve ser limpo em manutenção futura.

