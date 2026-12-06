import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth';

/**
 * Telas de motorista exigem login (US02 CA8): quem não entrou vai para a tela de
 * entrada, levando em `returnUrl` o endereço que queria abrir.
 */
export const signedInGuard: CanActivateFn = (_route, state) => {
  if (inject(AuthService).isSignedIn()) {
    return true;
  }

  return inject(Router).createUrlTree(['/auth/sign-in'], {
    queryParams: { returnUrl: state.url },
  });
};

/**
 * Conectado mas com e-mail pendente (RN03) ou conta bloqueada (RN18): vai para a busca,
 * onde a `TripsPage` mostra o aviso correspondente (US02 CA6). Usar depois do `signedInGuard`.
 */
export const driverGuard: CanActivateFn = () =>
  inject(AuthService).canDrive() ? true : inject(Router).createUrlTree(['/trips']);
