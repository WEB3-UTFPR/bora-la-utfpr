import { Routes } from '@angular/router';

export const tripsRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./trips-page').then((m) => m.TripsPage),
  },
  {
    path: 'new',
    loadComponent: () => import('./trip-form/trip-form-page').then((m) => m.TripFormPage),
  },
  {
    path: ':tripId',
    loadComponent: () => import('./trip-detail/trip-detail-page').then((m) => m.TripDetailPage),
  },
];
