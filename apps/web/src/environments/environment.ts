/**
 * Configuração de produção (padrão do build). A chave do Supabase é a publicável: pode ir
 * para o navegador. No `ng serve` e no `ng test`, este arquivo é trocado por
 * `environment.development.ts` (`fileReplacements` no `angular.json`).
 */
export const environment = {
  apiBaseUrl: 'https://bora-la-utfpr.onrender.com',
  supabaseUrl: 'https://lwzpfulqjrtpllrdmvos.supabase.co',
  supabasePublishableKey: 'sb_publishable_-wCmyBj1UeAZJvqWvu_xbg_5o4QmrOW',
};
