# Parecer de Conformidade — Tarefa 4 (rodada 2)

**Veredito:** APROVADO

O apontamento A (o único aceito na rodada 1) foi feito. CA1, CA5, CA7 e CA9 continuam atendidos e nenhum comportamento novo entrou além do que A pedia. `npx ng test --watch=false` passou: 32 arquivos, 437 testes, nenhuma falha.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Decisão A (r1): cancelar a inscrição do envio quando a tela é destruída | atendido | `apps/web/src/app/features/auth/sign-in/sign-in.ts:131-144` (`.pipe(takeUntilDestroyed(this.destroyRef))`); teste em `sign-in.spec.ts:320-333` |
| CA1: depois de entrar, vai para o `returnUrl` ou para `/trips` | atendido, a navegação no `next` não mudou | `sign-in.ts:135-138`; testes em `sign-in.spec.ts:284, 290, 305, 317` |
| CA5: mensagem única para credenciais erradas, campos mantidos, nova tentativa | atendido, o `error` não mudou e os campos não são limpos | `sign-in.ts:139-142`; teste em `sign-in.spec.ts:~180-192` |
| CA7: aviso de falha, campos mantidos, "Acessar plataforma" desabilitado durante o envio | atendido | `sign-in.ts:90, 122-127, 136, 140`; testes em `sign-in.spec.ts:204-254` |
| CA9: mensagem em cada campo e "Acessar plataforma" desabilitado | atendido, nada mudou nessa parte | `sign-in.ts:90`; testes em `sign-in.spec.ts:117-155` |
| Abandono no meio ("Se a pessoa sair da tela de entrada antes de enviar, nada é guardado") | atendido, e o caso de sair durante o envio agora também não redireciona | `sign-in.ts:130-133` |

## Apontamentos

Nenhum.

Notas da verificação:
- O diff mexe só em `sign-in.ts` e `sign-in.spec.ts`. As duas estão na lista de arquivos previstos da Tarefa 4, então não houve escopo inflado.
- O novo teste prova a decisão A de verdade. A resposta do serviço chega por um `Subject` que só emite depois do `fixture.destroy()`, e o teste confere que `router.navigateByUrl` (espionado em `sign-in.spec.ts:43`) não foi chamado. Sem o `takeUntilDestroyed`, o `next` chamaria a navegação e o teste falharia.
- Efeito colateral conferido: o cancelamento pode interromper a sequência de `AuthService.signIn`. A sessão só é gravada no `tap` final (`apps/web/src/app/core/auth/auth.ts:255-257`), e isso acontece antes do `next` chegar à tela. Por isso o cancelamento nunca deixa uma sessão salva pela metade, o que bate com "nada é guardado" na seção de abandono da spec.
