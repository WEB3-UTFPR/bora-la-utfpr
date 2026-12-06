# Parecer de Código: Tarefa 3

**Veredito:** APONTAMENTOS

O comando `npx ng test --watch=false` passou (15 arquivos, 147 testes). Fiz só leitura: nenhum arquivo foi alterado.

## Apontamentos (bloqueiam)

1. **Um erro inesperado na consulta do CEP encerra o preenchimento automático até a página ser recarregada.** Fica em `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:256-286`.
   O `lookupCep` da página devolve com `throwError(() => error)` todo erro que não seja `AddressServiceError`. Esse erro corre dentro do `switchMap` da assinatura de `cep.valueChanges`, e o `subscribe` não tem tratamento de erro.
   - Regra violada: architecture §2.1, "Respostas e erros". A interface mostra a mensagem e permite tentar de novo quando fizer sentido. O padrão do repositório é o `toAlert` de `features/trips/trips-page.ts:135-147`: manda o erro para o `ErrorHandler`, mostra uma mensagem genérica e a tela segue funcionando.
   - Prejuízo concreto: basta um defeito interno, por exemplo a ViaCEP responder 200 com corpo vazio, que vira `TypeError` em `toAddress`. A assinatura de `valueChanges` morre e nenhuma troca de CEP consulta mais nada. A pessoa não vê nenhuma mensagem, e o erro só aparece como erro de RxJS sem tratamento. O defeito continua visível, mas a funcionalidade para sem avisar.
   - Não é o apontamento já em triagem na T2 ("places sem toAlert"). Aquele trata da mensagem de erro dos locais. Este trata da morte de um fluxo que deveria durar a vida da página.

2. **O teste fixa como contrato uma quebra da conversão.** Fica em `apps/web/src/app/core/address/address.service.spec.ts:114-123`, no teste "should not disguise an internal defect…".
   O teste envia `flush(null)` e exige `toBeInstanceOf(TypeError)`. Na prática, ele exige que `toAddress` acesse `response.erro` sem checar se a resposta é nula.
   - Regra violada: "teste acoplado a detalhe de implementação, que quebra em qualquer refatoração" (critério do revisor). O comportamento que importa é que um erro fora do HTTP não vire `CEP_SERVICE_UNAVAILABLE`.
   - Prejuízo concreto: uma refatoração legítima e defensiva, como `response?.erro` ou tratar corpo nulo como "não encontrado", quebra esse teste sem que nada piore. O teste também empurra para manter o crash.

## Sugestões (não bloqueiam)

- **`isAddressServiceError` compara por referência.** Em `address.service.ts:46-48`, o teste é `error === CEP_NOT_FOUND_ERROR || …`. O resto do repositório confere a forma do objeto (`isTripServiceError` em `trips-page.ts:34`). Um stub de `AddressService` que devolva `{ code, message }` com a mesma forma, ou uma reescrita na E3 que monte o erro na hora, seria tratado como defeito interno. Vale checar a forma (ou `code`) e, se houver uso em comum, juntar com o guard da US07.
- **A resposta da ViaCEP sobrescreve o que a pessoa digitou.** Em `trip-form-page.ts:270-271`, o `patchValue({ street, neighborhood, city })` acontece sem condição:
  - Se a pessoa já digitou a rua enquanto a resposta não chegava, a resposta apaga o que ela escreveu.
  - CEPs gerais de cidade voltam com `logradouro` vazio, e o `?? ''` do service apaga a rua digitada.

  Vale a pena o revisor de conformidade olhar isso contra o CA8.
- **O tipo `CepLookup` só existe para passar pelo `catchError`** (`trip-form-page.ts:55-56` e `277-286`). Ele cabe, mas pode ficar mais simples quando o apontamento 1 for resolvido, por exemplo tratando o erro direto no `subscribe`/`catchError` com `toAlert`.

## Observações fora do escopo deste diff

- Os guards de erro estão espalhados: `isTripServiceError` é privado de `trips-page.ts`, `vehicles-page.ts:79` faz um cast com `Partial<VehicleServiceError>`, e agora existe `isAddressServiceError` por referência. São três jeitos de reconhecer o mesmo contrato `{ code, message }` do §2.1. É candidato a Issue de manutenção para um guard único em `core/`.
