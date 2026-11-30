import { computed, Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import { CreateVehicleInput } from '../../core/vehicles/vehicle.model';
import { MAX_VEHICLES_PER_USER, VehicleService } from '../../core/vehicles/vehicle.service';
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
    // O fluxo de persistência POST /vehicles com limite e tratamento de erro será conectado na Tarefa 3.
    this.pendingVehicleInput.set(vehicleInput);
  }
}
