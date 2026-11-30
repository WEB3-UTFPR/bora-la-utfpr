import { Component, inject } from '@angular/core';
import {
  AccountPermissions as AccountPermissionState,
  AuthService,
} from '../../../../core/auth/auth';

@Component({
  selector: 'app-account-permissions',
  templateUrl: './account-permissions.html',
  styleUrl: './account-permissions.css',
})
export class AccountPermissions {
  private readonly authService = inject(AuthService);

  readonly currentAccount = this.authService.currentAccount;
  readonly permissions = this.authService.permissions;
  readonly permissionRows = [
    { key: 'searchTrips', label: 'Consultar viagens' },
    { key: 'requestRide', label: 'Solicitar carona' },
    { key: 'offerRide', label: 'Oferecer carona' },
  ] as const satisfies readonly {
    key: keyof AccountPermissionState;
    label: string;
  }[];
}
