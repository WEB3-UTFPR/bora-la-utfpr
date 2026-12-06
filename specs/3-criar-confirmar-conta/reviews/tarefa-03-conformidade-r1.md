</Revisor de Conformidade>
<Parecer de Conformidade — Tarefa 3>
**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA6 — Campos obrigatórios (nome, sobrenome, e-mail, senha, confirmação) sinalizados e envio impedido quando ausentes | atendido | [sign-up.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.ts#L37-L62), [sign-up.html](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.html#L14-L101), [sign-up.spec.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.spec.ts#L35-L53) |
| CA6 — E-mail com formato inválido sinalizado com indicação de correção e envio impedido | atendido | [sign-up.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.ts#L50), [sign-up.html](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.html#L54-L56), [sign-up.spec.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.spec.ts#L54-L65) |
| CA6 — Senha com menos de 8 caracteres sinalizada e envio impedido | atendido | [sign-up.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.ts#L54), [sign-up.html](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.html#L74-L76), [sign-up.spec.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.spec.ts#L66-L76) |
| CA6 — Senha permite letras, números e símbolos sem exigência adicional de composição | atendido | [sign-up.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.ts#L52-L55), [sign-up.spec.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.spec.ts#L78-L84) |
| CA6 — Confirmação divergente sinalizada e envio impedido | atendido | [sign-up.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.ts#L19-L29), [sign-up.html](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.html#L90-L101), [sign-up.spec.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.spec.ts#L86-L95) |
| CA6 — Correção dos dados habilita o botão de envio | atendido | [sign-up.html](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.html#L104-L106), [sign-up.spec.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.spec.ts#L97-L110) |
| CA8 — Abandono do fluxo antes do envio descarta dados sem emitir mensagens ou criar conta | atendido | [sign-up.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.ts#L37-L70), [sign-up.spec.ts](file:///home/eder/faculdade/web3/utf-task/apps/web/src/app/features/auth/sign-up/sign-up.spec.ts#L123-L136) |

## Apontamentos
(Nenhum apontamento)
</Parecer de Conformidade — Tarefa 3>
