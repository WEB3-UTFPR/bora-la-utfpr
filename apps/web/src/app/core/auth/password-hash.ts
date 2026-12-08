// TODO #22: resumo da senha da conta simulada no MVP (E2). Na E3 o Supabase Auth
// guarda a senha e esta função deixa de existir.

/** SHA-256 (Web Crypto) de `salt + password`, em texto hexadecimal. */
export async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(salt + password);
  const digest = await crypto.subtle.digest('SHA-256', data);

  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
