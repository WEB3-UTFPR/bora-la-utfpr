# Parecer de Código — Tarefa 4
**Veredito:** APROVADO

Li o diff completo e o `architecture.md`. Também li `01-angular-strict-rules.md` e `/tmp/tarefa-04-tests.log`. Nesse log, 33 testes passam e o lint passa.

## Apontamentos (bloqueiam)
Nenhum.

Conferi estes pontos do diff:
- **Camadas:** o componente só chama `vehicleService.removeVehicle()`. Todo o `HttpClient` fica no Service, em `core/`.
- **Sintaxe:** o template usa `@if`. A página usa `signal()` e `inject()`. Não há `any`, `NgModule` nem `standalone: true`.
- **Erros normalizados:** o Service devolve `{code, message}` em português. A tela só exibe `message`.
- **Falhas não engolidas:** as falhas do GET de `trips` e do DELETE viram `NETWORK_ERROR`. A falha por viagem futura vira `VEHICLE_HAS_ACTIVE_FUTURE_TRIPS`.
- **Estado só após sucesso:** `loadedVehiclesState` só é atualizado depois do DELETE concluir. Em caso de erro, a lista não muda.
- **Bloqueio de clique repetido:** `removingVehicleId` bloqueia cliques no TS (guard no início de `onRemoveVehicle`). O template também desabilita o botão.
- **Segredos:** não há nenhum novo. A URL `http://localhost:3000` já existia no código.

## Sugestões (não bloqueiam)
- **Erros duplicados:** o objeto `networkError` agora é montado em 3 lugares (`createVehicle`, `removeVehicle` e o carregamento inicial). Dá para extrair uma constante ou helper de módulo em `vehicle.service.ts` na próxima mexida. Hoje não quebra nada.
- **Cast no erro:** `err as Partial<VehicleServiceError> | undefined` em `vehicles-page.ts` funciona. Um type guard pequeno compartilhado com o fluxo de criação deixaria o cast menos frágil.
- **Seletor do teste:** `vehicles-page.spec.ts` usa `.vehicle-remove-button button`, que depende da estrutura interna do `p-button`. Uma troca de versão do PrimeNG pode quebrá-lo. Um `aria-label` ou `data-testid` no botão resolveria.
- **Ordem na classe:** os signals `removingVehicleId` e `removeError` ficam depois dos métodos em `vehicles-page.ts`. Agrupá-los com os outros campos melhora a leitura.

## Observações fora do escopo deste diff
- **Race condition:** a verificação de viagens futuras e o DELETE são duas chamadas separadas, então uma viagem criada entre as duas escapa da checagem. O `architecture.md` já prevê operação atômica na E3, via RPC. Convém abrir uma Issue ou marcar um `TODO #22`.
- **Mensagem do alerta:** `removeError` não é limpo ao sair da tela ou ao recarregar a lista. Só é limpo na próxima remoção.
- **`TripSummary`:** o tipo está no `vehicle.model` mas descreve `Trip`. Pode migrar para um model de `trips` quando a US05 chegar.

