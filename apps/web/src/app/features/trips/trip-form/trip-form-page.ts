import { Component, computed, DestroyRef, ErrorHandler, inject, signal } from '@angular/core';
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
import { Router, RouterLink } from '@angular/router';
import {
  catchError,
  distinctUntilChanged,
  EMPTY,
  filter,
  map,
  merge,
  of,
  startWith,
  Subscription,
  switchMap,
  take,
  tap,
} from 'rxjs';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import {
  AddressService,
  isAddressServiceError,
  normalizeCep,
} from '../../../core/address/address.service';
import { Place, TripDirection, TripServiceError } from '../../../core/trips/trip.model';
import { CAMPUS_NAME, isPublishFailedError, TripService } from '../../../core/trips/trip.service';
import { isRouteServiceError, RouteService } from '../../../core/trips/route.service';
import { VehicleService } from '../../../core/vehicles/vehicle.service';
import { LicensePlatePipe } from '../../../shared/pipes/license-plate.pipe';
import { DIRECTION_OPTIONS } from '../trip-search-form/trip-search-form';

export const NO_VEHICLE_MESSAGE = 'Cadastre um veículo antes de oferecer uma carona.';

/** Ponta da viagem que a pessoa define: o endereço de encontro. */
const MEETING_POINT_LABEL = 'Endereço de encontro';

export const PAST_DEPARTURE_MESSAGE = 'A saída precisa ser depois de agora.';

export const CEP_FORMAT_MESSAGE = 'Informe um CEP com 8 números.';

export const UNEXPECTED_ROUTE_ERROR_MESSAGE =
  'Algo deu errado ao calcular a rota. Escolha o ponto de novo e toque em "Calcular rota".';

export const UNEXPECTED_PUBLISH_ERROR_MESSAGE =
  'Algo deu errado ao publicar a viagem. Confira os dados e toque em "Publicar" de novo.';

export const UNEXPECTED_PLACES_ERROR_MESSAGE =
  'Algo deu errado ao carregar os pontos de encontro. Toque em "Carregar pontos de novo" ou recarregue a página.';

export const RELOAD_PLACES_LABEL = 'Carregar pontos de novo';

export const UNEXPECTED_CEP_ERROR_MESSAGE =
  'Algo deu errado ao consultar o CEP. Preencha o endereço manualmente.';

/** `sending`: o `POST` está em andamento; `published`: a viagem já existe e a tela vai para o detalhe. */
type PublishStatus = 'idle' | 'sending' | 'published';

/** Erro normalizado do `TripService` (architecture §2.1): tem `code` e `message`. */
function isTripServiceError(error: unknown): error is TripServiceError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { message?: unknown }).message === 'string'
  );
}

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
  cep: FormControl<string>;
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

