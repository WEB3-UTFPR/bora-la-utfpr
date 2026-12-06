/**
 * "Que dia é hoje": a regra única do dia do calendário, sem Angular. A busca da US07
 * (`TripService`) e as ocorrências da US06 (`recurrence.ts`) usam esta mesma função.
 */

/** Dia do calendário no fuso local do navegador, no formato YYYY-MM-DD. */
export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
