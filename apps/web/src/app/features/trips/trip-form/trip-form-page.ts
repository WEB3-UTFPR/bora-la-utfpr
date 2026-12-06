import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, filter, map, of, startWith, switchMap, take } from 'rxjs';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { Place, TripDirection, TripServiceError } from '../../../core/trips/trip.model';
import { TripService } from '../../../core/trips/trip.service';
import { VehicleService } from '../../../core/vehicles/vehicle.service';
import { LicensePlatePipe } from '../../../shared/pipes/license-plate.pipe';
import { DIRECTION_OPTIONS } from '../trip-search-form/trip-search-form';

/** Campus fixo da viagem (RN06): destino na ida, origem na volta. Mesmo nome do place `place-utfpr`. */
export const CAMPUS_NAME = 'UTFPR Campus Guarapuava';

export const NO_VEHICLE_MESSAGE = 'Cadastre um veículo antes de oferecer uma carona.';

/** Ponta da viagem que a pessoa define: o endereço de encontro. */
const MEETING_POINT_LABEL = 'Endereço de encontro';

export const PAST_DEPARTURE_MESSAGE = 'A saída precisa ser depois de agora.';

/** Mensagem de campo obrigatório vazio: "Informe <o campo>." (spec, Mensagens exibidas). */
export const REQUIRED_MESSAGES = {
  street: 'Informe a rua.',
  number: 'Informe o número.',
  neighborhood: 'Informe o bairro.',
  city: 'Informe a cidade.',
  placeId: 'Informe o ponto no mapa.',
  date: 'Informe a data da viagem.',
  time: 'Informe o horário de saída.',
  vehicleId: 'Informe o veículo.',
  offeredSeats: 'Informe as vagas.',
} as const;

export type TripFormField = keyof typeof REQUIRED_MESSAGES;

export function seatsOutOfRangeMessage(capacity: number): string {
  return `As vagas devem ser um número inteiro entre 1 e ${capacity} para este veículo.`;
}

export interface TripFormGroup {
  direction: FormControl<TripDirection>;
  street: FormControl<string>;
  number: FormControl<string>;
  neighborhood: FormControl<string>;
  city: FormControl<string>;
  placeId: FormControl<string>;
  date: FormControl<string>;
  time: FormControl<string>;
  vehicleId: FormControl<string>;
  offeredSeats: FormControl<number | null>;
}

/** Texto só com espaços conta como vazio. */
function requiredText(control: AbstractControl<string>): ValidationErrors | null {
  return (control.value ?? '').trim().length === 0 ? { required: true } : null;
}

/** Vagas de 1 até a capacidade do veículo escolhido (RN07, CA3). Sem veículo, só o obrigatório vale. */
function seatsWithinCapacity(capacityOf: (vehicleId: string) => number | null): ValidatorFn {
  return (control: AbstractControl<number | null>) => {
    const seats = control.value;
    if (seats === null) {
      return { required: true };
    }
    const capacity = capacityOf(control.parent?.get('vehicleId')?.value ?? '');
    if (capacity === null) {
      return null;
    }
    return Number.isInteger(seats) && seats >= 1 && seats <= capacity
      ? null
      : { seatsOutOfRange: { capacity } };
  };
}

/** Data + horário locais precisam ser depois de agora (CA5). */
function departureInFuture(group: AbstractControl): ValidationErrors | null {
  const date: string = group.get('date')?.value ?? '';
  const time: string = group.get('time')?.value ?? '';
  if (!date || !time) {
    return null;
  }
  const departure = new Date(`${date}T${time}`).getTime();
  return departure > Date.now() ? null : { departureInPast: true };
}

