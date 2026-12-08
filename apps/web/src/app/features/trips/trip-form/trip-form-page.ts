import { Component, computed, DestroyRef, ErrorHandler, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  FormRecord,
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
import { ToggleSwitch } from 'primeng/toggleswitch';
import {
  AddressService,
  isAddressServiceError,
  normalizeCep,
} from '../../../core/address/address.service';
import {
  Place,
  PublishedSchedule,
  TripDirection,
  TripServiceError,
} from '../../../core/trips/trip.model';
import {
  CAMPUS_NAME,
  isPublishFailedError,
  isSchedulePublishFailedError,
  toLocalDateKey,
  TripService,
} from '../../../core/trips/trip.service';
import { isRouteServiceError, RouteService } from '../../../core/trips/route.service';
import { TripSearchStore } from '../../../core/trips/trip-search.store';
import { lastOccurrenceDate, Weekday } from '../../../core/trips/recurrence';
import { VehicleService } from '../../../core/vehicles/vehicle.service';
import { LicensePlatePipe } from '../../../shared/pipes/license-plate.pipe';
import { DIRECTION_OPTIONS } from '../trip-search-form/trip-search-form';
import { ScheduleSummary } from '../trips-page';

export const NO_VEHICLE_MESSAGE = 'Cadastre um veículo antes de oferecer uma carona.';

/** Ponta da viagem que a pessoa define: o endereço de encontro. */
const MEETING_POINT_LABEL = 'Endereço de encontro';

export const PAST_DEPARTURE_MESSAGE = 'A saída precisa ser depois de agora.';

export const NO_WEEKDAY_MESSAGE = 'Escolha pelo menos um dia da semana.';

export const START_DATE_IN_PAST_MESSAGE = 'A programação precisa começar hoje ou depois.';

/** Horário vazio de um dia marcado, no modo "Horário diferente por dia" (spec, Mensagens exibidas). */
export function dayTimeRequiredMessage(dayName: string): string {
  return `Informe o horário de ${dayName}.`;
}

export const CEP_FORMAT_MESSAGE = 'Informe um CEP com 8 números.';

export const UNEXPECTED_ROUTE_ERROR_MESSAGE =
  'Algo deu errado ao calcular a rota. Escolha o ponto de novo e toque em "Calcular rota".';

export const UNEXPECTED_PUBLISH_ERROR_MESSAGE =
  'Algo deu errado ao publicar a viagem. Confira os dados e toque em "Publicar" de novo.';

export const UNEXPECTED_SCHEDULE_PUBLISH_ERROR_MESSAGE =
  'Algo deu errado ao publicar a programação. Confira os dados e toque em "Publicar" de novo.';

export const UNEXPECTED_PLACES_ERROR_MESSAGE =
  'Algo deu errado ao carregar os pontos de encontro. Toque em "Carregar pontos de novo" ou recarregue a página.';

export const RELOAD_PLACES_LABEL = 'Carregar pontos de novo';

export const UNEXPECTED_CEP_ERROR_MESSAGE =
  'Algo deu errado ao consultar o CEP. Preencha o endereço manualmente.';

/**
 * `sending`: o envio está em andamento; `published`: a viagem (ou a programação) já existe e não
 * pode ser publicada de novo.
 */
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

/** "Viagem Avulsa" (US05) ou "Recorrente (Semestre)" (US06). */
export type TripFrequency = 'once' | 'weekly';

/** Rótulos do protótipo; `name` completa os textos de cada dia ("Horário de segunda"). */
export const WEEKDAYS: { value: Weekday; label: string; name: string }[] = [
  { value: 1, label: 'Seg', name: 'segunda' },
  { value: 2, label: 'Ter', name: 'terça' },
  { value: 3, label: 'Qua', name: 'quarta' },
  { value: 4, label: 'Qui', name: 'quinta' },
  { value: 5, label: 'Sex', name: 'sexta' },
  { value: 6, label: 'Sáb', name: 'sábado' },
];

/** Rótulos do protótipo do Stitch para a escolha no topo da tela. */
export const FREQUENCY_OPTIONS: { label: string; value: TripFrequency }[] = [
  { label: 'Viagem Avulsa', value: 'once' },
  { label: 'Recorrente (Semestre)', value: 'weekly' },
];

/**
 * Horário de cada dia marcado, como `buildOccurrences` recebe: com o horário único, todos os dias
 * marcados recebem esse horário (CA3); com "Horário diferente por dia", cada um o seu (CA2).
 */
export function departureTimesByDay(schedule: {
  weekdays: readonly Weekday[];
  timePerDay: boolean;
  time: string;
  timesByDay: Partial<Record<string, string>>;
}): Partial<Record<Weekday, string>> {
  return Object.fromEntries(
    schedule.weekdays.map((weekday) => [
      weekday,
      schedule.timePerDay ? (schedule.timesByDay[String(weekday)] ?? '') : schedule.time,
    ]),
  );
}

/** Habilita ou desabilita só quando muda, para não emitir eventos à toa. */
function setEnabled(control: AbstractControl, enabled: boolean): void {
  if (enabled && control.disabled) {
    control.enable();
  } else if (!enabled && control.enabled) {
    control.disable();
  }
}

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

/**
 * Escolha avulsa/recorrente e o que só a programação tem (US06). Fica fora do `tripForm` para
 * que a viagem avulsa continue exatamente como na US05 (CA10); o `time` do `tripForm` é o
 * horário único da programação.
 */
export interface ScheduleFormGroup {
  frequency: FormControl<TripFrequency>;
  /** Dias marcados. */
  weekdays: FormControl<Weekday[]>;
  /** "Horário diferente por dia": desligada, o `time` vale para todos os dias marcados (CA3). */
  timePerDay: FormControl<boolean>;
  /** "Horário diferente por dia": um horário por dia, pela chave do dia ('1' a '6'). */
  timesByDay: FormRecord<FormControl<string>>;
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

/** Pelo menos um dia marcado (CA6 da US06). */
function atLeastOneWeekday(control: AbstractControl<Weekday[]>): ValidationErrors | null {
  return (control.value ?? []).length === 0 ? { required: true } : null;
}

/**
 * Data e horário conforme a frequência. Na viagem avulsa, a saída precisa ser depois de agora
 * (CA5 da US05). Na programação, "Começa em" pode ser hoje, mas não antes (`startDateInPast`); se
 * o horário de hoje já passou, ela começa na semana seguinte, sem erro. Dia ou horário faltando
 * têm a própria mensagem: aqui não contam.
 */
function departureRules(scheduleForm: FormGroup<ScheduleFormGroup>): ValidatorFn {
  return (group: AbstractControl) => {
    const date: string = group.get('date')?.value ?? '';
    const time: string = group.get('time')?.value ?? '';
    if (!date) {
      return null;
    }
    if (scheduleForm.controls.frequency.value === 'once') {
      if (!time) {
        return null;
      }
      const departure = new Date(`${date}T${time}`).getTime();
      return departure > Date.now() ? null : { departureInPast: true };
    }
    return date < toLocalDateKey(new Date()) ? { startDateInPast: true } : null;
  };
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
    ToggleSwitch,
    DatePipe,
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
  private readonly tripSearchStore = inject(TripSearchStore);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly vehicles = this.vehicleService.vehicles;
  protected readonly canOfferTrips = this.vehicleService.canOfferTrips;
  protected readonly isLoading = this.vehicleService.isLoading;
  protected readonly error = this.vehicleService.error;

  protected readonly directionOptions = DIRECTION_OPTIONS;
  protected readonly noVehicleMessage = NO_VEHICLE_MESSAGE;
  protected readonly frequencyOptions = FREQUENCY_OPTIONS;
  protected readonly weekdayOptions = WEEKDAYS;

  /**
   * Escondidos, os controles da programação ficam desabilitados e não entram na validação. Vem
   * antes do `tripForm`, cuja validação de data e horário depende da frequência.
   */
  readonly scheduleForm = new FormGroup<ScheduleFormGroup>({
    frequency: new FormControl<TripFrequency>('once', { nonNullable: true }),
    weekdays: new FormControl<Weekday[]>(
      { value: [], disabled: true },
      { nonNullable: true, validators: [atLeastOneWeekday] },
    ),
    timePerDay: new FormControl<boolean>({ value: false, disabled: true }, { nonNullable: true }),
    timesByDay: new FormRecord<FormControl<string>>(
      Object.fromEntries(
        WEEKDAYS.map(({ value }) => [
          String(value),
          new FormControl<string>(
            { value: '', disabled: true },
            { nonNullable: true, validators: [Validators.required] },
          ),
        ]),
      ),
    ),
  });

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
    { validators: [departureRules(this.scheduleForm)] },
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

  /** Mesmo papel do `formEvents`, para a escolha avulsa/recorrente e os dias. */
  private readonly scheduleEvents = toSignal(this.scheduleForm.events.pipe(startWith(null)), {
    initialValue: null,
  });

  protected readonly isRecurring = computed<boolean>(() => {
    this.scheduleEvents();
    return this.scheduleForm.controls.frequency.value === 'weekly';
  });

  protected readonly timePerDay = computed<boolean>(() => {
    this.scheduleEvents();
    return this.scheduleForm.controls.timePerDay.value;
  });

  /**
   * Dias marcados, na ordem da semana, cada um com o seu campo de horário (CA2) e a mensagem do
   * horário vazio, só depois que a pessoa passou pelo campo (CA6).
   */
  protected readonly markedWeekdays = computed(() => {
    this.scheduleEvents();
    const marked = this.scheduleForm.controls.weekdays.value;
    const { timesByDay } = this.scheduleForm.controls;
    return WEEKDAYS.filter((day) => marked.includes(day.value)).map((day) => {
      const time = timesByDay.controls[String(day.value)];
      const visited = time.touched || time.dirty;
      return {
        ...day,
        time,
        error: visited && time.hasError('required') ? dayTimeRequiredMessage(day.name) : null,
      };
    });
  });

  /** Nenhum dia marcado, depois que a pessoa mexeu nos dias (CA6). */
  protected readonly weekdaysError = computed<string | null>(() => {
    this.scheduleEvents();
    const { weekdays } = this.scheduleForm.controls;
    const visited = weekdays.touched || weekdays.dirty;
    return visited && weekdays.hasError('required') ? NO_WEEKDAY_MESSAGE : null;
  });

  /**
   * Data da última ocorrência de verdade (`buildOccurrences`, RN11), mostrada como "Válido até
   * <DD/MM/AAAA>". Sem data, dia marcado ou horário não há ocorrência e não há aviso.
   */
  protected readonly validUntil = computed<Date | null>(() => {
    this.formEvents();
    this.scheduleEvents();
    const { weekdays, timePerDay, timesByDay } = this.scheduleForm.getRawValue();
    const { date, time } = this.tripForm.getRawValue();
    const last = lastOccurrenceDate(
      {
        // O id da programação não muda as datas; os ids das ocorrências não são usados aqui.
        scheduleId: '',
        startDate: date,
        timesByDay: departureTimesByDay({ weekdays, timePerDay, time, timesByDay }),
      },
      new Date(),
    );
    return last ? new Date(`${last}T00:00`) : null;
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

  /**
   * Id que o servidor deu à programação e que continua salva depois de uma falha: a nova tentativa
   * o reaproveita e não duplica as viagens (CA8). Vale enquanto a pessoa não sai da tela.
   */
  private scheduleId: string | null = null;

  /**
   * Os dois formulários contam: na viagem avulsa, os controles da programação estão
   * desabilitados e o `scheduleForm` é sempre válido; na programação, dias e horários contam (CA6).
   */
  protected readonly isPublishDisabled = computed<boolean>(() => {
    this.formEvents();
    this.scheduleEvents();
    return (
      this.tripForm.invalid ||
      this.scheduleForm.invalid ||
      this.route() === null ||
      this.publishStatus() !== 'idle'
    );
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

  /** Saída avulsa no passado (CA5 da US05). */
  protected readonly departureError = computed<string | null>(() => {
    this.formEvents();
    const { date, time } = this.tripForm.controls;
    const visited = date.touched || date.dirty || time.touched || time.dirty;
    return visited && this.tripForm.hasError('departureInPast') ? PAST_DEPARTURE_MESSAGE : null;
  });

  /** "Começa em" antes de hoje (CA6). */
  protected readonly startDateError = computed<string | null>(() => {
    this.formEvents();
    const { date } = this.tripForm.controls;
    const visited = date.touched || date.dirty;
    return visited && this.tripForm.hasError('startDateInPast') ? START_DATE_IN_PAST_MESSAGE : null;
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
    // Campo escondido fica desabilitado: não bloqueia nem mostra mensagem (CA6, CA10). O horário
    // único escondido não entra na validação por si; a de data e horário (`departureRules`) é que
    // decide, pela frequência, quais horários contam.
    merge(
      this.scheduleForm.controls.frequency.valueChanges,
      this.scheduleForm.controls.weekdays.valueChanges,
      this.scheduleForm.controls.timePerDay.valueChanges,
    )
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.syncScheduleControls());

    // A validação de data e horário do `tripForm` lê a programação: qualquer mudança nela a refaz.
    this.scheduleForm.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.tripForm.updateValueAndValidity());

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

  private syncScheduleControls(): void {
    const { frequency, weekdays, timePerDay, timesByDay } = this.scheduleForm.controls;
    const recurring = frequency.value === 'weekly';
    const perDay = recurring && timePerDay.value;
    setEnabled(weekdays, recurring);
    setEnabled(timePerDay, recurring);
    setEnabled(this.tripForm.controls.time, !perDay);
    for (const day of WEEKDAYS) {
      const control = timesByDay.controls[String(day.value)];
      setEnabled(control, perDay && weekdays.value.includes(day.value));
    }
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

  /**
   * "Publicar": na viagem avulsa, salva a viagem e abre o detalhe dela (CA4 da US05); na
   * programação, publica todas as ocorrências (US06). Na falha, dá para tentar de novo (CA7).
   */
  protected publish(): void {
    // O formulário pode ter ficado aberto até depois do horário escolhido: confere de novo (CA5).
    this.tripForm.updateValueAndValidity();
    // A mesma condição do botão: um envio pelo teclado não passa por cima dela.
    const route = this.route();
    if (this.isPublishDisabled() || route === null) {
      this.tripForm.markAllAsTouched();
      this.scheduleForm.markAllAsTouched();
      return;
    }
    const { vehicleId, direction, street, number, neighborhood, city, date, time, offeredSeats } =
      this.tripForm.getRawValue();
    const trip = {
      vehicleId,
      direction,
      meetingAddress: { street, number, neighborhood, city },
      route,
      offeredSeats: offeredSeats ?? 0,
    };
    this.publishError.set(null);
    this.publishStatus.set('sending');
    if (this.scheduleForm.controls.frequency.value === 'weekly') {
      const { weekdays, timePerDay, timesByDay } = this.scheduleForm.getRawValue();
      this.tripService
        .publishSchedule(
          {
            ...trip,
            startDate: date,
            timesByDay: departureTimesByDay({ weekdays, timePerDay, time, timesByDay }),
          },
          this.scheduleId,
        )
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (schedule) => this.onSchedulePublished(schedule),
          error: (error: unknown) => {
            this.publishStatus.set('idle');
            this.publishError.set(this.toSchedulePublishMessage(error));
          },
        });
      return;
    }
    this.tripService
      .publishTrip({ ...trip, date, time })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (published) => {
          // O formulário não é limpo: nenhuma mudança de valor descarta a rota durante a navegação.
          this.publishStatus.set('published');
          // O detalhe mostra "Viagem publicada!" só para quem chega por aqui.
          void this.router.navigateByUrl(`/trips/${encodeURIComponent(published.id)}`, {
            state: { published: true },
          });
        },
        error: (error: unknown) => {
          this.publishStatus.set('idle');
          this.publishError.set(this.toPublishMessage(error));
        },
      });
  }

  /**
   * Programação publicada: "Publicar" fica bloqueado e a busca da US07 abre já preenchida com o
   * ponto, o sentido e a data da primeira ocorrência (CA4). O resumo vai no `state` da navegação:
   * a busca mostra "Programação publicada: ..." só para quem chega por aqui.
   */
  private onSchedulePublished(schedule: PublishedSchedule): void {
    this.scheduleId = schedule.scheduleId;
    this.publishStatus.set('published');
    const { placeId, direction } = this.tripForm.getRawValue();
    // O nome vai junto, como na busca, para o detalhe dizer para qual busca o link volta.
    const placeName = this.places().find((place) => place.id === placeId)?.name;
    this.tripSearchStore.lastSearch.set({
      placeId,
      direction,
      date: schedule.firstDate,
      ...(placeName ? { placeName } : {}),
    });
    const scheduleSummary: ScheduleSummary = {
      count: schedule.tripCount,
      until: schedule.endDate,
    };
    void this.router.navigateByUrl('/trips', { state: { scheduleSummary } });
  }

  /**
   * Falha normalizada: guarda a programação que continua salva (ou esquece, se o desfazer a
   * apagou) e mostra a mensagem da spec. Defeito interno vai para o `ErrorHandler`, e o id
   * guardado continua valendo.
   */
  private toSchedulePublishMessage(error: unknown): string {
    if (isSchedulePublishFailedError(error)) {
      this.scheduleId = error.scheduleId;
      return error.message;
    }
    this.errorHandler.handleError(error);
    return UNEXPECTED_SCHEDULE_PUBLISH_ERROR_MESSAGE;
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
