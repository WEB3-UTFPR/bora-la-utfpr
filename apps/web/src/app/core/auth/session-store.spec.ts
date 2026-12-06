import { TestBed } from '@angular/core/testing';
import {
  PERSISTENT_SESSION_STORAGE,
  SESSION_KEY,
  SessionStore,
  StoredSession,
  TAB_SESSION_STORAGE,
} from './session-store';

describe('SessionStore (US02 — lembrar ou esquecer a sessão)', () => {
  const session: StoredSession = { accountId: 'auth-demo-driver', userId: 'user-demo-1' };
  let store: SessionStore;

  function clearDrawers(): void {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  }

  beforeEach(() => {
    clearDrawers();
    TestBed.configureTestingModule({});
    store = TestBed.inject(SessionStore);
  });

  afterEach(() => {
    clearDrawers();
  });

  it('should use the "bora-la.session" key', () => {
    expect(SESSION_KEY).toBe('bora-la.session');
  });

  it('should keep the session in localStorage when "remember me" is checked (CA2)', () => {
    store.save(session, true);

    expect(JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null')).toEqual(session);
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('should keep the session in sessionStorage when "remember me" is unchecked (CA3)', () => {
    store.save(session, false);

    expect(JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null')).toEqual(session);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('should empty the other drawer when saving, so only one session is kept', () => {
    store.save(session, true);
    store.save(session, false);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();

    store.save(session, true);
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('should save only the account and profile ids, even if more is handed over (CA10)', () => {
    const withExtras = {
      ...session,
      password: 'demo1234',
      passwordHash: 'resumo',
    } as StoredSession;

    store.save(withExtras, true);

    const raw = localStorage.getItem(SESSION_KEY) ?? '';
    expect(JSON.parse(raw)).toEqual(session);
    expect(raw).not.toContain('demo1234');
    expect(raw).not.toContain('resumo');
  });

  it('should read the session back from either drawer', () => {
    store.save(session, true);
    expect(store.read()).toEqual(session);

    store.save(session, false);
    expect(store.read()).toEqual(session);
  });

  it('should prefer the session of this tab when both drawers hold one', () => {
    // Outra aba pode ter gravado uma sessão lembrada enquanto esta aba tinha a sua.
    localStorage.setItem(SESSION_KEY, JSON.stringify({ accountId: 'auth-x', userId: 'user-x' }));
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));

    expect(store.read()).toEqual(session);
  });

  it('should fall back to the remembered session when the tab one is damaged, discarding only the damaged one', () => {
    sessionStorage.setItem(SESSION_KEY, '{nao-e-json');
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));

    expect(store.read()).toEqual(session);
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
    expect(JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null')).toEqual(session);
  });

  it('should keep the tab session and discard only a damaged remembered one', () => {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    localStorage.setItem(SESSION_KEY, JSON.stringify({ accountId: 'auth-demo-driver' }));

    expect(store.read()).toEqual(session);
    expect(JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null')).toEqual(session);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('should discard both drawers and read null when both hold a damaged session', () => {
    sessionStorage.setItem(SESSION_KEY, '{nao-e-json');
    localStorage.setItem(SESSION_KEY, '[]');

    expect(store.read()).toBeNull();
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('should read null when there is no session', () => {
    expect(store.read()).toBeNull();
  });

  it('should read null for a damaged session, without throwing', () => {
    for (const damaged of [
      '{nao-e-json',
      'null',
      '"texto"',
      '42',
      '[]',
      '{}',
      JSON.stringify({ accountId: 'auth-demo-driver' }),
      JSON.stringify({ userId: 'user-demo-1' }),
      JSON.stringify({ accountId: 7, userId: 'user-demo-1' }),
      JSON.stringify({ accountId: 'auth-demo-driver', userId: null }),
      JSON.stringify({ accountId: '', userId: 'user-demo-1' }),
    ]) {
      localStorage.setItem(SESSION_KEY, damaged);

      expect(store.read()).toBeNull();
    }
  });

  it('should read only the ids from a session that carries extra fields', () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ ...session, passwordHash: 'resumo' }));

    expect(store.read()).toEqual(session);
  });

  it('should empty both drawers on clear, even with "remember me" (CA4)', () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));

    store.clear();

    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
    expect(store.read()).toBeNull();
  });

  it('should leave other keys of the drawers untouched on clear', () => {
    localStorage.setItem('outra-chave', 'valor');
    store.save(session, true);

    store.clear();

    expect(localStorage.getItem('outra-chave')).toBe('valor');
    localStorage.removeItem('outra-chave');
  });

  it('should use the drawers given by the injection tokens', () => {
    const persistent = new Map<string, string>();
    const tab = new Map<string, string>();
    const asStorage = (map: Map<string, string>): Storage =>
      ({
        getItem: (key: string) => map.get(key) ?? null,
        setItem: (key: string, value: string) => map.set(key, value),
        removeItem: (key: string) => map.delete(key),
      }) as unknown as Storage;

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: PERSISTENT_SESSION_STORAGE, useValue: asStorage(persistent) },
        { provide: TAB_SESSION_STORAGE, useValue: asStorage(tab) },
      ],
    });
    const isolated = TestBed.inject(SessionStore);

    isolated.save(session, true);
    expect(persistent.has(SESSION_KEY)).toBe(true);
    expect(tab.has(SESSION_KEY)).toBe(false);

    isolated.save(session, false);
    expect(persistent.has(SESSION_KEY)).toBe(false);
    expect(tab.has(SESSION_KEY)).toBe(true);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
  });
});
