import { TestBed } from '@angular/core/testing';
import { RememberMeStorage } from './remember-me-storage';

describe('RememberMeStorage (US02 CA4 — onde a sessão do Supabase fica guardada)', () => {
  const key = 'sb-test-auth-token';
  const value = '{"access_token":"token-de-teste"}';
  let storage: RememberMeStorage;

  function clearDrawers(): void {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  }

  function createStorage(): RememberMeStorage {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    return TestBed.inject(RememberMeStorage);
  }

  beforeEach(() => {
    clearDrawers();
    storage = createStorage();
  });

  afterEach(() => {
    clearDrawers();
  });

  it('should write to localStorage when "remember me" is on, so the session survives closing the app', () => {
    storage.setRememberMe(true);
    storage.setItem(key, value);

    expect(localStorage.getItem(key)).toBe(value);
    expect(sessionStorage.getItem(key)).toBeNull();
  });

  it('should write to sessionStorage when "remember me" is off, so the session ends with the tab', () => {
    storage.setRememberMe(false);
    storage.setItem(key, value);

    expect(sessionStorage.getItem(key)).toBe(value);
    expect(localStorage.getItem(key)).toBeNull();
  });

  it('should clear the same key from the other drawer when writing', () => {
    storage.setRememberMe(true);
    storage.setItem(key, value);
    storage.setRememberMe(false);
    storage.setItem(key, value);

    expect(localStorage.getItem(key)).toBeNull();
    expect(sessionStorage.getItem(key)).toBe(value);
  });

  it('should read the tab drawer first and then the persistent one', () => {
    localStorage.setItem(key, 'lembrada');
    expect(storage.getItem(key)).toBe('lembrada');

    sessionStorage.setItem(key, 'desta-aba');
    expect(storage.getItem(key)).toBe('desta-aba');
  });

  it('should return null when no drawer has the key', () => {
    expect(storage.getItem(key)).toBeNull();
  });

  it('should remove the key from both drawers', () => {
    localStorage.setItem(key, value);
    sessionStorage.setItem(key, value);

    storage.removeItem(key);

    expect(localStorage.getItem(key)).toBeNull();
    expect(sessionStorage.getItem(key)).toBeNull();
  });

  it('should keep a remembered session in localStorage when the client rewrites it after reopening the app', () => {
    localStorage.setItem(key, value);

    storage.setItem(key, '{"access_token":"token-renovado"}');

    expect(localStorage.getItem(key)).toBe('{"access_token":"token-renovado"}');
    expect(sessionStorage.getItem(key)).toBeNull();
  });
});
