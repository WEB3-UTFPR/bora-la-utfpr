# Parecer de Código: Tarefa 3, rodada 2

**Veredito:** APROVADO

O que verifiquei: li o diff inteiro (`git diff fc50890 --cached`) e o §2.1 do `/home/user/bora-la-utfpr/docs/architecture.md`. Rodei `ride.service.spec.ts`, `app.spec.ts` e `trip-detail-page.spec.ts`: os 3 arquivos passam, com 223 de 223 testes. `npm run lint` também passa ("All files pass linting").

## Apontamentos (bloqueiam)
Nenhum.

A correção do apontamento aceito na rodada 1 está em `vehicleOf`, em `/home/user/bora-la-utfpr/apps/web/src/app/core/rides/ride.service.ts:653-670`. Quando o veículo não vem na resposta, o código faz `throw RIDE_FAILED_ERROR`, e o `catchError` local transforma isso em `RIDE_FAILED`. Depois, o `catchError(toRideFailed)` externo deixa esse erro passar como está, porque ele não é `HttpErrorResponse` (`ride.service.ts:97-98`). Assim a tela recebe o mesmo `RideServiceError` normalizado, como pede o §2.1 ("Respostas e erros"). A falha não é engolida.

O caso tem teste próprio: "should normalize to RIDE_FAILED when the vehicle is not in Supabase". Ele confere o erro, `vehicle` indefinido e `done=false`. Os outros casos continuam cobertos:
- reserva confirmada sem veículo: devolve `null` sem chamar o Supabase;
- viagem que já saiu;
- chamada sem sessão;
- `fail()` e `reject()` do Supabase.

A correção não trouxe problema novo de camada, de sintaxe nem de segredo.

## Sugestões (não bloqueiam)
- `ride.service.ts:661-668`: o `throw RIDE_FAILED_ERROR` dentro do `map` é redundante. O `catchError` logo abaixo já transforma qualquer erro em `RIDE_FAILED`, então um `throw` genérico teria o mesmo efeito. Não causa prejuízo, só deixa dois caminhos de normalização no lugar de um.
- O mesmo `catchError` descarta o erro original do Supabase sem registrá-lo. Essa sugestão vem da rodada 1 e não mudou.

## Observações fora do escopo deste diff
- O §6 do `architecture.md` (linha da US08) ainda dá `db.json: vehicles` como fonte da placa e da cor. É para atualizar quando a #36 fechar. Já constava na rodada 1.
