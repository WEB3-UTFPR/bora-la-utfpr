// TODO #22: formato do link simulado (`/auth/<rota>?token=<token>`) da caixa de demonstração;
// na E3 o Supabase Auth emite os links de confirmação e de recuperação.
/** Token de um link simulado (`/auth/confirm-email?token=...`, `/auth/reset-password?token=...`). */
export function extractLinkToken(link: string): string {
  const queryIndex = link.indexOf('?');
  if (queryIndex === -1) {
    return '';
  }
  return new URLSearchParams(link.slice(queryIndex + 1)).get('token') ?? '';
}