@Component({
  selector: 'app-trip-form-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Button,
    InputText,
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
  private readonly tripService = inject(TripService);

  protected readonly vehicles = this.vehicleService.vehicles;
  protected readonly hasVehicles = this.vehicleService.hasVehicles;
  protected readonly isLoading = this.vehicleService.isLoading;
  protected readonly error = this.vehicleService.error;

  protected readonly directionOptions = DIRECTION_OPTIONS;
  protected readonly noVehicleMessage = NO_VEHICLE_MESSAGE;

  readonly tripForm = new FormGroup<TripFormGroup>(
    {
      direction: new FormControl<TripDirection>('to-campus', { nonNullable: true }),
      street: new FormControl<string>('', { nonNullable: true, validators: [requiredText] }),
      number: new FormControl<string>('', { nonNullable: true, validators: [requiredText] }),
      neighborhood: new FormControl<string>('', { nonNullable: true, validators: [requiredText] }),
      city: new FormControl<string>('', { nonNullable: true, validators: [requiredText] }),
      placeId: new FormControl<string>('', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      date: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] }),
      time: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] }),
      vehicleId: new FormControl<string>('', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      offeredSeats: new FormControl<number | null>(null, {
        validators: [seatsWithinCapacity((vehicleId) => this.capacityOf(vehicleId))],
      }),
    },
    { validators: [departureInFuture] },
  );

  /**
   * Pontos de referência (lista `places` da US07), sem o campus: ele é a outra ponta (RN06).
   * Só são buscados quando o formulário aparece, isto é, quando a pessoa tem veículo.
   */
  private readonly placesError = signal<TripServiceError | null>(null);
  protected readonly places = toSignal(
    toObservable(this.hasVehicles).pipe(
      filter(Boolean),
      take(1),
      switchMap(() => this.tripService.getPlaces()),
      map((places) => places.filter((place) => place.name !== CAMPUS_NAME)),
      catchError((error: TripServiceError) => {
        this.placesError.set(error);
        return of([] as Place[]);
      }),
    ),
    { initialValue: [] as Place[] },
  );
  protected readonly placesErrorMessage = computed<string | null>(
    () => this.placesError()?.message ?? null,
  );

  /** Qualquer mudança de valor, status ou "tocado" do formulário notifica a tela (zoneless). */
  private readonly formEvents = toSignal(this.tripForm.events.pipe(startWith(null)), {
    initialValue: null,
  });

  /** Rota calculada para os dados atuais; preenchida pela Tarefa 4 ("Calcular rota"). */
  private readonly route = signal<[number, number][] | null>(null);

  protected readonly isPublishDisabled = computed<boolean>(() => {
    this.formEvents();
    return this.tripForm.invalid || this.route() === null;
  });

  /** Mensagem de cada campo, só depois que a pessoa passou por ele. */
  protected readonly fieldErrors = computed<Record<TripFormField, string | null>>(() => {
    this.formEvents();
    const fields = Object.keys(REQUIRED_MESSAGES) as TripFormField[];
    return Object.fromEntries(fields.map((field) => [field, this.fieldError(field)])) as Record<
      TripFormField,
      string | null
    >;
  });

  protected readonly departureError = computed<string | null>(() => {
    this.formEvents();
    const { date, time } = this.tripForm.controls;
    const visited = date.touched || date.dirty || time.touched || time.dirty;
    return visited && this.tripForm.hasError('departureInPast') ? PAST_DEPARTURE_MESSAGE : null;
  });

  private readonly direction = toSignal(this.tripForm.controls.direction.valueChanges, {
    initialValue: this.tripForm.controls.direction.value,
  });

  constructor() {
    // Trocar o veículo muda o limite das vagas (CA3): o valor atual é revalidado.
    this.tripForm.controls.vehicleId.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.tripForm.controls.offeredSeats.updateValueAndValidity());
  }

  private capacityOf(vehicleId: string): number | null {
    return this.vehicles().find((vehicle) => vehicle.id === vehicleId)?.passengerCapacity ?? null;
  }

  private fieldError(field: TripFormField): string | null {
    const control = this.tripForm.controls[field];
    if (!control.touched && !control.dirty) {
      return null;
    }
    if (control.hasError('required')) {
      return REQUIRED_MESSAGES[field];
    }
    const outOfRange: { capacity: number } | null = control.getError('seatsOutOfRange');
    return outOfRange ? seatsOutOfRangeMessage(outOfRange.capacity) : null;
  }

  /** O campus não é campo do formulário: sai do sentido escolhido e não pode ser trocado (CA2). */
  protected readonly origin = computed<string>(() =>
    this.direction() === 'to-campus' ? MEETING_POINT_LABEL : CAMPUS_NAME,
  );
  protected readonly destination = computed<string>(() =>
    this.direction() === 'to-campus' ? CAMPUS_NAME : MEETING_POINT_LABEL,
  );
}
