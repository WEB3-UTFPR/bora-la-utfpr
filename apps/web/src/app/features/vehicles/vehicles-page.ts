import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import { MAX_VEHICLES_PER_USER, VehicleService } from '../../core/vehicles/vehicle.service';
import { LicensePlatePipe } from '../../shared/pipes/license-plate.pipe';

@Component({
  selector: 'app-vehicles-page',
  imports: [RouterLink, Button, Message, LicensePlatePipe],
  templateUrl: './vehicles-page.html',
})
export class VehiclesPage {
  protected readonly vehicleService = inject(VehicleService);
  protected readonly maxVehicles = MAX_VEHICLES_PER_USER;
  protected readonly vehicles = this.vehicleService.vehicles;
  protected readonly vehicleCount = this.vehicleService.vehicleCount;
  protected readonly hasVehicles = this.vehicleService.hasVehicles;
  protected readonly canOfferTrips = this.vehicleService.canOfferTrips;
  protected readonly hasReachedLimit = this.vehicleService.hasReachedLimit;
  protected readonly isLoading = this.vehicleService.isLoading;
  protected readonly error = this.vehicleService.error;
}

