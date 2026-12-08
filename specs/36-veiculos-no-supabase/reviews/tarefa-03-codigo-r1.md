# Parecer de Código: Tarefa 3

**Veredito:** APROVADO

Verificações feitas: li o diff inteiro (`git diff fc50890 --cached`: 4 arquivos). `ride.service.spec.ts` passa com 155 de 155 testes e `npm run lint` passa sem erros ("All files pass linting").

## Apontamentos (bloqueiam)
Nenhum.

O que conferi contra o `docs/architecture.md`:
- **Camadas (§2.1):** a leitura do Supabase fica dentro do `RideService` (`core/rides/ride.service.ts`), pelo `SUPABASE_CLIENT` recebido com `inject()`. O `HttpClient` continua só para reservas e viagens, que ainda estão no json-server. Isso bate com o §2.1 atualizado (1.11.0).
- **Erros (§2.1, "Respostas e erros"):** em `vehicleOf` (`ride.service.ts:651-667`), tanto `error` preenchido quanto a promessa rejeitada viram `RIDE_FAILED`, e há teste para os dois casos. A falha não é engolida. O padrão é o mesmo que o `VehicleService` já usa (`catchError(() => throwError(() => NETWORK_ERROR))`).
- **Exposição de campos (§2.1, "Dados públicos e privados"):** a consulta pede só `license_plate,color`, e o formato do Supabase (snake_case) é convertido no Service para `{ licensePlate, color }`. A tela não vê o formato externo.
- **Teste do requisito "sem reserva confirmada o Supabase nem é chamado":** é coberto com `expect(database.from).not.toHaveBeenCalled()`. Também há cobertura para veículo ausente (`null`), para chamada sem sessão e para viagem que já saiu.
- **Abstrações:** nenhuma nova sem necessidade. `vehicleOf` é privado, coeso e dá nome à única chamada ao Supabase.
- **Segredos e URLs:** nenhum escrito no código.

## Sugestões (não bloqueiam)
- `ride.service.spec.ts`, em `expectVehicleQuery`: `expect(query.columns).toBe('license_plate,color')` compara a string literal, então um espaço ou outra ordem das colunas quebra o teste sem mudar o comportamento. Conferir o conjunto de colunas deixaria o teste menos preso à forma do texto. Ainda assim, essa conferência protege o RN28 (só placa e cor saem), por isso é aceitável como está.
- `vehicleOf` descarta o erro original do Supabase sem registrá-lo. Isso segue o padrão do `VehicleService`, mas dificulta diagnosticar falhas em produção. Se fizer sentido, vale tratar isso de uma vez para todos os Services.

## Observações fora do escopo deste diff
- O diff também altera `apps/web/src/app/app.spec.ts` e `apps/web/src/app/features/trips/trip-detail/trip-detail-page.spec.ts`, que não estão em "Arquivos previstos" da tarefa. As mudanças só adaptam esses testes à nova fonte do veículo, já que sem elas os testes quebrariam, e não violam a arquitetura. Decidir se a tarefa pode tocar nesses arquivos cabe ao revisor de conformidade.
- A §6 do `architecture.md` (linha da US08) ainda dá `db.json: vehicles` como fonte de placa e cor do `confirmedVehicle`. É a atualizar quando a #36 fechar.
