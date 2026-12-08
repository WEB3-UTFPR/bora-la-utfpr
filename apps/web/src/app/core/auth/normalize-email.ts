/** Forma única do e-mail para guardar e comparar contas. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
