import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, tap, throwError } from 'rxjs';
import { API_BASE_URL } from './api-base-url';
import { isOurApi } from './is-our-api';
import { ServerStatusService } from './server-status.service';

/**
 * Acompanha a saúde do nosso servidor de dados: status 0 ou 5xx marca indisponível, sucesso limpa.
 * O erro segue adiante para os Services manterem suas mensagens. APIs de fora são ignoradas.
 */
export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  if (!isOurApi(request.url, inject(API_BASE_URL))) {
    return next(request);
  }

  const status = inject(ServerStatusService);
  return next(request).pipe(
    tap((event) => {
      if (event instanceof HttpResponse) {
        status.markAvailable();
      }
    }),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && (error.status === 0 || error.status >= 500)) {
        status.markUnavailable();
      }
      return throwError(() => error);
    }),
  );
};
