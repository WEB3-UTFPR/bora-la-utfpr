# Parecer de Conformidade — Tarefa 5

**Veredito:** APONTAMENTOS

Testes: `cd apps/web && npx ng test --watch=false` passou com 16 arquivos e 173 testes, sem falhas. Revisei o diff que está no stage (`git diff --cached`, base e50edb1). Não alterei nenhum arquivo.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA4: a viagem é salva com status `scheduled` | atendido | `apps/web/src/app/core/trips/trip.service.ts:108-123`, `:228-235`; testes em `trip.service.spec.ts` (bloco `publishTrip`, corpo inteiro com `toEqual`) e `trip-form-page.spec.ts:709-729` |
| CA4 / RN06 / CA2: campus como destino na ida e origem na volta | atendido | `trip.service.ts:115-116`; testes `to-campus` e `from-campus` em `trip.service.spec.ts` |
| CA4: depois de publicar, a pessoa vai para o detalhe `/trips/<id>` | atendido | `trip-form-page.ts:363-367`; `trip-form-page.spec.ts:728`, `:810` |
| CA4: a viagem aparece na busca da US07 para qualquer pessoa, inclusive visitante | atendido | `trip-form-page.spec.ts:749-768`. O teste passa o registro publicado pelo `search()`, que confere status, vagas, data e "perto da rota". A busca não exige login. |
| CA7: aparece a mensagem de publicação ("Não foi possível publicar a viagem. Verifique sua conexão e tente novamente.") | atendido | `trip.service.ts:29-30`, `:232`; `trip-form-page.html:214-218`; `trip-form-page.spec.ts:793-795` |
| CA7: os campos continuam preenchidos e dá para tentar de novo | atendido | `trip-form-page.ts:368-371`; `trip-form-page.spec.ts:796-810` (campos e rota ficam, o botão volta a funcionar e a nova tentativa navega) |
| CA7: o botão fica desabilitado durante o envio, sem clique duplo | atendido | `trip-form-page.ts:249-252`, `:338`; `trip-form-page.spec.ts:770-783` (o segundo clique e o `submit` direto resultam em um único `POST`, verificado por `expectOne`) |
| CA7: nenhuma viagem incompleta é criada | atendido | Um único `POST` com o registro completo, montado só depois da validação (`trip-form-page.ts:342-346`, `trip.service.ts:108-123`) |
| Abandono, "se a conexão cair no envio": o botão volta a funcionar e os campos ficam | atendido | `trip-form-page.ts:368-371`; `trip-form-page.spec.ts:785-811` |
| Spec, "Como a tela funciona", linha "Depois de publicar": **Mensagem de sucesso** e ida para `/trips/<id>` | não atendido | `trip-form-page.ts:363-367` (navega sem mensagem nenhuma) |

## Apontamentos
1. **Falta a mensagem de sucesso depois de publicar.** `apps/web/src/app/features/trips/trip-form/trip-form-page.ts:363-367`
   Critério violado: `spec.md:34`, "| **Depois de publicar** | Mensagem de sucesso e ida para `/trips/<id>` (detalhe público da US07). |"
   Evidência: o `next` de `publish()` só muda `publishStatus` para `'published'` e chama `router.navigateByUrl`. No diff não há texto, toast nem estado que mostre sucesso, e nenhum teste o verifica. O implementador já admitiu a omissão. Os motivos dele são dois: a spec não dá o texto, e a mensagem precisaria de arquivos fora dos "Arquivos previstos" da Tarefa 5. A spec pede a mensagem de forma explícita, então ela não pode ser dispensada pelo implementador. Cabe ao usuário decidir na triagem:
   - aceitar e mandar implementar, definindo o texto;
   - recusar com justificativa;
   - registrar a lacuna no plano, porque nenhuma tarefa nem teste do `plan.md` cobre essa linha da spec.

## Sobre as decisões relatadas pelo implementador (nenhuma vira apontamento)
- **A ponta que não é o campus gravada como "<bairro>, <cidade>"** (`trip.service.ts:98-101`): a spec não define esse texto. Bairro e cidade são obrigatórios no formulário (`trip-form-page.ts:177-178`), então a ponta nunca fica vazia. Na busca, a distância é calculada pela `route`, não por esse texto. Não contraria a spec.
- **"Publicar" continua bloqueado depois do sucesso** (`trip-form-page.ts:251`, `:365`): impede que a mesma viagem seja publicada duas vezes enquanto a tela troca. Isso cabe na regra "sem clique duplo" do CA7 e não é comportamento a mais.
- **A saída é conferida de novo no envio** (`trip-form-page.ts:341-346`, teste em `trip-form-page.spec.ts:813-828`): cumpre o CA5 ("saída no passado, quando eu tentar publicar, cada campo mostra sua mensagem e o botão fica desabilitado"). Não é escopo a mais.
- **Mensagem para defeito interno, "Algo deu errado ao publicar a viagem. Tente novamente."** (`trip-form-page.ts:58-59`, `:376-382`): não está na tabela de mensagens da spec. Ela só aparece para erro que não vem do HTTP e repete o padrão de `UNEXPECTED_ROUTE_ERROR_MESSAGE`, que já existia antes desta tarefa. Por isso não a trato como desvio de conformidade.
