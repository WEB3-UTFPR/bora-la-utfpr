import { InjectionToken } from '@angular/core';

/** Relógio da autenticação: validade dos links de confirmação e fim do bloqueio (RN18). */
export const AUTH_CLOCK = new InjectionToken<() => Date>('AUTH_CLOCK', {
  providedIn: 'root',
  factory: () => () => new Date(),
});
