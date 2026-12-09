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
  {
    // Editar cor e capacidade (US04 CA8); o guard de `/vehicles` vale para as filhas.
    path: ':vehicleId/edit',
    loadComponent: () => import('./vehicles-page').then((m) => m.VehiclesPage),
  },
];
