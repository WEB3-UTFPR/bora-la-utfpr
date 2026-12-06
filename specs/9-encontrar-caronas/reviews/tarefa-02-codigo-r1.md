# Parecer de Código: Tarefa 2

**Veredito:** APONTAMENTOS

Suíte rodada: 8 arquivos, 46 testes, todos passando. `npx ng lint` não acusou nada.

## Apontamentos (bloqueiam)
1. **URL do servidor escrita no código e repetida num segundo Service**, em `apps/web/src/app/core/trips/trip.service.ts:45` (`private readonly apiBaseUrl = 'http://localhost:3000';`)
   Regra violada: o prompt do revisor reprova "URL de ambiente escrita no código". O `architecture.md` §5.3 separa os ambientes (Local E2, Local E3 e Produção na Vercel), e o §2 manda as prévias da Vercel usarem dados de desenvolvimento. Também entra em "duplicação de regra que já existe": a mesma constante já está em `apps/web/src/app/core/vehicles/vehicle.service.ts:36`.
   Prejuízo concreto: são dois pontos para mudar sempre que o host ou a porta do json-server mudar, ou quando a E3 trocar a fonte. Numa prévia da Vercel, as duas telas chamam `localhost` do visitante e falham. Com o `TripService`, o padrão deixou de ser um caso isolado: virou regra repetida, e cada Service novo vai copiá-la.
   Observação para a triagem: o diff só repetiu um padrão que a US04 já tinha aceitado, e há `// TODO #22`. Se o usuário recusar, o melhor caminho é abrir uma Issue de manutenção para centralizar a URL base em `core/`.

## Sugestões (não bloqueiam)
- O pedido de `/places` não tem tratamento de falha, em `apps/web/src/app/features/trips/trips-page.ts:20-22`. Com `toSignal` sem tratamento, o erro HTTP é relançado quando o template lê `places()`, e a página inteira quebra. A T4 fala em erro "na busca" e não cita `/places`. Vale confirmar que a T4 cobre também esse caso, ou registrar a lacuna.
- `onSearch()` não cancela a busca anterior, em `trips-page.ts:30-34`. Dois cliques seguidos podem fazer uma resposta antiga sobrescrever a nova em `results`. A T4 cobre a resposta que chega depois de sair da tela, mas não a corrida entre duas buscas. Um `Subject` com `switchMap` resolveria os dois casos.
- A regra "local e data obrigatórios" está em dois lugares: `Validators.required` no `FormGroup` e o `computed` `isSearchDisabled`, que lê os `model()`, em `trip-search-form.ts:38-44`. Hoje coincidem porque os dois lados estão sincronizados. Uma regra nova (por exemplo, data mínima) obrigaria a lembrar dos dois. A alternativa é derivar o desabilitado da validade do formulário.
- O primeiro e o segundo teste de `trip-search-form.spec.ts` leem e alteram `form.searchForm` direto, que é estrutura interna do componente. O contrato público são os `model()` e o DOM. Trocar Reactive Forms por outra abordagem quebra esses testes sem mudança de comportamento. Usar o `<input type="date">` pelo DOM já reduziria esse acoplamento.
- `toLocalDateKey` é um utilitário de data, mas é exportado de `trip.service.ts` e importado pela página. Não está errado, só fica num lugar estranho.
- O filtro `record.direction === search.direction` em `trip.service.ts:62` repete o que a query já faz. É uma defesa inofensiva, mas o teste "trip-wrong-direction" prova algo que o servidor real nunca devolveria.

## Observações fora do escopo deste diff
- No MVP, o json-server entrega ao navegador o registro bruto da viagem (`driverId`, `vehicleId`), e só o Service esconde esses campos. O §2.1 exige que a proteção fique no banco por projeção pública. Isso é esperado no MVP (§2, "não oferece as garantias de segurança"), mas precisa constar como requisito na migração da E3 (#22).
- A URL base duplicada em `vehicle.service.ts:36` é anterior a este diff e pode virar Issue de manutenção, junto com o apontamento 1.

Arquivos citados:
- /home/user/bora-la-utfpr/apps/web/src/app/core/trips/trip.service.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-search-form/trip-search-form.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-search-form/trip-search-form.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/vehicles/vehicle.service.ts
