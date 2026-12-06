import { inject, Injectable, InjectionToken } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { catchError, Observable, of, switchMap, throwError } from 'rxjs';
import { Address, AddressServiceError } from './address.model';

/**
 * API pública ViaCEP (ID20). Não é o json-server: não usa o `API_BASE_URL` e não leva token
 * (architecture §2.1, interceptors).
 */
export const VIACEP_BASE_URL = new InjectionToken<string>('VIACEP_BASE_URL', {
  providedIn: 'root',
  factory: () => 'https://viacep.com.br/ws',
});

export const CEP_NOT_FOUND_MESSAGE =
  'CEP não encontrado. Confira os números ou preencha o endereço manualmente.';

export const CEP_SERVICE_UNAVAILABLE_MESSAGE =
  'Não foi possível consultar o CEP agora. Preencha o endereço manualmente.';

const CEP_NOT_FOUND_ERROR: AddressServiceError = {
  code: 'CEP_NOT_FOUND',
  message: CEP_NOT_FOUND_MESSAGE,
};

const CEP_SERVICE_UNAVAILABLE_ERROR: AddressServiceError = {
  code: 'CEP_SERVICE_UNAVAILABLE',
  message: CEP_SERVICE_UNAVAILABLE_MESSAGE,
};

/** Formato bruto da ViaCEP; não sai deste arquivo. CEP inexistente volta como `{ erro: true }`. */
interface ViaCepResponse {
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean | string;
}

/** CEP digitado com máscara, ponto ou espaço: fica só com os dígitos. */
export function normalizeCep(cep: string): string {
  return cep.replace(/\D/g, '');
}

export function isAddressServiceError(error: unknown): error is AddressServiceError {
  return error === CEP_NOT_FOUND_ERROR || error === CEP_SERVICE_UNAVAILABLE_ERROR;
}

function toAddress(response: ViaCepResponse): Observable<Address> {
  if (response.erro === true || response.erro === 'true') {
    return throwError(() => CEP_NOT_FOUND_ERROR);
  }
  return of({
    street: response.logradouro ?? '',
    neighborhood: response.bairro ?? '',
    city: response.localidade ?? '',
    state: response.uf ?? '',
  });
}

@Injectable({
  providedIn: 'root',
})
export class AddressService {
  private readonly http = inject(HttpClient);
  private readonly viaCepBaseUrl = inject(VIACEP_BASE_URL);

  lookupCep(cep: string): Observable<Address> {
    return this.http
      .get<ViaCepResponse>(`${this.viaCepBaseUrl}/${encodeURIComponent(normalizeCep(cep))}/json/`)
      .pipe(
        // Só a falha HTTP vira erro normalizado; defeito interno segue sem disfarce (lição da US07).
        catchError((error: unknown) =>
          throwError(() =>
            error instanceof HttpErrorResponse ? CEP_SERVICE_UNAVAILABLE_ERROR : error,
          ),
        ),
        switchMap(toAddress),
      );
  }
}
