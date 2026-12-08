import { inject, Injectable } from '@angular/core';
import { PERSISTENT_SESSION_STORAGE, TAB_SESSION_STORAGE } from './session-store';

/**
 * Onde o cliente do Supabase guarda a sessão, conforme "Lembrar de mim" (CA4):
 * ligado, no `localStorage` (sobrevive a fechar o app); desligado, no `sessionStorage`
 * (acaba com a aba). Compatível com o `auth.storage` do supabase-js.
 */
@Injectable({
  providedIn: 'root',
})
export class RememberMeStorage {
  private readonly persistentStorage = inject(PERSISTENT_SESSION_STORAGE);
  private readonly tabStorage = inject(TAB_SESSION_STORAGE);

  /** `null` enquanto ninguém escolheu nesta carga do app: aí vale a gaveta onde a sessão já está. */
  private rememberMe: boolean | null = null;

  /** Chamado antes de entrar, com a escolha da pessoa. */
  setRememberMe(rememberMe: boolean): void {
    this.rememberMe = rememberMe;
  }

  getItem(key: string): string | null {
    return this.tabStorage.getItem(key) ?? this.persistentStorage.getItem(key);
  }

  /** Grava na gaveta escolhida e apaga a mesma chave da outra. */
  setItem(key: string, value: string): void {
    const remember = this.rememberMe ?? this.persistentStorage.getItem(key) !== null;
    const target = remember ? this.persistentStorage : this.tabStorage;
    const other = remember ? this.tabStorage : this.persistentStorage;

    other.removeItem(key);
    target.setItem(key, value);
  }

  /** Apaga das duas gavetas: sair encerra a sessão mesmo com "Lembrar de mim" (CA5). */
  removeItem(key: string): void {
    this.persistentStorage.removeItem(key);
    this.tabStorage.removeItem(key);
  }
}