/** CEP é opcional (o endereço pode ser digitado à mão); preenchido, precisa ter 8 números. */
function cepFormat(control: AbstractControl<string>): ValidationErrors | null {
  const cep = (control.value ?? '').trim();
  return cep.length === 0 || /^\d{5}-?\d{3}$/.test(cep) ? null : { cepFormat: true };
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
  private readonly addressService = inject(AddressService);
  private readonly routeService = inject(RouteService);
  private readonly errorHandler = inject(ErrorHandler);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly vehicles = this.vehicleService.vehicles;
  protected readonly canOfferTrips = this.vehicleService.canOfferTrips;
  protected readonly isLoading = this.vehicleService.isLoading;
  protected readonly error = this.vehicleService.error;

  protected readonly directionOptions = DIRECTION_OPTIONS;
  protected readonly noVehicleMessage = NO_VEHICLE_MESSAGE;

  readonly tripForm = new FormGroup<TripFormGroup>(
    {
      direction: new FormControl<TripDirection>('to-campus', { nonNullable: true }),
      cep: new FormControl<string>('', { nonNullable: true, validators: [cepFormat] }),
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
   * Na falha, "Carregar pontos de novo" refaz a busca: sem pontos o formulário nunca fica válido.
   */
  private readonly placesReload = signal<number>(0);
  private readonly placesReload$ = toObservable(this.placesReload);
  protected readonly placesError = signal<string | null>(null);
  protected readonly reloadPlacesLabel = RELOAD_PLACES_LABEL;
  protected readonly places = toSignal(
    toObservable(this.canOfferTrips).pipe(
      filter(Boolean),
      take(1),
      switchMap(() => this.placesReload$),
      switchMap(() =>
        this.tripService.getPlaces().pipe(
          map((places) => places.filter((place) => place.name !== CAMPUS_NAME)),
          tap(() => this.placesError.set(null)),
          catchError((error: unknown) => {
            this.placesError.set(this.toPlacesMessage(error));
            return of([] as Place[]);
          }),
        ),
      ),
    ),
    { initialValue: [] as Place[] },
  );

  /** Qualquer mudança de valor, status ou "tocado" do formulário notifica a tela (zoneless). */
  private readonly formEvents = toSignal(this.tripForm.events.pipe(startWith(null)), {
    initialValue: null,
  });

  /** Rota calculada para o sentido e o ponto atuais; mudar um dos dois a descarta (CA1). */
  protected readonly route = signal<[number, number][] | null>(null);
  /** Mensagem da falha ao calcular a rota (CA6); os campos ficam como estão. */
  protected readonly routeError = signal<string | null>(null);
  private routeRequest: Subscription | null = null;

  /** Sem ponto escolhido não há o que calcular. */
  protected readonly isCalculateRouteDisabled = computed<boolean>(() => {
    this.formEvents();
    return !this.tripForm.controls.placeId.value;
  });

  /** Pontas da rota mostrada, na ordem do sentido: na ida, do ponto ao campus (RN06). */
  protected readonly routeSummary = computed<string>(() => {
    const placeId = this.placeId();
    const placeName = this.places().find((place) => place.id === placeId)?.name ?? '';
    return this.direction() === 'to-campus'
      ? `${placeName} → ${CAMPUS_NAME}`
      : `${CAMPUS_NAME} → ${placeName}`;
  });

  /** Enviando ou já publicada, "Publicar" fica bloqueado: sem clique duplo (CA7). */
  private readonly publishStatus = signal<PublishStatus>('idle');
  /** Mensagem da falha ao publicar (CA7); os campos e a rota ficam como estão. */
  protected readonly publishError = signal<string | null>(null);

  protected readonly isPublishDisabled = computed<boolean>(() => {
    this.formEvents();
    return this.tripForm.invalid || this.route() === null || this.publishStatus() !== 'idle';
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

  /** Mensagem da consulta à ViaCEP (CEP não encontrado ou serviço fora do ar). */
  protected readonly cepLookupError = signal<string | null>(null);

  /** Formato do CEP só depois que a pessoa sai do campo, para não acusar erro no meio da digitação. */
  protected readonly cepFormatError = computed<string | null>(() => {
    this.formEvents();
    const cep = this.tripForm.controls.cep;
    return cep.touched && cep.hasError('cepFormat') ? CEP_FORMAT_MESSAGE : null;
  });

  private readonly direction = toSignal(this.tripForm.controls.direction.valueChanges, {
    initialValue: this.tripForm.controls.direction.value,
  });

  private readonly placeId = toSignal(this.tripForm.controls.placeId.valueChanges, {
    initialValue: this.tripForm.controls.placeId.value,
  });

  constructor() {
    // A rota vale só para o sentido e o ponto em que foi calculada (CA1): mudar um deles a
    // descarta, inclusive a que ainda está sendo calculada.
    merge(
      this.tripForm.controls.direction.valueChanges,
      this.tripForm.controls.placeId.valueChanges,
    )
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.resetRoute());

    // Trocar o veículo muda o limite das vagas (CA3): o valor atual é revalidado.
    this.tripForm.controls.vehicleId.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.tripForm.controls.offeredSeats.updateValueAndValidity());

    // Ao completar um CEP válido, busca rua, bairro e cidade na ViaCEP (CA8, ID20).
    this.tripForm.controls.cep.valueChanges
      .pipe(
        map((cep) => (this.tripForm.controls.cep.valid ? normalizeCep(cep) : '')),
        distinctUntilChanged(),
        tap(() => this.cepLookupError.set(null)),
        filter((cep) => cep.length === 8),
        // A falha fica dentro do switchMap: a consulta do próximo CEP continua funcionando.
        switchMap((cep) =>
          this.addressService.lookupCep(cep).pipe(
            catchError((error: unknown) => {
              this.cepLookupError.set(this.toCepMessage(error));
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ street, neighborhood, city }) => {
        // Os campos continuam editáveis: a pessoa corrige ou completa à mão.
        this.tripForm.patchValue({ street, neighborhood, city });
      });
  }

  /** "Carregar pontos de novo": refaz a busca dos pontos de referência. */
  protected reloadPlaces(): void {
    this.placesError.set(null);
    this.placesReload.update((count) => count + 1);
  }

  /** "Calcular rota": rota de exemplo do ponto escolhido no sentido atual (CA1, CA6). */
  protected calculateRoute(): void {
    const { placeId, direction } = this.tripForm.getRawValue();
    this.resetRoute();
    this.routeRequest = this.routeService.calculateRoute(placeId, direction).subscribe({
      next: (route) => this.route.set(route),
      error: (error: unknown) => this.routeError.set(this.toRouteMessage(error)),
    });
  }

  /** "Publicar": salva a viagem e abre o detalhe dela (CA4); na falha, dá para tentar de novo (CA7). */
  protected publish(): void {
    const route = this.route();
    if (this.publishStatus() !== 'idle' || route === null) {
      return;
    }
    // O formulário pode ter ficado aberto até depois do horário escolhido: confere de novo (CA5).
    this.tripForm.updateValueAndValidity();
    if (this.tripForm.invalid) {
      this.tripForm.markAllAsTouched();
      return;
    }
    const { vehicleId, direction, street, number, neighborhood, city, date, time, offeredSeats } =
      this.tripForm.getRawValue();
    this.publishError.set(null);
    this.publishStatus.set('sending');
    this.tripService
      .publishTrip({
        vehicleId,
        direction,
        meetingAddress: { street, number, neighborhood, city },
        route,
        date,
        time,
        offeredSeats: offeredSeats ?? 0,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (trip) => {
          // O formulário não é limpo: nenhuma mudança de valor descarta a rota durante a navegação.
          this.publishStatus.set('published');
          // O detalhe mostra "Viagem publicada!" só para quem chega por aqui.
          void this.router.navigateByUrl(`/trips/${encodeURIComponent(trip.id)}`, {
            state: { published: true },
          });
        },
        error: (error: unknown) => {
          this.publishStatus.set('idle');
          this.publishError.set(this.toPublishMessage(error));
        },
      });
  }

  /** Mesmo critério de `toRouteMessage`: defeito interno vai para o `ErrorHandler`. */
  private toPublishMessage(error: unknown): string {
    if (isPublishFailedError(error)) {
      return error.message;
    }
    this.errorHandler.handleError(error);
    return UNEXPECTED_PUBLISH_ERROR_MESSAGE;
  }

  private resetRoute(): void {
    this.routeRequest?.unsubscribe();
    this.routeRequest = null;
    this.route.set(null);
    this.routeError.set(null);
  }

  /**
   * Erro normalizado do service mostra a própria mensagem. Qualquer outro é defeito interno:
   * vai para o `ErrorHandler` (não some) e a tela mostra uma mensagem genérica sem quebrar.
   */
  private toRouteMessage(error: unknown): string {
    if (isRouteServiceError(error)) {
      return error.message;
    }
    this.errorHandler.handleError(error);
    return UNEXPECTED_ROUTE_ERROR_MESSAGE;
  }

  /** Mesmo critério de `toRouteMessage`, para a consulta do CEP. */
  private toCepMessage(error: unknown): string {
    if (isAddressServiceError(error)) {
      return error.message;
    }
    this.errorHandler.handleError(error);
    return UNEXPECTED_CEP_ERROR_MESSAGE;
  }

  /** Mesmo critério de `toRouteMessage`, para a lista de pontos de referência. */
  private toPlacesMessage(error: unknown): string {
    if (isTripServiceError(error)) {
      return error.message;
    }
    this.errorHandler.handleError(error);
    return UNEXPECTED_PLACES_ERROR_MESSAGE;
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
