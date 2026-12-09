// Prova de RLS da tabela `vehicles` (issue #36, CA2 e CA3), rodada contra o projeto Supabase.
// Cria duas contas de teste: a conta A cadastra um veículo; a conta B tenta alterar e excluir
// esse veículo; um visitante sem login tenta ler a tabela. Termina com código 1 se algo falhar.
// Uso: npm run verify:rls  (ou: node scripts/verificar-rls-veiculos.mjs)
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

function readEnvironment() {
  const path = new URL('../apps/web/src/environments/environment.ts', import.meta.url);
  const source = readFileSync(path, 'utf8');
  const pick = (key) => source.match(new RegExp(`${key}:\\s*'([^']+)'`))?.[1];
  return { url: pick('supabaseUrl'), key: pick('supabasePublishableKey') };
}

const fallback = readEnvironment();
const SUPABASE_URL = process.env.SUPABASE_URL ?? fallback.url;
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY ?? fallback.key;

// O Supabase recusa domínios inventados; a confirmação de e-mail está desligada, então
// nenhuma mensagem é enviada para esse endereço.
const EMAIL_DOMAIN = process.env.RLS_TEST_EMAIL_DOMAIN ?? 'gmail.com';

const newClient = () =>
  createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

let failures = 0;
function check(description, passed, detail) {
  console.log(`${passed ? 'OK     ' : 'FALHOU '} ${description}${detail ? ` (${detail})` : ''}`);
  if (!passed) failures++;
}

async function signUp(label) {
  const client = newClient();
  const email = `boralautfpr.rls.${label}.${Date.now()}@${EMAIL_DOMAIN}`;
  const { data, error } = await client.auth.signUp({
    email,
    password: `Senha-${crypto.randomUUID()}`,
  });
  if (error || !data.session) {
    throw new Error(`não foi possível criar a conta ${label}: ${error?.message ?? 'sem sessão'}`);
  }
  return client;
}

async function main() {
  const accountA = await signUp('a');
  const accountB = await signUp('b');
  const visitor = newClient();

  const plate = `RLS${String(Date.now()).slice(-4)}`;
  const created = await accountA
    .from('vehicles')
    .insert({ user_id: 'rls-check', license_plate: plate, color: 'Cinza', passenger_capacity: 3 })
    .select()
    .single();
  check('conta A cadastra um veículo', !created.error && !!created.data, created.error?.message);
  if (created.error || !created.data) return;
  const vehicleId = created.data.id;

  try {
    const readByB = await accountB.from('vehicles').select('id').eq('id', vehicleId);
    check('conta B lê o veículo da conta A', readByB.data?.length === 1, readByB.error?.message);

    await accountB.from('vehicles').update({ color: 'Vermelho' }).eq('id', vehicleId);
    await accountB.from('vehicles').delete().eq('id', vehicleId);
    const afterB = await accountA.from('vehicles').select('color').eq('id', vehicleId);
    check(
      'conta B não exclui o veículo da conta A',
      afterB.data?.length === 1,
      afterB.error?.message,
    );
    check(
      'conta B não altera o veículo da conta A',
      afterB.data?.[0]?.color === 'Cinza',
      afterB.data?.[0] ? `cor atual: ${afterB.data[0].color}` : afterB.error?.message,
    );

    const visitorRead = await visitor.from('vehicles').select('id');
    const visitorSawNothing = !!visitorRead.error || visitorRead.data.length === 0;
    check(
      'visitante sem login não lê nenhum veículo',
      visitorSawNothing,
      visitorRead.error
        ? `recusado: ${visitorRead.error.message}`
        : `${visitorRead.data.length} linha(s)`,
    );
  } finally {
    const cleanup = await accountA.from('vehicles').delete().eq('id', vehicleId).select('id');
    check(
      'conta A exclui o próprio veículo de teste',
      cleanup.data?.length === 1,
      cleanup.error?.message,
    );
  }
}

try {
  await main();
} catch (error) {
  check('execução do script', false, error.message);
}
console.log(
  failures === 0
    ? '\nRLS de vehicles: tudo certo.'
    : `\nRLS de vehicles: ${failures} verificação(ões) falharam.`,
);
// `exitCode` em vez de `process.exit`: sair à força derrubava o Node no Windows.
process.exitCode = failures === 0 ? 0 : 1;
