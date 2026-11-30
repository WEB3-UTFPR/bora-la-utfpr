import { Routes } from '@angular/router';

export const vehiclesRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./vehicles-page').then((m) => m.VehiclesPage),
  },
  {
    path: 'new',
    loadComponent: () => import('./vehicles-page').then((m) => m.VehiclesPage),
    data: { showForm: true },
  },
];
