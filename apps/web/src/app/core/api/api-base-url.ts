import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

/**
 * Endereço base da API: único ponto de configuração para todos os Services de `core/`.
 * Vem do ambiente: json-server local no `ng serve`/`ng test`, API de demonstração no build de produção.
 */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  // TODO #22: Trocar o json-server pelas tabelas/projeções públicas do Supabase na Entrega 3.
  factory: () => environment.apiBaseUrl,
});
