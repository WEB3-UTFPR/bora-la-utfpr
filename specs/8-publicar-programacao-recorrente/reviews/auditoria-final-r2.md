# Auditoria Final: Issue #8 (US06), rodada 2

**Veredito:** PRONTO PARA PR

A pendência 1 da rodada 1 foi resolvida como o Gabriel decidiu, pelo caminho (a). O diff da branch continua de acordo com o `spec.md`. Não alterei nenhum arquivo.

## Pendência 1 da r1 (texto de "Abandono no meio")

**Resolvida.** Commit `40800ea`:
- **Novo texto da seção:** em `/home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/spec.md`, a seção "Abandono no meio" agora diz: "Se a pessoa fechar a aba ou sair da tela no meio do envio, algumas ocorrências podem ficar salvas e publicadas no MVP, e uma nova publicação não as reconhece (o "sem duplicar" do CA8 vale só para quem tenta de novo sem sair da tela); na E3 o banco garante o "tudo ou nada" (`// TODO #22`)."
- **Cobre os dois casos:** o texto inclui fechar a aba e também a navegação interna, que era o agravante do `takeUntilDestroyed`.
- **Bate com o código e com a própria spec:** a tela guarda o id só na memória, como já dizem a linha "Sem duplicar (CA8)" da tabela e o quarto ajuste.
- **Registro do sexto ajuste:** está no bloco de ajustes da spec, com data e autor da decisão. A triagem está em `/home/user/bora-la-utfpr/specs/8-publicar-programacao-recorrente/reviews/auditoria-final-decisoes-r1.md`, com o item 1 aceito pelo caminho (a) e justificativa.
- **Linha `status`:** continua `aprovada`. Pelo `git log -p`, quem a trocou de `rascunho` para `aprovada` foi o Gabriel (`72d07b7`). Nenhum commit de agente mexeu nela, nem o `40800ea`.

## Diff inteiro da branch (`origin/develop...HEAD`)

- **Desde a r1 (`ce41582..HEAD`), só mudaram dois arquivos .md:** `spec.md` e `auditoria-final-decisoes-r1.md`. Nenhum código mudou, então os critérios CA1 a CA10 continuam atendidos com as mesmas evidências da r1.
- **Testes:** não rodei a suíte de novo, como o despacho permitiu. Vale o último resultado informado (238 passando), porque depois dele só mudaram arquivos .md.
- **Escopo:** nada novo fora da spec.
- **`docs/prd.md`:** ok. A US06 está `Live` (`:156`) e o histórico 1.0.3 está em `:401`.
- **`docs/architecture.md`:** ok. O parágrafo de apoio da US06 (`:444-450`) diz que "a tela guarda o id" e fala em "sem duplicar" na nova tentativa. Isso é coerente com o recorte "sem sair da tela" e não promete nada sobre fechar a aba.
- **`specs/README.md`:** ok. A linha #8 diz "Aprovada, implementada (5 tarefas)".
- **Dívida declarada:** sem mudança desde a r1. Os comentários `// TODO #22` e `// TODO #11` estão no código, e as Issues correspondentes foram conferidas abertas na r1.

## Pendências que bloqueiam o PR

Nenhuma.

## Observações que não bloqueiam

As da r1 continuam em aberto e podem virar Issues de manutenção:
- os ids de ocorrência montados em `recurrence.ts` não são usados, e os testes "fixed id… (CA8)" têm um rótulo que engana;
- o CSS de `legend` em `styles.css:395` não tem uso;
- o bundle inicial está em 513,54 kB, contra o orçamento de 500 kB;
- as sugestões da rodada 2 da Tarefa 4 ficaram sem tratamento.

O PR deve ir para a `develop`. A seção "O que este PR faz e por quê" pode usar os bullets de matéria-prima da r1, que continuam valendo. Vale acrescentar uma linha sobre o sexto ajuste: no MVP, sair da tela no meio do envio pode deixar viagens publicadas, e isso fica para o `TODO #22`.
