import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { API_BASE_URL } from '../api/api-base-url';
import { isOurApi } from '../api/is-our-api';
import { AuthService } from './auth';

/**
 * Leva o token do Supabase de quem entrou às requisições do nosso servidor de dados (CA9).
 * O token só vai para o `API_BASE_URL`: APIs de fora (ViaCEP, mapas) não precisam dele, e
 * mandá-lo a terceiros entregaria a eles a credencial de quem entrou.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const token = inject(AuthService).accessToken();
  if (!token || request.headers.has('Authorization')) {
    return next(request);
  }

  if (!isOurApi(request.url, inject(API_BASE_URL))) {
    return next(request);
  }

  return next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
