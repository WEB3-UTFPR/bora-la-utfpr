import { InjectionToken } from '@angular/core';

/** Endereço base da API: único ponto de configuração para todos os Services de `core/`. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  // TODO #22: Trocar o json-server pelas tabelas/projeções públicas do Supabase na Entrega 3.
  factory: () => 'http://localhost:3000',
});
