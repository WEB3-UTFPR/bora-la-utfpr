import { Routes } from '@angular/router';

export const tripsRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./trips-page').then((m) => m.TripsPage),
  },
  {
    path: ':tripId',
    loadComponent: () => import('./trip-detail/trip-detail-page').then((m) => m.TripDetailPage),
  },
];
