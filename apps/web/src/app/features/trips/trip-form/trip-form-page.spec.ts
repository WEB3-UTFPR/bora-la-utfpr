import { ErrorHandler, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import {
  departureTimesByDay,
  RELOAD_PLACES_LABEL,
  TripFormPage,
  UNEXPECTED_CEP_ERROR_MESSAGE,
  UNEXPECTED_PLACES_ERROR_MESSAGE,
  UNEXPECTED_PUBLISH_ERROR_MESSAGE,
  UNEXPECTED_ROUTE_ERROR_MESSAGE,
  UNEXPECTED_SCHEDULE_PUBLISH_ERROR_MESSAGE,
} from './trip-form-page';
import { Vehicle } from '../../../core/vehicles/vehicle.model';
import { of, Subject, throwError } from 'rxjs';
import {
  Place,
  PublishedSchedule,
  SchedulePublishError,
  TripSearchResult,
} from '../../../core/trips/trip.model';
import {
  PLACES_FAILED_MESSAGE,
  SCHEDULE_PUBLISH_FAILED_MESSAGE,
  toLocalDateKey,
  TripService,
} from '../../../core/trips/trip.service';
import { RouteService } from '../../../core/trips/route.service';
import { AddressService } from '../../../core/address/address.service';
import { LAST_TRIP_SEARCH_KEY, TripSearchStore } from '../../../core/trips/trip-search.store';
import { AuthService } from '../../../core/auth/auth';
import { User } from '../../../core/auth/auth.model';
import { SUPABASE_CLIENT } from '../../../core/auth/supabase-client';
import { createFakeSupabase, FakeDatabase } from '../../../core/auth/testing/supabase-client.stub';

/** Sessão de quem entrou: as telas de motorista só abrem com login (US02). */
const SIGNED_IN_SESSION = {
  provide: AuthService,
  useValue: {
    isSignedIn: signal(true),
    currentUser: signal<User | null>({
      id: 'user-demo-1',
      firstName: 'Ana',
      lastName: 'Souza',
      authUserId: 'auth-demo-driver',
      recoveryStreak: 0,
      infractionCount: 0,
      blockCount: 0,
    }),
  },
};

const PLACES_URL = 'http://localhost:3000/places';
const PAST_DEPARTURE_MESSAGE = 'A saída precisa ser depois de agora.';

const PLACES: Place[] = [
  { id: 'place-utfpr', name: 'UTFPR Campus Guarapuava', lat: -25.3854, lng: -51.4935 },
  { id: 'place-centro', name: 'Praça Cleve', lat: -25.3935, lng: -51.4562 },
  { id: 'place-rodoviaria', name: 'Rodoviária', lat: -25.3984, lng: -51.4622 },
];
const NO_VEHICLE_MESSAGE = 'Cadastre um veículo antes de oferecer uma carona.';
const CAMPUS_NAME = 'UTFPR Campus Guarapuava';

const VEHICLES: Vehicle[] = [
  {
    id: 'vehicle-1',
    userId: 'user-demo-1',
    licensePlate: 'ABC1234',
    color: 'Prata',
    passengerCapacity: 4,
  },
  {
    id: 'vehicle-2',
    userId: 'user-demo-1',
    licensePlate: 'UTF2A26',
    color: 'Preto',
    passengerCapacity: 2,
  },
  {
    id: 'vehicle-other',
    userId: 'user-other-2',
    licensePlate: 'ZZZ9999',
    color: 'Vermelho',
    passengerCapacity: 3,
  },
];

/**
 * Responde a listagem de veículos no Supabase de mentira como o banco faria: só as linhas
 * da dona da sessão (`owner_id`), em snake_case.
 */
function answerVehicles(database: FakeDatabase, vehicles: Vehicle[]): void {
  const query = database.expectOne('vehicles', 'select');
  expect(query.filters).toEqual([{ column: 'owner_id', value: 'auth-demo-driver' }]);
  query.respond(
    vehicles
      .filter((vehicle) => vehicle.userId === 'user-demo-1')
      .map((vehicle) => ({
        id: vehicle.id,
        user_id: vehicle.userId,
        license_plate: vehicle.licensePlate,
        color: vehicle.color,
        passenger_capacity: vehicle.passengerCapacity,
      })),
  );
}

describe('TripFormPage', () => {
  let httpMock: HttpTestingController;
  let database: FakeDatabase;

  beforeEach(async () => {
    const supabase = createFakeSupabase();
    database = supabase.database;
    await TestBed.configureTestingModule({
      imports: [TripFormPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SUPABASE_CLIENT, useValue: supabase.client },
        SIGNED_IN_SESSION,
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    database.verify();
    vi.unstubAllGlobals();
    // A programação publicada lembra a busca no navegador: não vaza para outros testes.
    localStorage.removeItem(LAST_TRIP_SEARCH_KEY);
  });

  /** `answerPlaces: null` quando a busca dos pontos não chega ao HTTP (service substituído). */
  async function setup(
    vehicles: Vehicle[],
    answerPlaces: ((request: TestRequest) => void) | null = (request) => request.flush(PLACES),
  ): Promise<ComponentFixture<TripFormPage>> {
    const fixture = TestBed.createComponent(TripFormPage);
    fixture.detectChanges();
    answerVehicles(database, vehicles);
    // A resposta do Supabase é uma promessa: deixa ela chegar ao serviço.
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    await fixture.whenStable();
    if (vehicles.length > 0 && answerPlaces) {
      answerPlaces(httpMock.expectOne(PLACES_URL));
    }
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  }

  function endpoint(compiled: HTMLElement, label: 'Origem' | 'Destino'): string | undefined {
    const items = Array.from(compiled.querySelectorAll('.trip-form-endpoint'));
    const item = items.find(
      (element) => element.querySelector('dt')?.textContent?.trim() === label,
    );
    return item?.querySelector('dd')?.textContent?.trim();
  }

  it('should orient to register a vehicle with a link to /vehicles/new and hide the form when the person has none (CA9)', async () => {
    const fixture = await setup([]);
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('h1')?.textContent).toContain('Oferecer carona');
    expect(compiled.textContent).toContain(NO_VEHICLE_MESSAGE);
    const link = compiled.querySelector<HTMLAnchorElement>('a[href="/vehicles/new"]');
    expect(link).toBeTruthy();
    expect(compiled.querySelector('form')).toBeNull();
  });

  it('should not show the no-vehicle orientation while the vehicles are still loading', () => {
    const fixture = TestBed.createComponent(TripFormPage);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).not.toContain(NO_VEHICLE_MESSAGE);
    expect(compiled.querySelector('form')).toBeNull();
    answerVehicles(database, []);
  });

  it('should show the form and offer only the vehicles of the person (CA9, ID15)', async () => {
    const fixture = await setup(VEHICLES);
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).not.toContain(NO_VEHICLE_MESSAGE);
    expect(compiled.querySelector('form')).toBeTruthy();

    const select = compiled
      .querySelector<HTMLElement>('#trip-form-vehicle')
      ?.closest<HTMLElement>('p-select');
    expect(select).toBeTruthy();
    // O jsdom não tem matchMedia, que o overlay do PrimeNG consulta ao abrir a lista.
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    select?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const options = Array.from(document.querySelectorAll('[role="option"]')).map((option) =>
      option.textContent?.trim(),
    );
    expect(options).toEqual(['ABC-1234 · Prata', 'UTF2A26 · Preto']);
    // Fecha o overlay enquanto o matchMedia ainda existe (o afterEach o remove).
    fixture.destroy();
  });

  it('should fix the campus as destination going to UTFPR and as origin coming back, without an editable field (CA2)', async () => {
    const fixture = await setup(VEHICLES);
    const compiled = fixture.nativeElement as HTMLElement;
    const page = fixture.componentInstance;

    expect(page.tripForm.controls.direction.value).toBe('to-campus');
    expect(endpoint(compiled, 'Destino')).toBe(CAMPUS_NAME);
    expect(endpoint(compiled, 'Origem')).not.toBe(CAMPUS_NAME);

    page.tripForm.controls.direction.setValue('from-campus');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(endpoint(compiled, 'Origem')).toBe(CAMPUS_NAME);
    expect(endpoint(compiled, 'Destino')).not.toBe(CAMPUS_NAME);

    const form = compiled.querySelector('form') as HTMLFormElement;
    const fields = Array.from(form.querySelectorAll<HTMLInputElement>('input, textarea'));
    expect(fields.some((field) => field.value === CAMPUS_NAME)).toBe(false);
    expect(Object.keys(page.tripForm.controls)).not.toContain('origin');
    expect(Object.keys(page.tripForm.controls)).not.toContain('destination');
  });

  it('should offer the two directions with Portuguese labels', async () => {
    const fixture = await setup(VEHICLES);
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).toContain('Indo para a UTFPR');
    expect(compiled.textContent).toContain('Voltando da UTFPR');
  });

  function dayFromToday(offset: number): string {
    const day = new Date();
    day.setDate(day.getDate() + offset);
    return toLocalDateKey(day);
  }

  const VALID_VALUES = {
    direction: 'to-campus' as const,
    street: 'Rua XV de Novembro',
    number: '100',
    neighborhood: 'Centro',
    city: 'Guarapuava',
    placeId: 'place-centro',
    date: dayFromToday(1),
    time: '07:30',
    vehicleId: 'vehicle-1',
    offeredSeats: 3,
  };

  async function render(fixture: ComponentFixture<TripFormPage>): Promise<HTMLElement> {
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  function formButton(compiled: HTMLElement, label: string): HTMLButtonElement | null {
    const buttons = Array.from(compiled.querySelectorAll<HTMLButtonElement>('form button'));
    return buttons.find((button) => button.textContent?.trim() === label) ?? null;
  }

  function publishButton(compiled: HTMLElement): HTMLButtonElement | null {
    return formButton(compiled, 'Publicar');
  }

  describe('frequency: one-off or recurring (CA2, CA3, CA10)', () => {
    const WEEKDAY_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

    /** Botões alternáveis (`role="button"` com `aria-pressed`) de um grupo, pelo rótulo do grupo. */
    function toggles(compiled: HTMLElement, groupLabel: string): HTMLElement[] {
      const groups = Array.from(compiled.querySelectorAll<HTMLElement>('form [role="group"]'));
      const group = groups.find((element) => {
        const labelId = element.getAttribute('aria-labelledby') ?? '';
        return compiled.querySelector(`#${labelId}`)?.textContent?.trim() === groupLabel;
      });
      return Array.from(group?.querySelectorAll<HTMLElement>('[aria-pressed]') ?? []);
    }

    function toggle(compiled: HTMLElement, groupLabel: string, label: string): HTMLElement {
      const button = toggles(compiled, groupLabel).find(
        (element) => element.textContent?.trim() === label,
      );
      expect(button).toBeTruthy();
      return button as HTMLElement;
    }

    function pressed(buttons: HTMLElement[]): string[] {
      return buttons
        .filter((button) => button.getAttribute('aria-pressed') === 'true')
        .map((button) => button.textContent?.trim() ?? '');
    }

    function labelOf(compiled: HTMLElement, id: string): string | undefined {
      return compiled.querySelector(`label[for="${id}"]`)?.textContent?.trim();
    }

    /** Rótulos dos campos de horário por dia, na ordem da tela. */
    function timesByDayLabels(compiled: HTMLElement): string[] {
      return Array.from(compiled.querySelectorAll<HTMLInputElement>('input[id^="trip-form-time-"]'))
        .filter((input) => input.type === 'time')
        .map((input) => labelOf(compiled, input.id) ?? '');
    }

    async function chooseRecurring(fixture: ComponentFixture<TripFormPage>): Promise<HTMLElement> {
      const compiled = await render(fixture);
      return click(fixture, toggle(compiled, 'Frequência', 'Recorrente (Semestre)'));
    }

    /**
     * O PrimeNG repassa a seleção a cada botão por `ngModel`, que só escreve o valor numa
     * microtarefa: uma segunda passada de detecção mostra o `aria-pressed` atualizado.
     */
    async function click(
      fixture: ComponentFixture<TripFormPage>,
      element: HTMLElement,
    ): Promise<HTMLElement> {
      element.click();
      await render(fixture);
      return render(fixture);
    }

    it('should open in "Viagem Avulsa", like US05, without the recurring fields (CA10)', async () => {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;
      const compiled = await render(fixture);

      expect(page.scheduleForm.controls.frequency.value).toBe('once');
      expect(toggles(compiled, 'Frequência').map((button) => button.textContent?.trim())).toEqual([
        'Viagem Avulsa',
        'Recorrente (Semestre)',
      ]);
      expect(pressed(toggles(compiled, 'Frequência'))).toEqual(['Viagem Avulsa']);
      expect(labelOf(compiled, 'trip-form-date')).toBe('Data da viagem');
      expect(labelOf(compiled, 'trip-form-time')).toBe('Horário de saída');
      expect(toggles(compiled, 'Dias da semana')).toEqual([]);
      expect(compiled.querySelector('#trip-form-time-per-day')).toBeNull();
      expect(compiled.textContent).not.toContain('Válido até');

      // Os controles da programação não deixam a viagem avulsa inválida.
      page.tripForm.patchValue(VALID_VALUES);
      expect(page.tripForm.valid).toBe(true);
    });

    it('should show the weekdays from Monday to Saturday, the single time and "Válido até" after choosing "Recorrente (Semestre)" (CA3)', async () => {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;

      let compiled = await chooseRecurring(fixture);

      expect(page.scheduleForm.controls.frequency.value).toBe('weekly');
      expect(pressed(toggles(compiled, 'Frequência'))).toEqual(['Recorrente (Semestre)']);
      expect(labelOf(compiled, 'trip-form-date')).toBe('Começa em');
      const weekdays = toggles(compiled, 'Dias da semana');
      expect(weekdays.map((button) => button.textContent?.trim())).toEqual(WEEKDAY_LABELS);
      expect(pressed(weekdays)).toEqual([]);
      // "Horário diferente por dia" começa desligada: um horário único por padrão (CA3).
      expect(labelOf(compiled, 'trip-form-time-per-day')).toBe('Horário diferente por dia');
      expect(compiled.querySelector<HTMLInputElement>('#trip-form-time-per-day')?.checked).toBe(
        false,
      );
      expect(compiled.querySelector('#trip-form-time')).toBeTruthy();
      expect(timesByDayLabels(compiled)).toEqual([]);

      // Sem dia marcado, o aviso não aparece.
      page.tripForm.patchValue({ date: '2030-03-04', time: '07:30' });
      compiled = await render(fixture);
      expect(compiled.textContent).not.toContain('Válido até');

      // Começa numa segunda; a primeira quarta é 06/03/2030, seis meses depois é 06/09/2030 (uma
      // sexta), então a última quarta é 04/09/2030 (RN11).
      compiled = await click(fixture, toggle(compiled, 'Dias da semana', 'Qua'));
      expect(pressed(toggles(compiled, 'Dias da semana'))).toEqual(['Qua']);
      expect(page.scheduleForm.controls.weekdays.value).toEqual([3]);
      expect(compiled.querySelector('.trip-form-valid-until')?.textContent?.trim()).toBe(
        'Válido até 04/09/2030',
      );

      // Começando numa quinta, a primeira quarta é a da semana seguinte (13/03/2030).
      page.tripForm.controls.date.setValue('2030-03-07');
      compiled = await render(fixture);
      expect(compiled.querySelector('.trip-form-valid-until')?.textContent?.trim()).toBe(
        'Válido até 11/09/2030',
      );

      // Sem data, o aviso não aparece.
      page.tripForm.controls.date.setValue('');
      compiled = await render(fixture);
      expect(compiled.textContent).not.toContain('Válido até');
    });

    it('should show in "Válido até" the date of the last real occurrence (RN11)', async () => {
      // "Agora" é 20/02/2027. 01/03/2027 é segunda; seis meses depois é 01/09/2027, uma quarta:
      // a última segunda da programação é 30/08/2027.
      vi.useFakeTimers({ toFake: ['Date'] });
      try {
        vi.setSystemTime(new Date(2027, 1, 20, 10, 0));
        const fixture = await setup(VEHICLES);
        const page = fixture.componentInstance;
        let compiled = await chooseRecurring(fixture);
        page.tripForm.patchValue({ date: '2027-03-01', time: '07:30' });

        compiled = await click(fixture, toggle(compiled, 'Dias da semana', 'Seg'));

        expect(compiled.querySelector('.trip-form-valid-until')?.textContent?.trim()).toBe(
          'Válido até 30/08/2027',
        );
      } finally {
        vi.useRealTimers();
      }
    });

    it('should give the single time to every marked day and, per day, each day its own time (CA2, CA3)', () => {
      const timesByDay = { '1': '07:30', '2': '', '3': '18:00', '4': '', '5': '', '6': '09:00' };

      expect(
        departureTimesByDay({ weekdays: [1, 3, 6], timePerDay: false, time: '07:00', timesByDay }),
      ).toEqual({ 1: '07:00', 3: '07:00', 6: '07:00' });
      expect(
        departureTimesByDay({ weekdays: [1, 3], timePerDay: true, time: '07:00', timesByDay }),
      ).toEqual({ 1: '07:30', 3: '18:00' });
    });

    it('should show one time for each marked day and hide the single time with "Horário diferente por dia" (CA2)', async () => {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;
      let compiled = await chooseRecurring(fixture);

      compiled = await click(fixture, toggle(compiled, 'Dias da semana', 'Seg'));
      compiled = await click(fixture, toggle(compiled, 'Dias da semana', 'Qua'));
      compiled = await click(
        fixture,
        compiled.querySelector<HTMLInputElement>('#trip-form-time-per-day') as HTMLInputElement,
      );

      expect(page.scheduleForm.controls.timePerDay.value).toBe(true);
      expect(compiled.textContent).toContain('Horário diferente por dia');
      expect(compiled.querySelector('#trip-form-time')).toBeNull();
      expect(timesByDayLabels(compiled)).toEqual(['Horário de segunda', 'Horário de quarta']);
      expect(page.tripForm.controls.time.disabled).toBe(true);

      page.scheduleForm.controls.timesByDay.controls['1'].setValue('07:30');
      compiled = await click(fixture, toggle(compiled, 'Dias da semana', 'Qua'));
      expect(timesByDayLabels(compiled)).toEqual(['Horário de segunda']);
      expect(compiled.querySelector<HTMLInputElement>('#trip-form-time-1')?.value).toBe('07:30');

      // De volta ao horário único.
      compiled = await click(
        fixture,
        compiled.querySelector<HTMLInputElement>('#trip-form-time-per-day') as HTMLInputElement,
      );
      expect(compiled.querySelector('#trip-form-time')).toBeTruthy();
      expect(timesByDayLabels(compiled)).toEqual([]);
    });

    it('should hide the recurring fields when going back to "Viagem Avulsa", which works as in US05 (CA10)', async () => {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;
      let compiled = await chooseRecurring(fixture);
      page.tripForm.controls.date.setValue('2030-03-04');
      compiled = await click(fixture, toggle(compiled, 'Dias da semana', 'Seg'));
      compiled = await click(
        fixture,
        compiled.querySelector<HTMLInputElement>('#trip-form-time-per-day') as HTMLInputElement,
      );
      expect(timesByDayLabels(compiled)).toEqual(['Horário de segunda']);

      compiled = await click(fixture, toggle(compiled, 'Frequência', 'Viagem Avulsa'));

      expect(page.scheduleForm.controls.frequency.value).toBe('once');
      expect(labelOf(compiled, 'trip-form-date')).toBe('Data da viagem');
      expect(toggles(compiled, 'Dias da semana')).toEqual([]);
      expect(compiled.querySelector('#trip-form-time-per-day')).toBeNull();
      expect(timesByDayLabels(compiled)).toEqual([]);
      expect(compiled.textContent).not.toContain('Válido até');
      expect(compiled.textContent).not.toContain('Horário diferente por dia');
      expect(compiled.querySelector('#trip-form-time')).toBeTruthy();

      // Escondidos, os controles da programação ficam desabilitados e não bloqueiam a avulsa.
      const { weekdays, timePerDay, timesByDay } = page.scheduleForm.controls;
      expect([weekdays.disabled, timePerDay.disabled, timesByDay.disabled]).toEqual([
        true,
        true,
        true,
      ]);
      expect(page.tripForm.controls.time.enabled).toBe(true);
      page.tripForm.patchValue(VALID_VALUES);
      expect(page.tripForm.valid).toBe(true);
      expect(page.scheduleForm.valid).toBe(true);
    });

    describe('recurring validation (CA6)', () => {
      // "Agora" é uma quarta, 06/03/2030, às 10:00; 11/03/2030 é a segunda seguinte.
      const TODAY = '2030-03-06';
      const NEXT_MONDAY = '2030-03-11';

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2030, 2, 6, 10, 0));
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      function fieldErrors(compiled: HTMLElement): string[] {
        return Array.from(compiled.querySelectorAll('.trip-form-field-error')).map(
          (element) => element.textContent?.trim() ?? '',
        );
      }

      function field(compiled: HTMLElement, id: string): HTMLInputElement {
        const input = compiled.querySelector<HTMLInputElement>(`#${id}`);
        expect(input).toBeTruthy();
        return input as HTMLInputElement;
      }

      /** Digita no campo e sai dele, como a pessoa faz. */
      async function fill(
        fixture: ComponentFixture<TripFormPage>,
        id: string,
        value: string,
      ): Promise<HTMLElement> {
        const input = field(fixture.nativeElement as HTMLElement, id);
        input.value = value;
        input.dispatchEvent(new Event('input'));
        input.dispatchEvent(new Event('blur'));
        return render(fixture);
      }

      /**
       * Programação recorrente que começa na segunda seguinte, com o trajeto, o veículo, as vagas
       * e o horário único preenchidos e a rota calculada; nenhum dia marcado ainda.
       */
      async function recurringWithRoute(): Promise<ComponentFixture<TripFormPage>> {
        const fixture = await setup(VEHICLES);
        fixture.componentInstance.tripForm.patchValue({ ...VALID_VALUES, date: NEXT_MONDAY });
        await chooseRecurring(fixture);
        formButton(fixture.nativeElement as HTMLElement, 'Calcular rota')?.click();
        await render(fixture);
        httpMock.expectOne(`${PLACES_URL}/place-centro`).flush(PLACES[1]);
        httpMock.expectOne(`${PLACES_URL}/place-utfpr`).flush(PLACES[0]);
        const compiled = await render(fixture);
        expect(compiled.textContent).toContain('Rota calculada');
        return fixture;
      }

      async function markDays(
        fixture: ComponentFixture<TripFormPage>,
        ...labels: string[]
      ): Promise<HTMLElement> {
        let compiled = fixture.nativeElement as HTMLElement;
        for (const label of labels) {
          compiled = await click(fixture, toggle(compiled, 'Dias da semana', label));
        }
        return compiled;
      }

      async function chooseTimePerDay(
        fixture: ComponentFixture<TripFormPage>,
      ): Promise<HTMLElement> {
        return click(
          fixture,
          field(fixture.nativeElement as HTMLElement, 'trip-form-time-per-day'),
        );
      }

      it('should show "Escolha pelo menos um dia da semana." and disable "Publicar" with no day marked (CA6)', async () => {
        const fixture = await recurringWithRoute();
        let compiled = await render(fixture);
        expect(publishButton(compiled)?.disabled).toBe(true);

        compiled = await markDays(fixture, 'Seg');
        expect(fieldErrors(compiled)).toEqual([]);
        expect(publishButton(compiled)?.disabled).toBe(false);

        compiled = await markDays(fixture, 'Seg');

        expect(fieldErrors(compiled)).toEqual(['Escolha pelo menos um dia da semana.']);
        expect(compiled.textContent).toContain('Rota calculada');
        expect(publishButton(compiled)?.disabled).toBe(true);
      });

      it('should show "Informe o horário de saída." and disable "Publicar" when the single time is empty (CA6)', async () => {
        const fixture = await recurringWithRoute();
        let compiled = await markDays(fixture, 'Seg');
        expect(publishButton(compiled)?.disabled).toBe(false);

        compiled = await fill(fixture, 'trip-form-time', '');

        expect(fieldErrors(compiled)).toEqual(['Informe o horário de saída.']);
        expect(compiled.textContent).toContain('Rota calculada');
        expect(publishButton(compiled)?.disabled).toBe(true);
      });

      it('should show "Informe o horário de <dia>." for each marked day without time and ignore the hidden single time (CA6)', async () => {
        const fixture = await recurringWithRoute();
        await markDays(fixture, 'Seg', 'Qua');
        // O horário único vazio fica escondido no modo por dia: não mostra mensagem nem bloqueia.
        let compiled = await fill(fixture, 'trip-form-time', '');
        expect(fieldErrors(compiled)).toEqual(['Informe o horário de saída.']);

        compiled = await chooseTimePerDay(fixture);
        expect(fieldErrors(compiled)).toEqual([]);
        expect(publishButton(compiled)?.disabled).toBe(true);

        await fill(fixture, 'trip-form-time-1', '');
        compiled = await fill(fixture, 'trip-form-time-3', '');
        expect(fieldErrors(compiled)).toEqual([
          'Informe o horário de segunda.',
          'Informe o horário de quarta.',
        ]);
        expect(publishButton(compiled)?.disabled).toBe(true);

        compiled = await fill(fixture, 'trip-form-time-1', '07:30');
        expect(fieldErrors(compiled)).toEqual(['Informe o horário de quarta.']);
        expect(publishButton(compiled)?.disabled).toBe(true);

        compiled = await fill(fixture, 'trip-form-time-3', '18:00');
        expect(fieldErrors(compiled)).toEqual([]);
        expect(compiled.textContent).toContain('Rota calculada');
        expect(publishButton(compiled)?.disabled).toBe(false);
      });

      it('should show "A programação precisa começar hoje ou depois." and disable "Publicar" when "Começa em" is in the past, but accept today (CA6)', async () => {
        const fixture = await recurringWithRoute();
        await markDays(fixture, 'Seg');

        let compiled = await fill(fixture, 'trip-form-date', '2030-03-05');

        expect(fieldErrors(compiled)).toEqual(['A programação precisa começar hoje ou depois.']);
        expect(compiled.textContent).not.toContain(PAST_DEPARTURE_MESSAGE);
        expect(publishButton(compiled)?.disabled).toBe(true);

        // "Começa em" hoje vale, mesmo com o horário de hoje já passado: a regra da US05 não se aplica.
        compiled = await fill(fixture, 'trip-form-date', TODAY);

        expect(fieldErrors(compiled)).toEqual([]);
        expect(publishButton(compiled)?.disabled).toBe(false);
      });

      it("should accept a schedule that starts today after today's time, starting next week without any message (spec, second adjustment)", async () => {
        const fixture = await recurringWithRoute();
        await markDays(fixture, 'Qua');
        await fill(fixture, 'trip-form-date', TODAY);

        // Começa hoje (quarta, 10:00), só quarta marcada, às 08:00, que já passou: a primeira
        // viagem é 13/03/2030, e a última quarta até 13/09/2030 é 11/09/2030.
        let compiled = await fill(fixture, 'trip-form-time', '08:00');

        expect(fieldErrors(compiled)).toEqual([]);
        expect(compiled.textContent).toContain('Rota calculada');
        expect(compiled.querySelector('.trip-form-valid-until')?.textContent?.trim()).toBe(
          'Válido até 11/09/2030',
        );
        expect(publishButton(compiled)?.disabled).toBe(false);

        // O mesmo vale com um horário por dia.
        await chooseTimePerDay(fixture);
        compiled = await fill(fixture, 'trip-form-time-3', '09:59');
        expect(fieldErrors(compiled)).toEqual([]);
        expect(compiled.querySelector('.trip-form-valid-until')?.textContent?.trim()).toBe(
          'Válido até 11/09/2030',
        );
        expect(publishButton(compiled)?.disabled).toBe(false);
      });
    });
  });

  describe('validation (CA3, CA5, CA10)', () => {
    function fieldErrors(compiled: HTMLElement): string[] {
      return Array.from(compiled.querySelectorAll('.trip-form-field-error')).map(
        (element) => element.textContent?.trim() ?? '',
      );
    }

    it('should show the message of each empty required field once touched (CA5)', async () => {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;

      let compiled = await render(fixture);
      expect(fieldErrors(compiled)).toEqual([]);

      page.tripForm.markAllAsTouched();
      compiled = await render(fixture);

      expect(fieldErrors(compiled)).toEqual([
        'Informe a rua.',
        'Informe o número.',
        'Informe o bairro.',
        'Informe a cidade.',
        'Informe o ponto no mapa.',
        'Informe a data da viagem.',
        'Informe o horário de saída.',
        'Informe o veículo.',
        'Informe as vagas.',
      ]);
    });

    it('should treat a blank address text as empty (CA5)', async () => {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;

      page.tripForm.patchValue({ ...VALID_VALUES, street: '   ' });
      page.tripForm.controls.street.markAsTouched();
      const compiled = await render(fixture);

      expect(fieldErrors(compiled)).toEqual(['Informe a rua.']);
      expect(page.tripForm.valid).toBe(false);
    });

    it('should show the message when the person leaves an empty field (CA5)', async () => {
      const fixture = await setup(VEHICLES);
      let compiled = await render(fixture);

      const date = compiled.querySelector<HTMLInputElement>('#trip-form-date');
      expect(date).toBeTruthy();
      date?.dispatchEvent(new Event('blur'));
      compiled = await render(fixture);

      expect(fieldErrors(compiled)).toEqual(['Informe a data da viagem.']);
    });

    it('should offer the reference places without the campus (ponto no mapa)', async () => {
      const fixture = await setup(VEHICLES);
      const compiled = await render(fixture);

      const select = compiled
        .querySelector<HTMLElement>('#trip-form-place')
        ?.closest<HTMLElement>('p-select');
      expect(select).toBeTruthy();
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: false,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }));
      select?.click();
      await render(fixture);

      const options = Array.from(document.querySelectorAll('[role="option"]')).map((option) =>
        option.textContent?.trim(),
      );
      expect(options).toEqual(['Praça Cleve', 'Rodoviária']);
      fixture.destroy();
    });

    it('should accept seats from 1 up to the capacity of the chosen vehicle (CA3)', async () => {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;
      const seats = page.tripForm.controls.offeredSeats;

      page.tripForm.patchValue(VALID_VALUES);
      for (const valid of [1, 4]) {
        seats.setValue(valid);
        expect(seats.valid).toBe(true);
      }

      for (const invalid of [0, 5, 2.5, -1]) {
        seats.setValue(invalid);
        seats.markAsTouched();
        const compiled = await render(fixture);
        expect(seats.valid).toBe(false);
        expect(fieldErrors(compiled)).toEqual([
          'As vagas devem ser um número inteiro entre 1 e 4 para este veículo.',
        ]);
      }
    });

    it('should show the seats above the new limit as an error after switching to a smaller vehicle (CA3)', async () => {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;

      page.tripForm.patchValue({ ...VALID_VALUES, vehicleId: 'vehicle-1', offeredSeats: 4 });
      page.tripForm.controls.offeredSeats.markAsTouched();
      let compiled = await render(fixture);
      expect(fieldErrors(compiled)).toEqual([]);
      expect(page.tripForm.valid).toBe(true);

      page.tripForm.controls.vehicleId.setValue('vehicle-2');
      compiled = await render(fixture);

      expect(page.tripForm.controls.offeredSeats.valid).toBe(false);
      expect(fieldErrors(compiled)).toEqual([
        'As vagas devem ser um número inteiro entre 1 e 2 para este veículo.',
      ]);
    });

    it('should reject a departure in the past (CA5)', async () => {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;

      page.tripForm.patchValue({ ...VALID_VALUES, date: dayFromToday(-1), time: '23:00' });
      page.tripForm.markAllAsTouched();
      let compiled = await render(fixture);

      expect(page.tripForm.valid).toBe(false);
      expect(compiled.textContent).toContain(PAST_DEPARTURE_MESSAGE);

      page.tripForm.controls.date.setValue(dayFromToday(1));
      compiled = await render(fixture);

      expect(page.tripForm.valid).toBe(true);
      expect(compiled.textContent).not.toContain(PAST_DEPARTURE_MESSAGE);
    });

    it('should keep "Publicar" disabled while the form has an error (CA5)', async () => {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;

      // Rota calculada com o formulário válido: "Publicar" liberado; só o erro pode bloqueá-lo.
      page.tripForm.patchValue(VALID_VALUES);
      let compiled = await render(fixture);
      formButton(compiled, 'Calcular rota')?.click();
      await render(fixture);
      httpMock.expectOne(`${PLACES_URL}/place-centro`).flush(PLACES[1]);
      httpMock.expectOne(`${PLACES_URL}/place-utfpr`).flush(PLACES[0]);
      compiled = await render(fixture);
      expect(publishButton(compiled)?.disabled).toBe(false);

      // 3 vagas não cabem no veículo de 2 lugares; trocar o veículo não descarta a rota.
      page.tripForm.controls.vehicleId.setValue('vehicle-2');
      compiled = await render(fixture);

      expect(page.tripForm.valid).toBe(false);
      expect(compiled.textContent).toContain('Rota calculada');
      expect(publishButton(compiled)?.disabled).toBe(true);
    });

    it('should not create any trip when the person leaves the screen before publishing (CA10)', async () => {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;

      page.tripForm.patchValue(VALID_VALUES);
      await render(fixture);
      fixture.destroy();

      httpMock.expectNone((request) => request.method === 'POST');
    });
  });

  describe('reference places loading (architecture §2.1)', () => {
    function placeSelectText(compiled: HTMLElement): string {
      return (
        compiled.querySelector('#trip-form-place')?.closest('p-select')?.textContent?.trim() ?? ''
      );
    }

    async function reloadPlaces(fixture: ComponentFixture<TripFormPage>): Promise<HTMLElement> {
      formButton(fixture.nativeElement as HTMLElement, RELOAD_PLACES_LABEL)?.click();
      await render(fixture);
      httpMock.expectOne(PLACES_URL).flush(PLACES);
      const compiled = await render(fixture);
      fixture.componentInstance.tripForm.controls.placeId.setValue('place-centro');
      return compiled;
    }

    it('should show the places message with "Carregar pontos de novo" that loads them again when the request fails', async () => {
      const fixture = await setup(VEHICLES, (request) => request.error(new ProgressEvent('error')));
      let compiled = await render(fixture);

      expect(compiled.querySelector('form [role="alert"]')?.textContent).toContain(
        PLACES_FAILED_MESSAGE,
      );
      expect(formButton(compiled, RELOAD_PLACES_LABEL)).toBeTruthy();

      await reloadPlaces(fixture);
      compiled = await render(fixture);

      expect(compiled.textContent).not.toContain(PLACES_FAILED_MESSAGE);
      expect(formButton(compiled, RELOAD_PLACES_LABEL)).toBeNull();
      expect(placeSelectText(compiled)).toContain('Praça Cleve');
    });

    it('should report a defect loading the places to the ErrorHandler, with a clear message and "Carregar pontos de novo"', async () => {
      const handleError = vi
        .spyOn(TestBed.inject(ErrorHandler), 'handleError')
        .mockImplementation(() => undefined);
      const defect = new Error('defeito interno');
      vi.spyOn(TestBed.inject(TripService), 'getPlaces').mockReturnValueOnce(
        throwError(() => defect),
      );
      const fixture = await setup(VEHICLES, null);
      let compiled = await render(fixture);

      expect(handleError).toHaveBeenCalledWith(defect);
      expect(compiled.querySelector('form [role="alert"]')?.textContent).toContain(
        UNEXPECTED_PLACES_ERROR_MESSAGE,
      );
      expect(compiled.textContent).not.toContain(defect.message);
      expect(formButton(compiled, RELOAD_PLACES_LABEL)).toBeTruthy();

      await reloadPlaces(fixture);
      compiled = await render(fixture);

      expect(compiled.textContent).not.toContain(UNEXPECTED_PLACES_ERROR_MESSAGE);
      expect(formButton(compiled, RELOAD_PLACES_LABEL)).toBeNull();
      expect(placeSelectText(compiled)).toContain('Praça Cleve');
    });

    it('should use the texts of the spec for the places defect', () => {
      expect(UNEXPECTED_PLACES_ERROR_MESSAGE).toBe(
        'Algo deu errado ao carregar os pontos de encontro. Toque em "Carregar pontos de novo" ou recarregue a página.',
      );
      expect(RELOAD_PLACES_LABEL).toBe('Carregar pontos de novo');
    });
  });

  describe('address by CEP (CA8)', () => {
    const VIACEP_URL = 'https://viacep.com.br/ws/85053525/json/';
    const CEP_FORMAT_MESSAGE = 'Informe um CEP com 8 números.';
    const CEP_NOT_FOUND_MESSAGE =
      'CEP não encontrado. Confira os números ou preencha o endereço manualmente.';
    const CEP_UNAVAILABLE_MESSAGE =
      'Não foi possível consultar o CEP agora. Preencha o endereço manualmente.';
    const VIACEP_FOUND = {
      cep: '85053-525',
      logradouro: 'Avenida Professora Laura Pacheco Bastos',
      complemento: '',
      bairro: 'Industrial',
      localidade: 'Guarapuava',
      uf: 'PR',
    };

    function input(compiled: HTMLElement, id: string): HTMLInputElement {
      const element = compiled.querySelector<HTMLInputElement>(`#${id}`);
      expect(element).toBeTruthy();
      return element as HTMLInputElement;
    }

    async function type(
      fixture: ComponentFixture<TripFormPage>,
      id: string,
      value: string,
    ): Promise<HTMLElement> {
      const element = input(fixture.nativeElement as HTMLElement, id);
      element.value = value;
      element.dispatchEvent(new Event('input'));
      return render(fixture);
    }

    async function leave(
      fixture: ComponentFixture<TripFormPage>,
      id: string,
    ): Promise<HTMLElement> {
      input(fixture.nativeElement as HTMLElement, id).dispatchEvent(new Event('blur'));
      return render(fixture);
    }

    it('should show "Informe um CEP com 8 números." for an incomplete CEP and not query the ViaCEP', async () => {
      const fixture = await setup(VEHICLES);

      await type(fixture, 'trip-form-cep', '85053-52');
      const compiled = await leave(fixture, 'trip-form-cep');

      expect(compiled.textContent).toContain(CEP_FORMAT_MESSAGE);
      expect(fixture.componentInstance.tripForm.controls.cep.valid).toBe(false);
      httpMock.expectNone((request) => request.url.startsWith('https://viacep.com.br'));
    });

    it('should reject letters in the CEP', async () => {
      const fixture = await setup(VEHICLES);

      await type(fixture, 'trip-form-cep', '8505352a');
      const compiled = await leave(fixture, 'trip-form-cep');

      expect(compiled.textContent).toContain(CEP_FORMAT_MESSAGE);
      httpMock.expectNone((request) => request.url.startsWith('https://viacep.com.br'));
    });

    it('should keep the CEP optional: empty CEP has no message and does not block the form', async () => {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;

      page.tripForm.markAllAsTouched();
      const compiled = await render(fixture);

      expect(page.tripForm.controls.cep.valid).toBe(true);
      expect(compiled.textContent).not.toContain(CEP_FORMAT_MESSAGE);
    });

    it('should fill street, neighborhood and city when the ViaCEP answers a CEP of 8 numbers (CA8)', async () => {
      const fixture = await setup(VEHICLES);

      await type(fixture, 'trip-form-cep', '85053-525');
      httpMock.expectOne(VIACEP_URL).flush(VIACEP_FOUND);
      const compiled = await render(fixture);

      expect(input(compiled, 'trip-form-street').value).toBe(
        'Avenida Professora Laura Pacheco Bastos',
      );
      expect(input(compiled, 'trip-form-neighborhood').value).toBe('Industrial');
      expect(input(compiled, 'trip-form-city').value).toBe('Guarapuava');
      expect(input(compiled, 'trip-form-number').value).toBe('');
      expect(compiled.textContent).not.toContain(CEP_FORMAT_MESSAGE);
    });

    it('should show the not-found message and let the person type the address by hand (CA8)', async () => {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;

      await type(fixture, 'trip-form-cep', '85053525');
      httpMock.expectOne(VIACEP_URL).flush({ erro: true });
      let compiled = await render(fixture);

      expect(compiled.textContent).toContain(CEP_NOT_FOUND_MESSAGE);

      await type(fixture, 'trip-form-street', 'Rua Digitada');
      await type(fixture, 'trip-form-neighborhood', 'Bairro Digitado');
      compiled = await type(fixture, 'trip-form-city', 'Guarapuava');

      expect(input(compiled, 'trip-form-street').disabled).toBe(false);
      expect(page.tripForm.controls.street.value).toBe('Rua Digitada');
      expect(page.tripForm.controls.neighborhood.value).toBe('Bairro Digitado');
      expect(page.tripForm.controls.city.value).toBe('Guarapuava');
    });

    it('should show the unavailable message when the ViaCEP fails and let the person type the address by hand (CA8)', async () => {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;

      await type(fixture, 'trip-form-cep', '85053525');
      httpMock.expectOne(VIACEP_URL).error(new ProgressEvent('error'));
      let compiled = await render(fixture);

      expect(compiled.textContent).toContain(CEP_UNAVAILABLE_MESSAGE);

      compiled = await type(fixture, 'trip-form-street', 'Rua Digitada');
      expect(input(compiled, 'trip-form-street').disabled).toBe(false);
      expect(page.tripForm.controls.street.value).toBe('Rua Digitada');
    });

    it('should keep the filled fields editable by hand (CA8)', async () => {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;

      await type(fixture, 'trip-form-cep', '85053525');
      httpMock.expectOne(VIACEP_URL).flush(VIACEP_FOUND);
      await render(fixture);

      const compiled = await type(fixture, 'trip-form-street', 'Rua Corrigida');

      expect(input(compiled, 'trip-form-street').value).toBe('Rua Corrigida');
      expect(page.tripForm.controls.street.value).toBe('Rua Corrigida');
    });

    it('should report a CEP lookup defect, ask to fill the address by hand and keep looking up the next CEP', async () => {
      const handleError = vi
        .spyOn(TestBed.inject(ErrorHandler), 'handleError')
        .mockImplementation(() => undefined);
      const defect = new Error('defeito interno');
      vi.spyOn(TestBed.inject(AddressService), 'lookupCep').mockReturnValueOnce(
        throwError(() => defect),
      );
      const fixture = await setup(VEHICLES);

      let compiled = await type(fixture, 'trip-form-cep', '85053525');

      expect(handleError).toHaveBeenCalledWith(defect);
      expect(compiled.textContent).toContain(UNEXPECTED_CEP_ERROR_MESSAGE);
      expect(compiled.textContent).not.toContain(defect.message);
      expect(input(compiled, 'trip-form-street').disabled).toBe(false);

      // A consulta continua viva: o próximo CEP vai à ViaCEP e preenche o endereço.
      await type(fixture, 'trip-form-cep', '85053-526');
      httpMock.expectOne('https://viacep.com.br/ws/85053526/json/').flush(VIACEP_FOUND);
      compiled = await render(fixture);

      expect(compiled.textContent).not.toContain(UNEXPECTED_CEP_ERROR_MESSAGE);
      expect(input(compiled, 'trip-form-street').value).toBe(
        'Avenida Professora Laura Pacheco Bastos',
      );
    });

    it('should use the text of the spec for the CEP lookup defect', () => {
      expect(UNEXPECTED_CEP_ERROR_MESSAGE).toBe(
        'Algo deu errado ao consultar o CEP. Preencha o endereço manualmente.',
      );
    });

    it('should clear the lookup message when the person changes the CEP', async () => {
      const fixture = await setup(VEHICLES);

      await type(fixture, 'trip-form-cep', '85053525');
      httpMock.expectOne(VIACEP_URL).flush({ erro: true });
      await render(fixture);

      const compiled = await type(fixture, 'trip-form-cep', '8505352');

      expect(compiled.textContent).not.toContain(CEP_NOT_FOUND_MESSAGE);
    });
  });
  describe('example route (CA1, CA6)', () => {
    const PLACE_URL = 'http://localhost:3000/places/place-centro';
    const OTHER_PLACE_URL = 'http://localhost:3000/places/place-rodoviaria';
    const CAMPUS_URL = 'http://localhost:3000/places/place-utfpr';
    const ROUTE_FAILED_MESSAGE =
      'Não foi possível calcular a rota. Confira o ponto escolhido e tente novamente.';
    const ROUTE_SHOWN = 'Rota calculada';

    function routeButton(compiled: HTMLElement): HTMLButtonElement {
      const button = formButton(compiled, 'Calcular rota');
      expect(button).toBeTruthy();
      return button as HTMLButtonElement;
    }

    async function clickCalculate(fixture: ComponentFixture<TripFormPage>): Promise<void> {
      routeButton(fixture.nativeElement as HTMLElement).click();
      await render(fixture);
    }

    async function answerRoute(
      fixture: ComponentFixture<TripFormPage>,
      placeUrl = PLACE_URL,
    ): Promise<HTMLElement> {
      httpMock
        .expectOne(placeUrl)
        .flush(PLACES.find((place) => placeUrl.endsWith(place.id)) ?? null);
      httpMock.expectOne(CAMPUS_URL).flush(PLACES[0]);
      return render(fixture);
    }

    async function calculatedRoute(): Promise<ComponentFixture<TripFormPage>> {
      const fixture = await setup(VEHICLES);
      fixture.componentInstance.tripForm.patchValue(VALID_VALUES);
      await render(fixture);
      await clickCalculate(fixture);
      await answerRoute(fixture);
      return fixture;
    }

    it('should show the calculated route and enable "Publicar" after "Calcular rota" (CA1)', async () => {
      const fixture = await setup(VEHICLES);
      fixture.componentInstance.tripForm.patchValue(VALID_VALUES);
      let compiled = await render(fixture);

      expect(publishButton(compiled)?.disabled).toBe(true);
      expect(compiled.textContent).not.toContain(ROUTE_SHOWN);

      await clickCalculate(fixture);
      compiled = await answerRoute(fixture);

      expect(compiled.textContent).toContain(ROUTE_SHOWN);
      expect(compiled.querySelector('.trip-form-route')?.textContent).toContain('Praça Cleve');
      expect(compiled.querySelector('.trip-form-route')?.textContent).toContain(CAMPUS_NAME);
      expect(publishButton(compiled)?.disabled).toBe(false);
    });

    it('should not offer "Calcular rota" before a point is chosen', async () => {
      const fixture = await setup(VEHICLES);
      const compiled = await render(fixture);

      expect(routeButton(compiled).disabled).toBe(true);
      httpMock.expectNone((request) => request.url.startsWith(`${PLACES_URL}/`));
    });

    it('should block "Publicar" again when the direction changes after the route (CA1)', async () => {
      const fixture = await calculatedRoute();

      fixture.componentInstance.tripForm.controls.direction.setValue('from-campus');
      const compiled = await render(fixture);

      expect(compiled.textContent).not.toContain(ROUTE_SHOWN);
      expect(publishButton(compiled)?.disabled).toBe(true);
    });

    it('should block "Publicar" again when the point changes after the route (CA1)', async () => {
      const fixture = await calculatedRoute();

      fixture.componentInstance.tripForm.controls.placeId.setValue('place-rodoviaria');
      let compiled = await render(fixture);

      expect(compiled.textContent).not.toContain(ROUTE_SHOWN);
      expect(publishButton(compiled)?.disabled).toBe(true);

      await clickCalculate(fixture);
      compiled = await answerRoute(fixture, OTHER_PLACE_URL);

      expect(compiled.querySelector('.trip-form-route')?.textContent).toContain('Rodoviária');
      expect(publishButton(compiled)?.disabled).toBe(false);
    });

    it('should ignore a route still being calculated when the point changes (CA1)', async () => {
      const fixture = await setup(VEHICLES);
      fixture.componentInstance.tripForm.patchValue(VALID_VALUES);
      await render(fixture);
      await clickCalculate(fixture);
      const pending = [httpMock.expectOne(PLACE_URL), httpMock.expectOne(CAMPUS_URL)];

      fixture.componentInstance.tripForm.controls.placeId.setValue('place-rodoviaria');
      await render(fixture);

      expect(pending.every((request) => request.cancelled)).toBe(true);
      const compiled = await render(fixture);
      expect(publishButton(compiled)?.disabled).toBe(true);
    });

    it('should keep "Publicar" disabled when the route is calculated but the form is invalid', async () => {
      const fixture = await calculatedRoute();

      fixture.componentInstance.tripForm.controls.number.setValue('');
      const compiled = await render(fixture);

      expect(compiled.textContent).toContain(ROUTE_SHOWN);
      expect(publishButton(compiled)?.disabled).toBe(true);
    });

    it('should show the route message, keep the fields and allow a new try when the route fails (CA6)', async () => {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;
      page.tripForm.patchValue(VALID_VALUES);
      await render(fixture);

      await clickCalculate(fixture);
      httpMock.expectOne(PLACE_URL).flush('', { status: 404, statusText: 'Not Found' });
      httpMock.expectOne(CAMPUS_URL);
      let compiled = await render(fixture);

      expect(compiled.textContent).toContain(ROUTE_FAILED_MESSAGE);
      expect(compiled.textContent).not.toContain(ROUTE_SHOWN);
      expect(publishButton(compiled)?.disabled).toBe(true);
      expect(page.tripForm.getRawValue()).toEqual({ ...VALID_VALUES, cep: '' });
      httpMock.expectNone((request) => request.method === 'POST');

      await clickCalculate(fixture);
      compiled = await answerRoute(fixture);

      expect(compiled.textContent).not.toContain(ROUTE_FAILED_MESSAGE);
      expect(publishButton(compiled)?.disabled).toBe(false);
    });

    it('should report an unexpected route defect to the ErrorHandler without breaking the screen', async () => {
      const fixture = await setup(VEHICLES);
      const handleError = vi
        .spyOn(TestBed.inject(ErrorHandler), 'handleError')
        .mockImplementation(() => undefined);
      const defect = new Error('defeito interno');
      vi.spyOn(TestBed.inject(RouteService), 'calculateRoute').mockReturnValue(
        throwError(() => defect),
      );
      fixture.componentInstance.tripForm.patchValue(VALID_VALUES);
      await render(fixture);

      await clickCalculate(fixture);
      const compiled = await render(fixture);

      expect(handleError).toHaveBeenCalledWith(defect);
      expect(compiled.textContent).not.toContain(ROUTE_FAILED_MESSAGE);
      expect(compiled.querySelector('form [role="alert"]')?.textContent).toContain(
        UNEXPECTED_ROUTE_ERROR_MESSAGE,
      );
      expect(compiled.querySelector('form')).toBeTruthy();
      expect(publishButton(compiled)?.disabled).toBe(true);
      expect(routeButton(compiled).disabled).toBe(false);
    });

    it('should use the text of the spec for the route defect, with a small action to take', () => {
      expect(UNEXPECTED_ROUTE_ERROR_MESSAGE).toBe(
        'Algo deu errado ao calcular a rota. Escolha o ponto de novo e toque em "Calcular rota".',
      );
    });
  });

  describe('publishing (CA4, CA7)', () => {
    const PLACE_URL = 'http://localhost:3000/places/place-centro';
    const CAMPUS_URL = 'http://localhost:3000/places/place-utfpr';
    const TRIPS_URL = 'http://localhost:3000/trips';
    const PUBLISH_FAILED_MESSAGE =
      'Não foi possível publicar a viagem. Verifique sua conexão e tente novamente.';
    const ROUTE_SHOWN = 'Rota calculada';

    /** Formulário válido com a rota calculada: "Publicar" liberado. */
    async function readyToPublish(): Promise<ComponentFixture<TripFormPage>> {
      const fixture = await setup(VEHICLES);
      fixture.componentInstance.tripForm.patchValue(VALID_VALUES);
      await render(fixture);
      formButton(fixture.nativeElement as HTMLElement, 'Calcular rota')?.click();
      await render(fixture);
      httpMock.expectOne(PLACE_URL).flush(PLACES[1]);
      httpMock.expectOne(CAMPUS_URL).flush(PLACES[0]);
      const compiled = await render(fixture);
      expect(publishButton(compiled)?.disabled).toBe(false);
      return fixture;
    }

    async function clickPublish(fixture: ComponentFixture<TripFormPage>): Promise<HTMLElement> {
      publishButton(fixture.nativeElement as HTMLElement)?.click();
      return render(fixture);
    }

    function stubNavigation(): ReturnType<typeof vi.spyOn> {
      return vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    }

    it('should save the trip as scheduled and open its detail at /trips/<id> (CA4)', async () => {
      const navigate = stubNavigation();
      const fixture = await readyToPublish();

      await clickPublish(fixture);
      const req = httpMock.expectOne(TRIPS_URL);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toMatchObject({
        driverId: 'user-demo-1',
        vehicleId: 'vehicle-1',
        direction: 'to-campus',
        destination: CAMPUS_NAME,
        offeredSeats: 3,
        status: 'scheduled',
        departureAt: new Date(`${VALID_VALUES.date}T${VALID_VALUES.time}`).toISOString(),
      });
      req.flush({ ...req.request.body, id: 'trip-new' });
      await render(fixture);

      // O detalhe recebe o sinal de que chegou por publicação ("Viagem publicada!").
      expect(navigate).toHaveBeenCalledWith('/trips/trip-new', { state: { published: true } });
    });

    it('should keep the route while navigating to the detail after publishing', async () => {
      stubNavigation();
      const fixture = await readyToPublish();

      await clickPublish(fixture);
      const req = httpMock.expectOne(TRIPS_URL);
      req.flush({ ...req.request.body, id: 'trip-new' });
      const compiled = await render(fixture);

      expect(compiled.textContent).toContain(ROUTE_SHOWN);
      expect(fixture.componentInstance.tripForm.getRawValue()).toEqual({
        ...VALID_VALUES,
        cep: '',
      });
      // Viagem já criada: não dá para publicar a mesma de novo enquanto a tela troca.
      expect(publishButton(compiled)?.disabled).toBe(true);
    });

    it('should publish a trip that the search of US07 finds for anyone (CA4)', async () => {
      stubNavigation();
      const fixture = await readyToPublish();

      await clickPublish(fixture);
      const req = httpMock.expectOne(TRIPS_URL);
      const published = { ...req.request.body, id: 'trip-new' };
      req.flush(published);
      await render(fixture);

      let found: TripSearchResult[] = [];
      TestBed.inject(TripService)
        .search({ placeId: 'place-centro', direction: 'to-campus', date: VALID_VALUES.date })
        .subscribe((results) => (found = results));
      httpMock.expectOne(PLACE_URL).flush(PLACES[1]);
      httpMock.expectOne(`${TRIPS_URL}?direction=to-campus`).flush([published]);
      // Viagem recém-publicada: nenhuma reserva confirmada desconta vaga.
      httpMock
        .expectOne('http://localhost:3000/reservations?tripId:in=trip-new&status=confirmed')
        .flush([]);

      expect(found.map((trip) => trip.id)).toEqual(['trip-new']);
      expect(found[0].isNearby).toBe(true);
    });

    it('should disable "Publicar" while sending and ignore repeated clicks (CA7)', async () => {
      stubNavigation();
      const fixture = await readyToPublish();

      let compiled = await clickPublish(fixture);
      expect(publishButton(compiled)?.disabled).toBe(true);

      compiled = await clickPublish(fixture);
      compiled.querySelector('form')?.dispatchEvent(new Event('submit'));
      await render(fixture);

      const req = httpMock.expectOne(TRIPS_URL);
      req.flush({ ...req.request.body, id: 'trip-new' });
    });

    it('should show the publish message, keep the fields and allow a new try when publishing fails (CA7)', async () => {
      const navigate = stubNavigation();
      const fixture = await readyToPublish();

      await clickPublish(fixture);
      httpMock.expectOne(TRIPS_URL).error(new ProgressEvent('error'));
      let compiled = await render(fixture);

      expect(compiled.querySelector('form [role="alert"]')?.textContent).toContain(
        PUBLISH_FAILED_MESSAGE,
      );
      expect(fixture.componentInstance.tripForm.getRawValue()).toEqual({
        ...VALID_VALUES,
        cep: '',
      });
      expect(compiled.textContent).toContain(ROUTE_SHOWN);
      expect(publishButton(compiled)?.disabled).toBe(false);
      expect(navigate).not.toHaveBeenCalled();

      compiled = await clickPublish(fixture);
      const retry = httpMock.expectOne(TRIPS_URL);
      expect(compiled.textContent).not.toContain(PUBLISH_FAILED_MESSAGE);
      retry.flush({ ...retry.request.body, id: 'trip-new' });
      await render(fixture);

      expect(navigate).toHaveBeenCalledWith('/trips/trip-new', { state: { published: true } });
    });

    it('should not send and show the field message when the departure is no longer in the future (CA5)', async () => {
      const fixture = await readyToPublish();
      vi.useFakeTimers({ toFake: ['Date'] });
      try {
        // O formulário ficou aberto até depois do horário escolhido.
        vi.setSystemTime(new Date(`${VALID_VALUES.date}T08:00`));

        const compiled = await clickPublish(fixture);

        httpMock.expectNone(TRIPS_URL);
        expect(compiled.textContent).toContain(PAST_DEPARTURE_MESSAGE);
        expect(publishButton(compiled)?.disabled).toBe(true);
      } finally {
        vi.useRealTimers();
      }
    });

    it('should report an unexpected publish defect to the ErrorHandler without breaking the screen', async () => {
      const navigate = stubNavigation();
      const handleError = vi
        .spyOn(TestBed.inject(ErrorHandler), 'handleError')
        .mockImplementation(() => undefined);
      const defect = new Error('defeito interno');
      vi.spyOn(TestBed.inject(TripService), 'publishTrip').mockReturnValue(
        throwError(() => defect),
      );
      const fixture = await readyToPublish();

      const compiled = await clickPublish(fixture);

      expect(handleError).toHaveBeenCalledWith(defect);
      expect(compiled.textContent).not.toContain(PUBLISH_FAILED_MESSAGE);
      expect(compiled.querySelector('form [role="alert"]')?.textContent).toContain(
        UNEXPECTED_PUBLISH_ERROR_MESSAGE,
      );
      expect(compiled.querySelector('form')).toBeTruthy();
      expect(publishButton(compiled)?.disabled).toBe(false);
      expect(navigate).not.toHaveBeenCalled();
    });

    it('should use the text of the spec for the publish defect, with a small action to take', () => {
      expect(UNEXPECTED_PUBLISH_ERROR_MESSAGE).toBe(
        'Algo deu errado ao publicar a viagem. Confira os dados e toque em "Publicar" de novo.',
      );
    });
  });

  describe('publishing a recurring schedule (CA1, CA7, CA8)', () => {
    const PLACE_URL = 'http://localhost:3000/places/place-centro';
    const CAMPUS_URL = 'http://localhost:3000/places/place-utfpr';
    const ROUTE_SHOWN = 'Rota calculada';

    const PUBLISHED: PublishedSchedule = {
      scheduleId: 'schedule-server-1',
      tripCount: 27,
      firstDate: '2099-01-19',
      endDate: '2099-07-13',
    };

    function failed(scheduleId: string | null): SchedulePublishError {
      return {
        code: 'SCHEDULE_PUBLISH_FAILED',
        message: SCHEDULE_PUBLISH_FAILED_MESSAGE,
        scheduleId,
      };
    }

    /** "Recorrente (Semestre)" às segundas, 07:30, a partir de amanhã, com a rota calculada. */
    async function recurringReadyToPublish(): Promise<ComponentFixture<TripFormPage>> {
      const fixture = await setup(VEHICLES);
      const page = fixture.componentInstance;
      page.tripForm.patchValue(VALID_VALUES);
      page.scheduleForm.patchValue({ frequency: 'weekly', weekdays: [1] });
      await render(fixture);
      formButton(fixture.nativeElement as HTMLElement, 'Calcular rota')?.click();
      await render(fixture);
      httpMock.expectOne(PLACE_URL).flush(PLACES[1]);
      httpMock.expectOne(CAMPUS_URL).flush(PLACES[0]);
      const compiled = await render(fixture);
      expect(publishButton(compiled)?.disabled).toBe(false);
      return fixture;
    }

    async function clickPublish(fixture: ComponentFixture<TripFormPage>): Promise<HTMLElement> {
      publishButton(fixture.nativeElement as HTMLElement)?.click();
      return render(fixture);
    }

    function spyPublishSchedule() {
      return vi.spyOn(TestBed.inject(TripService), 'publishSchedule');
    }

    function stubNavigation(): ReturnType<typeof vi.spyOn> {
      return vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    }

    const EXPECTED_INPUT = {
      vehicleId: 'vehicle-1',
      direction: 'to-campus',
      meetingAddress: {
        street: 'Rua XV de Novembro',
        number: '100',
        neighborhood: 'Centro',
        city: 'Guarapuava',
      },
      route: expect.any(Array),
      offeredSeats: 3,
      startDate: VALID_VALUES.date,
      timesByDay: { 1: '07:30' },
    };

    it('should publish the schedule with publishSchedule, not as a one-off trip (CA1)', async () => {
      stubNavigation();
      const publishSchedule = spyPublishSchedule().mockReturnValue(of(PUBLISHED));
      const publishTrip = vi.spyOn(TestBed.inject(TripService), 'publishTrip');
      const fixture = await recurringReadyToPublish();

      const compiled = await clickPublish(fixture);

      expect(publishSchedule).toHaveBeenCalledTimes(1);
      expect(publishSchedule).toHaveBeenCalledWith(EXPECTED_INPUT, null);
      expect(publishTrip).not.toHaveBeenCalled();
      // Programação já publicada: não dá para publicar de novo enquanto a tela troca.
      expect(publishButton(compiled)?.disabled).toBe(true);
    });

    it('should open the search of US07 filled with the first occurrence and the summary in the state (CA4)', async () => {
      const navigate = stubNavigation();
      spyPublishSchedule().mockReturnValue(of(PUBLISHED));
      const fixture = await recurringReadyToPublish();

      await clickPublish(fixture);

      // A busca abre com a busca lembrada: ponto, sentido e data da primeira ocorrência.
      expect(TestBed.inject(TripSearchStore).lastSearch()).toEqual({
        placeId: 'place-centro',
        direction: 'to-campus',
        date: '2099-01-19',
        placeName: 'Praça Cleve',
      });
      // A busca mostra "Programação publicada: ..." só para quem chega por aqui.
      expect(navigate).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledWith('/trips', {
        state: { scheduleSummary: { count: 27, until: '2099-07-13' } },
      });
    });

    it('should not create any trip when the person leaves the screen before publishing the schedule (CA9)', async () => {
      const fixture = await recurringReadyToPublish();

      fixture.destroy();

      httpMock.expectNone((request) => request.method === 'POST');
    });

    it('should not publish when the schedule is invalid, with the same condition that disables "Publicar" (CA6)', async () => {
      const publishSchedule = spyPublishSchedule();
      const fixture = await recurringReadyToPublish();
      fixture.componentInstance.scheduleForm.controls.weekdays.setValue([]);
      let compiled = await render(fixture);
      expect(publishButton(compiled)?.disabled).toBe(true);

      compiled.querySelector('form')?.dispatchEvent(new Event('submit'));
      compiled = await render(fixture);

      expect(publishSchedule).not.toHaveBeenCalled();
      expect(compiled.textContent).toContain('Escolha pelo menos um dia da semana.');
    });

    it('should disable "Publicar" while sending and ignore repeated clicks (CA7)', async () => {
      stubNavigation();
      const sending = new Subject<PublishedSchedule>();
      const publishSchedule = spyPublishSchedule().mockReturnValue(sending);
      const fixture = await recurringReadyToPublish();

      let compiled = await clickPublish(fixture);
      expect(publishButton(compiled)?.disabled).toBe(true);

      compiled = await clickPublish(fixture);
      compiled.querySelector('form')?.dispatchEvent(new Event('submit'));
      await render(fixture);

      expect(publishSchedule).toHaveBeenCalledTimes(1);
      sending.next(PUBLISHED);
      sending.complete();
    });

    it('should show the schedule publish message, keep the fields and allow a new try when publishing fails (CA7)', async () => {
      const navigate = stubNavigation();
      spyPublishSchedule().mockReturnValue(throwError(() => failed(null)));
      const fixture = await recurringReadyToPublish();
      const page = fixture.componentInstance;

      const compiled = await clickPublish(fixture);

      expect(compiled.querySelector('form [role="alert"]')?.textContent).toContain(
        'Não foi possível publicar a programação. Nenhuma viagem foi criada. Verifique sua conexão e toque em "Publicar" de novo.',
      );
      expect(page.tripForm.getRawValue()).toEqual({ ...VALID_VALUES, cep: '' });
      expect(page.scheduleForm.controls.frequency.value).toBe('weekly');
      expect(page.scheduleForm.controls.weekdays.value).toEqual([1]);
      expect(compiled.textContent).toContain(ROUTE_SHOWN);
      expect(publishButton(compiled)?.disabled).toBe(false);
      expect(navigate).not.toHaveBeenCalled();
    });

    it('should try again with the schedule id kept by the server after a failure (CA8)', async () => {
      stubNavigation();
      const publishSchedule = spyPublishSchedule()
        .mockReturnValueOnce(throwError(() => failed('schedule-server-1')))
        .mockReturnValueOnce(of(PUBLISHED));
      const fixture = await recurringReadyToPublish();

      await clickPublish(fixture);
      const compiled = await clickPublish(fixture);

      expect(publishSchedule).toHaveBeenNthCalledWith(1, EXPECTED_INPUT, null);
      expect(publishSchedule).toHaveBeenNthCalledWith(2, EXPECTED_INPUT, 'schedule-server-1');
      expect(compiled.querySelector('form [role="alert"]')).toBeNull();
    });

    it('should forget the schedule id once the undo deleted the schedule (CA8)', async () => {
      stubNavigation();
      const publishSchedule = spyPublishSchedule()
        .mockReturnValueOnce(throwError(() => failed('schedule-server-1')))
        .mockReturnValueOnce(throwError(() => failed(null)))
        .mockReturnValueOnce(of(PUBLISHED));
      const fixture = await recurringReadyToPublish();

      await clickPublish(fixture);
      await clickPublish(fixture);
      await clickPublish(fixture);

      expect(publishSchedule.mock.calls.map((call) => call[1])).toEqual([
        null,
        'schedule-server-1',
        null,
      ]);
    });

    it('should report an unexpected schedule defect to the ErrorHandler with the generic message, keeping the saved id', async () => {
      const navigate = stubNavigation();
      const handleError = vi
        .spyOn(TestBed.inject(ErrorHandler), 'handleError')
        .mockImplementation(() => undefined);
      const defect = new Error('defeito interno');
      const publishSchedule = spyPublishSchedule()
        .mockReturnValueOnce(throwError(() => failed('schedule-server-1')))
        .mockReturnValueOnce(throwError(() => defect))
        .mockReturnValueOnce(of(PUBLISHED));
      const fixture = await recurringReadyToPublish();

      await clickPublish(fixture);
      const compiled = await clickPublish(fixture);

      expect(handleError).toHaveBeenCalledWith(defect);
      expect(compiled.textContent).not.toContain(SCHEDULE_PUBLISH_FAILED_MESSAGE);
      expect(compiled.querySelector('form [role="alert"]')?.textContent).toContain(
        UNEXPECTED_SCHEDULE_PUBLISH_ERROR_MESSAGE,
      );
      expect(compiled.querySelector('form')).toBeTruthy();
      expect(publishButton(compiled)?.disabled).toBe(false);
      expect(navigate).not.toHaveBeenCalled();

      await clickPublish(fixture);
      expect(publishSchedule).toHaveBeenNthCalledWith(3, EXPECTED_INPUT, 'schedule-server-1');
    });

    it('should use the text of the spec for the schedule publish defect', () => {
      expect(UNEXPECTED_SCHEDULE_PUBLISH_ERROR_MESSAGE).toBe(
        'Algo deu errado ao publicar a programação. Confira os dados e toque em "Publicar" de novo.',
      );
    });
  });
});
