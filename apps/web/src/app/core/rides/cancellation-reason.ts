/** Mínimo de palavras do motivo de um cancelamento (RN14). */
const MIN_REASON_WORDS = 3;

/**
 * O motivo tem pelo menos três palavras (CA6, RN14)? As palavras são separadas por espaço, e
 * espaços a mais não contam como palavra. A caixa do motivo usa esta função como validador, e o
 * `CancellationService` confere de novo antes de gravar.
 */
export function hasValidReason(text: string): boolean {
  return text.split(/\s+/).filter((word) => word.length > 0).length >= MIN_REASON_WORDS;
}
