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

  return {
    client: { auth } as unknown as SupabaseClient,
    auth,
    emit: (event, session) => listeners.forEach((listener) => listener(event, session)),
    store: (session) => storage?.setItem(SUPABASE_STORAGE_KEY, JSON.stringify(session)),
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
