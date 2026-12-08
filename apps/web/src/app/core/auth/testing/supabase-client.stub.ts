import { inject, Provider } from '@angular/core';
import {
  AuthApiError,
  AuthChangeEvent,
  AuthError as SupabaseAuthError,
  Session,
  SupabaseClient,
  User as SupabaseUser,
} from '@supabase/supabase-js';
import { vi } from 'vitest';
import { RememberMeStorage } from '../remember-me-storage';
import { SUPABASE_CLIENT } from '../supabase-client';

// Dublê do cliente do Supabase: nenhum teste fala com a internet.

/** Chave em que o dublê guarda a sessão na gaveta do "Lembrar de mim". */
export const SUPABASE_STORAGE_KEY = 'sb-test-auth-token';

export interface SignInAnswer {
  data: { user: SupabaseUser | null; session: Session | null };
  error: SupabaseAuthError | null;
}

export interface SessionAnswer {
  data: { session: Session | null };
  error: SupabaseAuthError | null;
}

export interface SignUpCredentials {
  email: string;
  password: string;
  options?: { data?: Record<string, unknown> };
}

type AuthChangeListener = (event: AuthChangeEvent, session: Session | null) => void;

export interface FakeSupabase {
  client: SupabaseClient;
  auth: {
    signInWithPassword: ReturnType<
      typeof vi.fn<(credentials: { email: string; password: string }) => Promise<SignInAnswer>>
    >;
    signUp: ReturnType<typeof vi.fn<(credentials: SignUpCredentials) => Promise<SignInAnswer>>>;
    signOut: ReturnType<typeof vi.fn<(options?: { scope?: string }) => Promise<{ error: null }>>>;
    getSession: ReturnType<typeof vi.fn<() => Promise<SessionAnswer>>>;
    onAuthStateChange: ReturnType<
      typeof vi.fn<
        (listener: AuthChangeListener) => { data: { subscription: { unsubscribe: () => void } } }
      >
    >;
  };
  /** O banco de mentira: as consultas de `from()` esperam a resposta do teste. */
  database: FakeDatabase;
  /** Avisa o serviço de uma mudança da sessão, como o cliente real faz. */
  emit(event: AuthChangeEvent, session: Session | null): void;
  /** Guarda a sessão na gaveta, como o cliente real faz ao entrar. */
  store(session: Session): void;
}

/**
 * Sem gaveta, o dublê não guarda nada: não há sessão até o teste responder. Com a gaveta
 * do "Lembrar de mim", ele lê e apaga a sessão nela, como o cliente real.
 */
export function createFakeSupabase(storage?: RememberMeStorage): FakeSupabase {
  const listeners: AuthChangeListener[] = [];
  const auth: FakeSupabase['auth'] = {
    signInWithPassword:
      vi.fn<(credentials: { email: string; password: string }) => Promise<SignInAnswer>>(),
    signUp: vi.fn<(credentials: SignUpCredentials) => Promise<SignInAnswer>>(),
    signOut: vi.fn(async () => {
      storage?.removeItem(SUPABASE_STORAGE_KEY);
      return { error: null };
    }),
    getSession: vi.fn(async (): Promise<SessionAnswer> => {
      const raw = storage?.getItem(SUPABASE_STORAGE_KEY) ?? null;
      return { data: { session: raw ? (JSON.parse(raw) as Session) : null }, error: null };
    }),
    onAuthStateChange: vi.fn((listener: AuthChangeListener) => {
      listeners.push(listener);
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    }),
  };

  const database = createFakeDatabase();
  const client = { auth, from: database.from } as unknown as SupabaseClient;
  const supabase: FakeSupabase = {
    client,
    auth,
    database,
    emit: (event, session) => listeners.forEach((listener) => listener(event, session)),
    store: (session) => storage?.setItem(SUPABASE_STORAGE_KEY, JSON.stringify(session)),
  };
  fakes.set(client, supabase);
  return supabase;
}

const fakes = new WeakMap<SupabaseClient, FakeSupabase>();

/** O dublê por trás de um `SUPABASE_CLIENT` de mentira, ex.: `fakeSupabaseOf(TestBed.inject(SUPABASE_CLIENT))`. */
export function fakeSupabaseOf(client: SupabaseClient): FakeSupabase {
  const supabase = fakes.get(client);
  if (!supabase) {
    throw new Error('Este SUPABASE_CLIENT não é o dublê de createFakeSupabase.');
  }
  return supabase;
}

