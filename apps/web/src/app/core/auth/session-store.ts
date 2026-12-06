import { inject, Injectable, InjectionToken } from '@angular/core';

// TODO #22: sessão simulada no navegador; na E3 o Supabase Auth emite e guarda a sessão (JWT).

export const SESSION_KEY = 'bora-la.session';

/** O bilhete da sessão: só a identificação da conta e do perfil, nunca senha nem resumo (CA10). */
export interface StoredSession {
  accountId: string;
  userId: string;
}

/** Gaveta de "Lembrar de mim": sobrevive a fechar o navegador (CA2). */
export const PERSISTENT_SESSION_STORAGE = new InjectionToken<Storage>(
  'PERSISTENT_SESSION_STORAGE',
  { providedIn: 'root', factory: () => localStorage },
);

/** Gaveta sem "Lembrar de mim": acaba quando a aba fecha, resiste a recarregar (CA3). */
export const TAB_SESSION_STORAGE = new InjectionToken<Storage>('TAB_SESSION_STORAGE', {
  providedIn: 'root',
  factory: () => sessionStorage,
});

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

function parseSession(raw: string): StoredSession | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (typeof parsed !== 'object' || parsed === null) {
    return null;
  }

  const { accountId, userId } = parsed as Record<string, unknown>;
  if (!isNonEmptyString(accountId) || !isNonEmptyString(userId)) {
    return null;
  }

  return { accountId, userId };
}

@Injectable({
  providedIn: 'root',
})
export class SessionStore {
  private readonly persistentStorage = inject(PERSISTENT_SESSION_STORAGE);
  private readonly tabStorage = inject(TAB_SESSION_STORAGE);

  /** Grava na gaveta escolhida por "Lembrar de mim" e esvazia a outra. */
  save(session: StoredSession, rememberMe: boolean): void {
    const target = rememberMe ? this.persistentStorage : this.tabStorage;
    const other = rememberMe ? this.tabStorage : this.persistentStorage;
    const { accountId, userId } = session;

    other.removeItem(SESSION_KEY);
    target.setItem(SESSION_KEY, JSON.stringify({ accountId, userId }));
  }

  /**
   * Devolve o primeiro bilhete válido; o desta aba tem precedência sobre o lembrado.
   * Bilhete com JSON inválido ou campos faltando/errados é apagado só da sua gaveta,
   * sem levar junto o bilhete válido da outra. Sem bilhete válido, volta `null`.
   */
  read(): StoredSession | null {
    // As duas são lidas para que um bilhete estragado não fique esquecido em nenhuma.
    const tabSession = this.readDrawer(this.tabStorage);
    const rememberedSession = this.readDrawer(this.persistentStorage);

    return tabSession ?? rememberedSession;
  }

  private readDrawer(storage: Storage): StoredSession | null {
    const raw = storage.getItem(SESSION_KEY);
    if (raw === null) {
      return null;
    }

    const session = parseSession(raw);
    if (!session) {
      storage.removeItem(SESSION_KEY);
    }
    return session;
  }

  /** "Sair" esvazia as duas gavetas, mesmo com "Lembrar de mim" (CA4). */
  clear(): void {
    this.persistentStorage.removeItem(SESSION_KEY);
    this.tabStorage.removeItem(SESSION_KEY);
  }
}
