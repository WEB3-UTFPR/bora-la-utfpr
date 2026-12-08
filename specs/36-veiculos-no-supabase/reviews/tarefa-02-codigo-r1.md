# Parecer de código: Tarefa 2

**Veredito:** APONTAMENTOS

O que rodei: o diff no índice contra `1f14df7`, com 7 arquivos. Os testes do `vehicle.service.spec.ts` passaram (18 de 18), a suíte inteira passou (44 arquivos, 889 testes) e `npm run lint` passou. O script de RLS não foi executado.

## Apontamentos (bloqueiam)

1. **Os dados de veículos vão pelo SDK do Supabase, não pelo `HttpClient`.** Linhas `/home/user/bora-la-utfpr/apps/web/src/app/core/vehicles/vehicle.service.ts:73`, `:122-127`, `:196` e `:229`.
   - **Regra violada:** `docs/architecture.md` §2.1, em "Requisições e interceptors funcionais". O texto diz: "Na E3, chamadas REST e RPC dos dados passam pelo `HttpClient`; chamadas de autenticação do cliente Supabase ficam encapsuladas no `AuthService`". Hoje o `SUPABASE_CLIENT` só aparece no `AuthService`. Este diff é o primeiro a usá-lo para dados.
   - **Prejuízo concreto:** as chamadas de veículos saem do alcance dos interceptors funcionais (ID23), que deveriam anexar o token e centralizar o tratamento de erros. Assim, o §2.1 deixa de descrever o app. O plano já repete o padrão na `RideService` (`from('vehicles').select(...)`, CA4), e a cada tarefa o documento fica mais longe do código.
   - **Observação:** o código segue o `plan.md` aprovado ("troca `HttpClient` por `SUPABASE_CLIENT`"). O conflito é entre o plano e o `architecture.md`, como já aconteceu na Tarefa 1. O usuário escolhe um de dois caminhos:
     - registrar no §2.1 que os dados da E3 usam o SDK pelos Services, com os erros convertidos ali;
     - passar as chamadas para REST via `HttpClient`.

2. **Uma exclusão que o banco recusa aparece como sucesso.** Linhas `/home/user/bora-la-utfpr/apps/web/src/app/core/vehicles/vehicle.service.ts:228-236`.
   ```ts
   return this.query<unknown>(() =>
     this.supabase.from('vehicles').delete().eq('id', vehicleId),
   ).pipe(catchError(() => throwError(() => NETWORK_ERROR)));
   ```
   - **Regra violada:** o critério "tratamento de erro que engole a falha silenciosamente", junto com o §2.1 em "Respostas e erros" (Services normalizam erros).
   - **Prejuízo concreto:** quando o RLS barra um DELETE, o PostgREST não devolve erro, só zero linhas apagadas. A spec prevê esse caso em "Abandono no meio": a sessão do Supabase expira, a chamada vai sem dono e o banco recusa. Mesmo assim, o `tap` tira o veículo da lista e a tela confirma a exclusão. O veículo volta no próximo carregamento.
   - **Como corrigir:** pedir a linha apagada (`.select('id')`) e tratar resultado vazio como falha. Hoje nenhum teste cobre esse caso; o teste da linha 273 do spec responde `null` e passa.

## Sugestões (não bloqueiam)

- **Todo erro vira `NETWORK_ERROR`** (`vehicle.service.ts:202`, `:230` e o `catchError` da listagem). Isso inclui a recusa do RLS (`42501`) e violações de restrição. A mensagem "Não foi possível conectar ao servidor" fica enganosa quando a rede está funcionando. O CA5 só exige a mensagem para queda de rede.
- **O mapeamento de linha para veículo em snake_case está copiado em três specs:** `row()` em `vehicle.service.spec.ts` e `answerVehicles` em `vehicles-page.spec.ts` e `trip-form-page.spec.ts`. O mesmo vale para o `settle`. Um helper exportado de `core/auth/testing/supabase-client.stub.ts`, ou de um `core/vehicles/testing/`, evitaria três pontos de manutenção quando a tabela mudar.
- **`expect(database.from).toHaveBeenCalledTimes(1)`** (`vehicle.service.spec.ts`, testes de limite e placa repetida) conta chamadas internas. O `database.expectNone('vehicles')`, logo acima, já prova que nada saiu.
- **O e-mail do script usa `@gmail.com`** (`/home/user/bora-la-utfpr/scripts/verificar-rls-veiculos.mjs:21` e `:36`). Hoje a confirmação está desligada, então nada é enviado. Se ela for ligada um dia, o script passa a mandar e-mails a endereços de terceiros que podem existir. Um aviso no cabeçalho, ou uma checagem, resolveria.
- **O comentário da linha 77 do `vehicle.service.ts` ("TODO #22: só as viagens continuam no json-server") está incompleto:** perfis e reservas também continuam lá, segundo o Fora de escopo da spec.

## Observações fora do escopo deste diff

- Seguem em aberto as sugestões da Tarefa 1 que este diff não tocou: limite de três veículos e placa única sem verificação no banco, contas de teste que se acumulam em `auth.users`, e `@supabase/supabase-js` importado pelo script da raiz sem estar declarado no `package.json` da raiz.
