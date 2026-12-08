import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { API_BASE_URL } from '../api/api-base-url';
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

// Depois do prefixo só pode vir `/`, `?` ou o fim: `http://localhost:3000.evil.com` não é nosso.
function isOurApi(url: string, baseUrl: string): boolean {
  const base = baseUrl.replace(/\/+$/, '');
  if (!url.startsWith(base)) {
    return false;
  }

  const next = url.charAt(base.length);
  return next === '' || next === '/' || next === '?';
}