export type FakeOperation = 'select' | 'insert' | 'update' | 'delete';

/** O erro que o PostgREST devolve no campo `error`, com o mínimo que o app lê. */
export interface FakePostgrestError {
  message: string;
  code?: string;
}

/**
 * Uma consulta montada com `from()` que chegou ao banco de mentira (ao ser aguardada, como
 * no cliente real) e espera a resposta do teste, como o `HttpTestingController` faz com o HTTP.
 */
export interface FakeQuery {
  readonly table: string;
  readonly operation: FakeOperation;
  /** Colunas pedidas em `select(...)`, ou `null` sem `select`. */
  readonly columns: string | null;
  /** O que foi enviado em `insert(...)` ou `update(...)`. */
  readonly values: unknown;
  readonly filters: readonly { column: string; value: unknown }[];
  readonly order: { column: string; ascending: boolean } | null;
  readonly single: boolean;
  /** Responde com `{ data, error: null }`. */
  respond(data: unknown): void;
  /** Responde com `{ data: null, error }`, como o Supabase faz quando recusa. */
  fail(error?: FakePostgrestError): void;
  /** Rejeita a promessa, como o cliente real faz quando a rede cai no meio. */
  reject(reason?: unknown): void;
}

export interface FakeDatabase {
  from: ReturnType<typeof vi.fn<(table: string) => FakeQueryBuilder>>;
  /** Consultas que chegaram ao banco e ainda não foram respondidas. */
  pending(): FakeQuery[];
  /** A única consulta pendente na tabela (e na operação, se dada); falha se não houver uma só. */
  expectOne(table: string, operation?: FakeOperation): FakeQuery;
  /** Falha se houver consulta pendente na tabela (e na operação, se dada). */
  expectNone(table: string, operation?: FakeOperation): void;
  /** Falha se sobrou consulta sem resposta. */
  verify(): void;
}

/** O pedaço do construtor de consultas do supabase-js que o app usa. */
export interface FakeQueryBuilder extends PromiseLike<{ data: unknown; error: unknown }> {
  select(columns?: string): FakeQueryBuilder;
  insert(values: unknown): FakeQueryBuilder;
  update(values: unknown): FakeQueryBuilder;
  delete(): FakeQueryBuilder;
  eq(column: string, value: unknown): FakeQueryBuilder;
  order(column: string, options?: { ascending?: boolean }): FakeQueryBuilder;
  single(): FakeQueryBuilder;
}

