# Parecer de Código: Tarefa 6

**Veredito:** APROVADO

## Apontamentos (bloqueiam)
Nenhum.

Base da verificação:
- Diff lido: `git diff a2133087e29b638e15e7ed3d401c2cd5dfd45765`. A tarefa altera dois arquivos, `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation.service.ts` e `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/cancellation.service.spec.ts`.
- Camadas (architecture.md §2.1 e §3): todo o acesso HTTP continua no Service, em `core/rides/`, com `inject()`. O diff não importa nenhuma feature.
- Erros (architecture.md §2.1, "Respostas e erros"): as leituras novas, `followingOccurrences` e `loadTripCommitments`, convertem erro HTTP em `RIDE_FAILED` com `toRideFailed`, que já existe no repositório. Erros que não são HTTP seguem adiante. Nenhuma falha é descartada sem aviso.
- Duplicação e abstração: `cancelOneTrip` e `loadTripCommitments` vieram de código que já existia e agora servem a dois chamadores, a viagem escolhida e as ocorrências seguintes. Eles reaproveitam `carryOut`, `isLateFor` e `toRideFailed`, sem copiar regra.
- Sem transação no json-server: a falta de atomicidade continua marcada com `// TODO #22`, como pede a seção 6 de architecture.md.
- Segredos e URLs: as URLs saem do `API_BASE_URL` que já existe. O diff não traz segredo nem URL de ambiente escrita no código.
- Testes: a ordem das requisições conferida nos testes faz parte do comportamento exigido pelo CA10 (a escolhida é cancelada por último), e eles seguem o padrão de `HttpTestingController` que o arquivo já usa.
- `npm run test:ci`: 41 arquivos e 857 testes, todos passaram. `npm run lint`: todos os arquivos passaram.

## Observações fora do escopo deste diff
- Nenhuma.
