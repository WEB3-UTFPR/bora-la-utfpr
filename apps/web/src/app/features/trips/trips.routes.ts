import { Routes } from '@angular/router';
import { driverGuard, signedInGuard } from '../../core/auth/auth.guards';
import { tripResolver } from './trip-detail/trip.resolver';

export const tripsRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./trips-page').then((m) => m.TripsPage),
  },
  {
    path: 'new',
    // Tela de motorista: exige login e conta confirmada e sem bloqueio (US02 CA8, CA6).
    canActivate: [signedInGuard, driverGuard],
    loadComponent: () => import('./trip-form/trip-form-page').then((m) => m.TripFormPage),
  },
  {
    path: ':tripId',
    // A viagem chega pronta à tela; a inexistente vai para a 404 (#36 CA6, CA7).
    resolve: { resolvedTrip: tripResolver },
    loadComponent: () => import('./trip-detail/trip-detail-page').then((m) => m.TripDetailPage),
  },
];
