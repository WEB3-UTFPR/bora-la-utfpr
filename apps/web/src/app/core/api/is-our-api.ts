/**
 * Diz se a URL é do nosso servidor de dados (`API_BASE_URL`).
 * Depois do prefixo só pode vir `/`, `?` ou o fim: `http://localhost:3000.evil.com` não é nosso.
 */
export function isOurApi(url: string, baseUrl: string): boolean {
  const base = baseUrl.replace(/\/+$/, '');
  if (!url.startsWith(base)) {
    return false;
  }

  const next = url.charAt(base.length);
  return next === '' || next === '/' || next === '?';
}
