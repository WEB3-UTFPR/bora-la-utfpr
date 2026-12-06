import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { TripDirection } from '../../../core/trips/trip.model';
import { VehicleService } from '../../../core/vehicles/vehicle.service';
import { LicensePlatePipe } from '../../../shared/pipes/license-plate.pipe';
import { DIRECTION_OPTIONS } from '../trip-search-form/trip-search-form';

/** Campus fixo da viagem (RN06): destino na ida, origem na volta. Mesmo nome do place `place-utfpr`. */
export const CAMPUS_NAME = 'UTFPR Campus Guarapuava';

export const NO_VEHICLE_MESSAGE = 'Cadastre um veículo antes de oferecer uma carona.';

/** Ponta da viagem que a pessoa define: o endereço de encontro. */
const MEETING_POINT_LABEL = 'Endereço de encontro';

export interface TripFormGroup {
  direction: FormControl<TripDirection>;
  vehicleId: FormControl<string>;
}

@Component({
  selector: 'app-trip-form-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Button,
    Message,
    Select,
    SelectButton,
    LicensePlatePipe,
  ],
  templateUrl: './trip-form-page.html',
})
export class TripFormPage {
  /** O mesmo service de "Meus veículos": só os veículos da pessoa ativa (ID15). */
  private readonly vehicleService = inject(VehicleService);

  protected readonly vehicles = this.vehicleService.vehicles;
  protected readonly hasVehicles = this.vehicleService.hasVehicles;
  protected readonly isLoading = this.vehicleService.isLoading;
  protected readonly error = this.vehicleService.error;

  protected readonly directionOptions = DIRECTION_OPTIONS;
  protected readonly noVehicleMessage = NO_VEHICLE_MESSAGE;

  readonly tripForm = new FormGroup<TripFormGroup>({
    direction: new FormControl<TripDirection>('to-campus', { nonNullable: true }),
    vehicleId: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  private readonly direction = toSignal(this.tripForm.controls.direction.valueChanges, {
    initialValue: this.tripForm.controls.direction.value,
  });

  /** O campus não é campo do formulário: sai do sentido escolhido e não pode ser trocado (CA2). */
  protected readonly origin = computed<string>(() =>
    this.direction() === 'to-campus' ? MEETING_POINT_LABEL : CAMPUS_NAME,
  );
  protected readonly destination = computed<string>(() =>
    this.direction() === 'to-campus' ? CAMPUS_NAME : MEETING_POINT_LABEL,
  );
}
