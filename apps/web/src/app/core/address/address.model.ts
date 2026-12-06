/** Endereço de encontro preenchido pela consulta do CEP (CA8). */
export interface Address {
  street: string;
  neighborhood: string;
  city: string;
  state: string;
}

/**
 * `CEP_NOT_FOUND`: a ViaCEP respondeu, mas o CEP não existe.
 * `CEP_SERVICE_UNAVAILABLE`: a consulta à ViaCEP falhou (fora do ar ou sem internet).
 */
export type AddressErrorCode = 'CEP_NOT_FOUND' | 'CEP_SERVICE_UNAVAILABLE';

/** Erro normalizado da consulta de endereço (architecture §2.1). */
export interface AddressServiceError {
  code: AddressErrorCode;
  message: string;
}
