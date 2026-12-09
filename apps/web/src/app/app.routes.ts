import { Routes } from '@angular/router';
import { AppShell } from './shared/layout/app-shell/app-shell';
import { driverGuard, signedInGuard } from './core/auth/auth.guards';

export const routes: Routes = [
  {
    path: '',
    component: AppShell,
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'trips',
      },
      {
        path: 'auth',
        loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
      },
      {
        path: 'trips',
        loadChildren: () => import('./features/trips/trips.routes').then((m) => m.tripsRoutes),
      },
      {
        path: 'vehicles',
        // Tela de motorista: exige login e conta confirmada e sem bloqueio (US02 CA8, CA6).
        canActivate: [signedInGuard, driverGuard],
        loadChildren: () =>
          import('./features/vehicles/vehicles.routes').then((m) => m.vehiclesRoutes),
      },
      {
        path: 'my-trips',
        // "Minhas viagens" (US08): só para quem entrou.
        canActivate: [signedInGuard],
        loadComponent: () => import('./features/my-trips/my-trips-page').then((m) => m.MyTripsPage),
      },
      {
        path: 'not-found',
        loadComponent: () =>
          import('./features/not-found/not-found-page').then((m) => m.NotFoundPage),
      },
      {
        // Endereço inexistente (CA7): precisa ser a última rota.
        path: '**',
        loadComponent: () =>
          import('./features/not-found/not-found-page').then((m) => m.NotFoundPage),
      },
    ],
  },
];
