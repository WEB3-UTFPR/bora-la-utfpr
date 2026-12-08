import { inject, InjectionToken } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';
import { RememberMeStorage } from './remember-me-storage';

/** O cliente do Supabase do app. Nos testes, troque por um dublê: nenhum teste fala com a internet. */
export const SUPABASE_CLIENT = new InjectionToken<SupabaseClient>('SUPABASE_CLIENT', {
  providedIn: 'root',
  factory: () =>
    createClient(environment.supabaseUrl, environment.supabasePublishableKey, {
      auth: { storage: inject(RememberMeStorage) },
    }),
});
