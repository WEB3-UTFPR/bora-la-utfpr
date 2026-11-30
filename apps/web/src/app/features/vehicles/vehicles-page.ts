import { computed, Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import {
  CreateVehicleInput,
  Vehicle,
  VehicleServiceError,
} from '../../core/vehicles/vehicle.model';
import {
  MAX_VEHICLES_PER_USER,
  SERVER_UNAVAILABLE_MESSAGE,
  VehicleService,
} from '../../core/vehicles/vehicle.service';
import { LicensePlatePipe } from '../../shared/pipes/license-plate.pipe';
import { VehicleForm } from './vehicle-form/vehicle-form';

@Component({
  selector: 'app-vehicles-page',
  imports: [RouterLink, Button, Message, LicensePlatePipe, VehicleForm],
  templateUrl: './vehicles-page.html',
})
export class VehiclesPage {
  private readonly router = inject(Router);
  protected readonly vehicleService = inject(VehicleService);

  readonly showForm = input<boolean>(false);

  protected readonly maxVehicles = MAX_VEHICLES_PER_USER;
  protected readonly vehicles = this.vehicleService.vehicles;
  protected readonly vehicleCount = this.vehicleService.vehicleCount;
  protected readonly hasVehicles = this.vehicleService.hasVehicles;
  protected readonly canOfferTrips = this.vehicleService.canOfferTrips;
  protected readonly hasReachedLimit = this.vehicleService.hasReachedLimit;
  protected readonly isLoading = this.vehicleService.isLoading;
  protected readonly error = this.vehicleService.error;

  private readonly manualFormVisible = signal<boolean>(false);
  protected readonly isSubmitting = signal<boolean>(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly pendingVehicleInput = signal<CreateVehicleInput | null>(null);

  protected readonly isFormVisible = computed<boolean>(
    () => this.showForm() || this.manualFormVisible() || this.router.url.endsWith('/new'),
  );

  openForm(): void {
    this.formError.set(null);
    this.manualFormVisible.set(true);
  }

  onCancelForm(): void {
    this.formError.set(null);
    this.pendingVehicleInput.set(null);
    this.manualFormVisible.set(false);
  }

  onSaveVehicle(vehicleInput: CreateVehicleInput): void {
    if (this.isSubmitting()) {
      return;
    }

    this.formError.set(null);
    this.pendingVehicleInput.set(vehicleInput);
    this.isSubmitting.set(true);

    this.vehicleService.createVehicle(vehicleInput).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.pendingVehicleInput.set(null);
        this.manualFormVisible.set(false);
        if (this.router.url.endsWith('/new')) {
          void this.router.navigateByUrl('/vehicles').catch(() => false);
        }
      },
      error: (err: unknown) => {
        this.isSubmitting.set(false);
        const serviceError = err as Partial<VehicleServiceError> | undefined;
        this.formError.set(serviceError?.message ?? SERVER_UNAVAILABLE_MESSAGE);
      },
    });
  }

  protected readonly removingVehicleId = signal<string | null>(null);
  protected readonly removeError = signal<string | null>(null);

  onRemoveVehicle(vehicle: Vehicle): void {
    if (this.removingVehicleId() !== null) {
      return;
    }

    this.removeError.set(null);
    this.removingVehicleId.set(vehicle.id);

    this.vehicleService.removeVehicle(vehicle.id).subscribe({
      next: () => this.removingVehicleId.set(null),
      error: (err: unknown) => {
        this.removingVehicleId.set(null);
        const serviceError = err as Partial<VehicleServiceError> | undefined;
        this.removeError.set(serviceError?.message ?? SERVER_UNAVAILABLE_MESSAGE);
      },
    });
  }
}
