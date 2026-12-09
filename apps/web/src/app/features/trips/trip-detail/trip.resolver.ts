import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import { catchError, of } from 'rxjs';
import { PublicTrip } from '../../../core/trips/trip.model';
import { isTripServiceError, TripService } from '../../../core/trips/trip.service';

/**
 * Busca a viagem de `/trips/:tripId` antes de a tela aparecer (#36 CA6). A viagem que não existe
 * vai para a página 404 sem trocar o endereço digitado (CA7). Qualquer outra falha (rede, viagem
 * cancelada, lotada ou que já saiu) entrega `null`: a tela consulta de novo e mostra o aviso de
 * hoje, com "Tentar novamente" quando cabe (US07 CA5, CA7).
 */
export const tripResolver: ResolveFn<PublicTrip | null> = (route) => {
  const router = inject(Router);
  return inject(TripService)
    .getPublicTrip(route.paramMap.get('tripId') ?? '')
    .pipe(
      catchError((error: unknown) =>
        of(
          isTripServiceError(error) && error.code === 'TRIP_NOT_FOUND'
            ? new RedirectCommand(router.parseUrl('/not-found'), { skipLocationChange: true })
            : null,
        ),
      ),
    );
};