function createFakeDatabase(): FakeDatabase {
  const pendingQueries: FakeQuery[] = [];
  const matching = (table: string, operation?: FakeOperation) =>
    pendingQueries.filter(
      (query) =>
        query.table === table && (operation === undefined || query.operation === operation),
    );
  const label = (table: string, operation?: FakeOperation) =>
    `${operation ?? 'consulta'} em "${table}"`;

  function createBuilder(table: string): FakeQueryBuilder {
    const draft: {
      operation: FakeOperation;
      columns: string | null;
      values: unknown;
      filters: { column: string; value: unknown }[];
      order: { column: string; ascending: boolean } | null;
      single: boolean;
    } = {
      operation: 'select',
      columns: null,
      values: undefined,
      filters: [],
      order: null,
      single: false,
    };
    let answer: Promise<{ data: unknown; error: unknown }> | null = null;

    // Como no cliente real, a consulta só sai quando alguém a aguarda.
    const send = (): Promise<{ data: unknown; error: unknown }> => {
      answer ??= new Promise((resolve, reject) => {
        const settle = (query: FakeQuery) => {
          const index = pendingQueries.indexOf(query);
          if (index < 0) {
            throw new Error(`A ${label(table, draft.operation)} já foi respondida.`);
          }
          pendingQueries.splice(index, 1);
        };
        const query: FakeQuery = {
          table,
          operation: draft.operation,
          columns: draft.columns,
          values: draft.values,
          filters: [...draft.filters],
          order: draft.order,
          single: draft.single,
          respond: (data) => {
            settle(query);
            resolve({ data, error: null });
          },
          fail: (error = { message: 'Falha no Supabase de mentira' }) => {
            settle(query);
            resolve({ data: null, error });
          },
          reject: (reason = new TypeError('Failed to fetch')) => {
            settle(query);
            reject(reason);
          },
        };
        pendingQueries.push(query);
      });
      return answer;
    };

    const builder: FakeQueryBuilder = {
      select: (columns = '*') => {
        draft.columns = columns;
        return builder;
      },
      insert: (values) => {
        draft.operation = 'insert';
        draft.values = values;
        return builder;
      },
      update: (values) => {
        draft.operation = 'update';
        draft.values = values;
        return builder;
      },
      delete: () => {
        draft.operation = 'delete';
        return builder;
      },
      eq: (column, value) => {
        draft.filters.push({ column, value });
        return builder;
      },
      order: (column, options) => {
        draft.order = { column, ascending: options?.ascending ?? true };
        return builder;
      },
      single: () => {
        draft.single = true;
        return builder;
      },
      then: (onFulfilled, onRejected) => send().then(onFulfilled, onRejected),
    };
    return builder;
  }

  return {
    from: vi.fn((table: string) => createBuilder(table)),
    pending: () => [...pendingQueries],
    expectOne: (table, operation) => {
      const found = matching(table, operation);
      if (found.length !== 1) {
        throw new Error(
          `Esperava uma ${label(table, operation)} pendente, encontrei ${found.length}.`,
        );
      }
      return found[0];
    },
    expectNone: (table, operation) => {
      const found = matching(table, operation);
      if (found.length > 0) {
        throw new Error(
          `Esperava nenhuma ${label(table, operation)} pendente, encontrei ${found.length}.`,
        );
      }
    },
    verify: () => {
      if (pendingQueries.length > 0) {
        const list = pendingQueries.map((query) => label(query.table, query.operation));
        throw new Error(`Consultas ao Supabase sem resposta: ${list.join(', ')}.`);
      }
    },
  };
}

export function supabaseUser(overrides: Partial<SupabaseUser> = {}): SupabaseUser {
  return {
    id: 'sb-marina',
    email: 'marina@exemplo.com',
    email_confirmed_at: '2026-12-01T10:00:00.000Z',
    user_metadata: { firstName: 'Marina', lastName: 'Demo' },
    app_metadata: {},
    aud: 'authenticated',
    created_at: '2026-12-01T09:00:00.000Z',
    ...overrides,
  };
}

export function supabaseSession(user: SupabaseUser, accessToken = 'token-1'): Session {
  return {
    access_token: accessToken,
    refresh_token: 'refresh-1',
    expires_in: 3600,
    token_type: 'bearer',
    user,
  };
}

/** O erro que o Supabase devolve para e-mail ou senha errados. */
export function invalidCredentialsError(): AuthApiError {
  return new AuthApiError('Invalid login credentials', 400, 'invalid_credentials');
}

/** O erro que o Supabase devolve ao criar conta com um e-mail já cadastrado. */
export function userAlreadyExistsError(): AuthApiError {
  return new AuthApiError('User already registered', 422, 'user_already_exists');
}

/** Conta cadastrada no Supabase de mentira. */
export interface FakeSupabaseAccount {
  readonly user: SupabaseUser;
  readonly password: string;
}

/**
 * `SUPABASE_CLIENT` de mentira com as contas dadas (lidas a cada entrada, então o teste pode
 * mudá-las antes de entrar): e-mail e senha certos conectam e guardam a sessão na gaveta do
 * "Lembrar de mim"; qualquer outra combinação devolve o erro de credenciais do Supabase.
 * O dublê fica em `TestBed.inject(SUPABASE_CLIENT).auth`.
 */
export function provideFakeSupabase(accounts: () => readonly FakeSupabaseAccount[]): Provider {
  return {
    provide: SUPABASE_CLIENT,
    useFactory: () => {
      const supabase = createFakeSupabase(inject(RememberMeStorage));
      supabase.auth.signInWithPassword.mockImplementation(
        async ({ email, password }): Promise<SignInAnswer> => {
          const found = accounts().find(
            (account) => account.user.email === email && account.password === password,
          );
          if (!found) {
            return { data: { user: null, session: null }, error: invalidCredentialsError() };
          }
          const session = supabaseSession(found.user, `token-${found.user.id}`);
          supabase.store(session);
          return { data: { user: found.user, session }, error: null };
        },
      );
      return supabase.client;
    },
  };
}
