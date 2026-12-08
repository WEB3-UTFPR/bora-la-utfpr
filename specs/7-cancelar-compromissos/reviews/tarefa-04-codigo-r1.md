# Parecer de Código — Tarefa 4

**Veredito:** APROVADO

Escopo: diff não commitado contra `4e353a0f8fa64b7ae710f3b84f6c5d0f4c7cd9c6`. São 7 arquivos: `cancel-reason-dialog.{ts,html,spec.ts}`, `my-trips-page.{ts,html,spec.ts}` e `styles.css`. Todos estão entre os arquivos previstos na tarefa.
Verificações rodadas: `npm run test:ci` passou (41 arquivos, 832 testes). `npm run lint` passou ("All files pass linting."). `npx prettier --check` nos arquivos alterados também passou.

Conferência contra `docs/architecture.md` (§2, §2.1, §3) e `.agents/rules/01-angular-strict-rules.md`:
- Camadas: o `CancelReasonDialog` (`shared/`) só coleta o motivo e não chama o servidor. A `MyTripsPage` chama o `CancellationService` (`core/rides/`), que ela recebe por `inject()`. `shared/` importa só uma função pura de `core/rides/cancellation-reason.ts`, como o plano decidiu, e não importa nada de `features/`.
- Sintaxe: o diálogo é standalone e não declara `standalone: true`. Os templates usam `@if`. A comunicação usa `input()`, `input.required()`, `model()` e `output()`. O estado fica em `signal`/`computed`. O `effect()` serve só para limpar o formulário quando a caixa abre. O formulário é Reactive Forms tipado, com `nonNullable`. Para funcionar sem Zone.js, o diálogo usa `toSignal(form.events)`, o mesmo padrão de `sign-in.ts`, `forgot-password.ts` e `reset-password.ts`. Não há `any`.
- Erros: o diff não engole nenhuma falha. Erro que não vem dos serviços vai para o `ErrorHandler` e a tela mostra uma mensagem genérica. Erro normalizado mostra a própria `message`. `RIDE_FAILED` mantém a lista e deixa tentar de novo. Os demais códigos recarregam a lista. É o mesmo padrão da US08, e há teste cobrindo cada caminho.
- Estilo: só tokens (`--space-*`, `--text-*`, `--color-*`), no `styles.css` global. Não há CSS por componente nem valor solto.
- A regra das três palavras não foi duplicada: o validador do formulário reaproveita `hasValidReason`.
- Testes: verificam o que a pessoa vê (texto, `role="status"`/`role="alert"`, botões pelo rótulo, `textarea`, `[role="dialog"]`) e os contratos dos serviços simulados. Não dependem de sinais nem de métodos protegidos.
- Não há segredo nem URL de ambiente.

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)

- **O texto "Informe um motivo com pelo menos três palavras." aparece em dois lugares com o mesmo nome exportado.** Está em `apps/web/src/app/shared/components/cancel-reason-dialog/cancel-reason-dialog.ts:18` e em `apps/web/src/app/core/rides/cancellation.service.ts:16`. Se um dia alguém mudar o texto em um só deles, a caixa e o erro `INVALID_REASON` do serviço passam a mostrar mensagens diferentes. Os dois chegarem à tela é improvável, porque a caixa barra antes. A sugestão é guardar a constante uma vez, em `core/rides/cancellation-reason.ts`, ao lado de `hasValidReason`, e importá-la nos dois lugares.
- **`aria-describedby` aponta para um elemento que nem sempre existe.** Fica em `cancel-reason-dialog.html:18`. O `<small id="cancel-reason-error">` só existe quando há erro. Sem ele, a referência fica quebrada. Leitores de tela costumam ignorar isso, mas o ideal é usar `[attr.aria-describedby]="reasonError() ? 'cancel-reason-error' : null"`.
- **O tipo de retorno das ações ficou genérico demais.** Em `my-trips-page.ts:258` e `:264`, `decide` e `respond` passaram de `Observable<RideRequest>` para `Observable<unknown>`, e não precisavam. Agora que `run<T>` é genérico, o tipo antigo funcionaria e mantém o contrato documentado no código.
- **O guarda de tipo local é mais frouxo que os originais.** Em `my-trips-page.ts:108`, `isServiceError` diz que o erro é `{ code: string; message: string }`. Os guardas de origem garantem um código entre os conhecidos. Por isso, a comparação `error.code !== 'RIDE_FAILED'` (por volta da linha 306) não é conferida pelo compilador: se `RIDE_FAILED` for renomeado, o compilador não aponta este uso. A sugestão é tipar o retorno como `RideServiceError | CancellationServiceError`.
- **O pedido escolhido para cancelar não é apagado.** `cancelTarget` (`my-trips-page.ts:187`) continua guardado depois que a caixa fecha ou que o envio termina. Hoje isso não causa problema, porque `onConfirmCancel` só roda quando a caixa emite. Limpar ao fechar deixa o estado mais honesto.
- **O rótulo da situação poderia ser um Pipe.** `situationLabel` (`my-trips-page.ts:71`, exposto na `:129`) é uma função de formatação chamada no template a cada ciclo de renderização. A §2 pede "Pipes para formatação". A função é barata e o custo é pequeno, então fica como sugestão.

## Observações fora do escopo deste diff

- Nenhuma.
