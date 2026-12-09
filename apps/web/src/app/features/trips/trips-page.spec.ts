import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Component, ErrorHandler } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TripsPage } from './trips-page';
import { TripService } from '../../core/trips/trip.service';
import { throwError } from 'rxjs';
import { Place } from '../../core/trips/trip.model';
import { TripSearchForm } from './trip-search-form/trip-search-form';
import { LAST_TRIP_SEARCH_KEY, TripSearchStore } from '../../core/trips/trip-search.store';
import { RouterTestingHarness } from '@angular/router/testing';
import { firstValueFrom, Observable, of } from 'rxjs';
import { AuthService, ResendResult } from '../../core/auth/auth';
import { MockAuthAccount, User } from '../../core/auth/auth.model';
import { MockAuthData } from '../../core/auth/mock-auth-data';
import { provideFakeSupabase, supabaseUser } from '../../core/auth/testing/supabase-client.stub';

const EMPTY_SEARCH_MESSAGE =
  'Nenhuma carona encontrada para esse local, sentido e data. Tente outra data ou outro local.';
const SEARCH_FAILED_MESSAGE =
  'Não foi possível buscar as caronas agora. Verifique sua conexão e tente novamente.';
const PLACES_FAILED_MESSAGE =
  'Não foi possível carregar os locais agora. Verifique sua conexão e tente novamente.';
const PLACE_UNAVAILABLE_MESSAGE =
  'O local escolhido não está mais disponível. Escolha outro local.';
const UNEXPECTED_ERROR_MESSAGE = 'Algo deu errado ao buscar as caronas. Tente novamente.';

const PLACES: Place[] = [
  { id: 'place-centro', name: 'Centro', lat: -25.3935, lng: -51.4562 },
  { id: 'place-utfpr', name: 'UTFPR Campus Guarapuava', lat: -25.3874, lng: -51.4932 },
];

function localIso(year: number, monthIndex: number, day: number, hour: number, minute = 0): string {
  return new Date(year, monthIndex, day, hour, minute).toISOString();
}

@Component({ template: '' })
class TripDetailStub {}

describe('TripsPage', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2099, 0, 15, 6, 0));

    await TestBed.configureTestingModule({
      imports: [TripsPage],
      providers: [
        provideRouter([
          { path: 'trips', component: TripsPage },
          { path: 'trips/:tripId', component: TripDetailStub },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideFakeSupabase(() => []),
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
    localStorage.clear();
    // A sessão que o Supabase de mentira guarda ao entrar sem "Lembrar de mim".
    sessionStorage.clear();
  });

  /** Consulta das reservas confirmadas que a busca faz depois de `/trips`: nenhuma, vagas intactas. */
  function answerNoConfirmedReservations(...tripIds: string[]): void {
    httpMock
      .expectOne(
        `http://localhost:3000/reservations?tripId:in=${tripIds.join(',')}&status=confirmed`,
      )
      .flush([]);
  }

  it('should offer the reference places and default the date to today', async () => {
    const fixture = TestBed.createComponent(TripsPage);
    fixture.detectChanges();
    httpMock.expectOne('http://localhost:3000/places').flush(PLACES);
    fixture.detectChanges();
    await fixture.whenStable();

    const page = fixture.componentInstance;
    expect(page.date()).toBe('2099-01-15');
    expect(page.direction()).toBe('to-campus');
    expect((fixture.nativeElement as HTMLElement).querySelector('form')).toBeTruthy();
  });

  it('should search and list origin, destination, departure time and available seats of each result (CA1)', async () => {
    const fixture = TestBed.createComponent(TripsPage);
    fixture.detectChanges();
    httpMock.expectOne('http://localhost:3000/places').flush(PLACES);
    fixture.detectChanges();
    await fixture.whenStable();

    const page = fixture.componentInstance;
    page.placeId.set('place-centro');
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    (compiled.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    httpMock.expectOne('http://localhost:3000/places/place-centro').flush(PLACES[0]);
    httpMock.expectOne('http://localhost:3000/trips?direction=to-campus').flush([
      {
        id: 'trip-1',
        driverId: 'user-demo-1',
        vehicleId: 'vehicle-1',
        direction: 'to-campus',
        origin: 'Centro, Guarapuava',
        destination: 'UTFPR Campus Guarapuava',
        route: [[-25.3935, -51.4562]],
        departureAt: localIso(2099, 0, 15, 7, 30),
        offeredSeats: 3,
        status: 'scheduled',
      },
      {
        id: 'trip-2',
        driverId: 'user-demo-2',
        vehicleId: 'vehicle-other-user',
        direction: 'to-campus',
        origin: 'Trianon, Guarapuava',
        destination: 'UTFPR Campus Guarapuava',
        route: [[-25.37, -51.464]],
        departureAt: localIso(2099, 0, 15, 13, 5),
        offeredSeats: 1,
        status: 'scheduled',
      },
      {
        id: 'trip-full',
        driverId: 'user-demo-2',
        vehicleId: 'vehicle-other-user',
        direction: 'to-campus',
        origin: 'Lotada, Guarapuava',
        destination: 'UTFPR Campus Guarapuava',
        route: [[-25.37, -51.464]],
        departureAt: localIso(2099, 0, 15, 9, 0),
        offeredSeats: 0,
        status: 'scheduled',
      },
    ]);
    answerNoConfirmedReservations('trip-1', 'trip-2');
    fixture.detectChanges();
    await fixture.whenStable();

    const items = Array.from(compiled.querySelectorAll('.trip-result'));
    expect(items.length).toBe(2);

    expect(items[0].textContent).toContain('Centro, Guarapuava');
    expect(items[0].textContent).toContain('UTFPR Campus Guarapuava');
    expect(items[0].textContent).toContain('07:30');
    expect(items[0].textContent).toContain('3 vagas');

    expect(items[1].textContent).toContain('Trianon, Guarapuava');
    expect(items[1].textContent).toContain('13:05');
    expect(items[1].textContent).toContain('1 vaga');
    expect(items[1].textContent).not.toContain('1 vagas');

    expect(compiled.textContent).not.toContain('Lotada, Guarapuava');
  });

  it('should take me to /trips/<id> when I tap a result (CA4)', async () => {
    const fixture = TestBed.createComponent(TripsPage);
    fixture.detectChanges();
    httpMock.expectOne('http://localhost:3000/places').flush(PLACES);
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.placeId.set('place-centro');
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    (compiled.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    httpMock.expectOne('http://localhost:3000/places/place-centro').flush(PLACES[0]);
    httpMock.expectOne('http://localhost:3000/trips?direction=to-campus').flush([
      {
        id: 'trip-1',
        driverId: 'user-demo-1',
        vehicleId: 'vehicle-1',
        direction: 'to-campus',
        origin: 'Centro, Guarapuava',
        destination: 'UTFPR Campus Guarapuava',
        route: [[-25.3935, -51.4562]],
        departureAt: localIso(2099, 0, 15, 7, 30),
        offeredSeats: 3,
        status: 'scheduled',
      },
    ]);
    answerNoConfirmedReservations('trip-1');
    fixture.detectChanges();
    await fixture.whenStable();

    const link = compiled.querySelector('.trip-result a') as HTMLAnchorElement;
    expect(link).toBeTruthy();
    expect(link.getAttribute('href')).toBe('/trips/trip-1');
    link.click();
    await fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/trips/trip-1');
  });

  it('should mark trips passing up to 100 m with "Passa perto de você" and list them first (CA3)', async () => {
    const fixture = TestBed.createComponent(TripsPage);
    fixture.detectChanges();
    httpMock.expectOne('http://localhost:3000/places').flush(PLACES);
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.placeId.set('place-centro');
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    (compiled.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const record = {
      driverId: 'user-demo-2',
      vehicleId: 'vehicle-other-user',
      direction: 'to-campus',
      destination: 'UTFPR Campus Guarapuava',
      departureAt: localIso(2099, 0, 15, 7, 30),
      offeredSeats: 2,
      status: 'scheduled',
    };
    httpMock.expectOne('http://localhost:3000/places/place-centro').flush(PLACES[0]);
    httpMock.expectOne('http://localhost:3000/trips?direction=to-campus').flush([
      {
        ...record,
        id: 'trip-far',
        origin: 'Trianon, Guarapuava',
        route: [
          [-25.37, -51.464],
          [-25.3745, -51.476],
        ],
      },
      {
        ...record,
        id: 'trip-near',
        origin: 'Centro, Guarapuava',
        route: [
          [-25.3935, -51.4562],
          [-25.3874, -51.4932],
        ],
      },
    ]);
    answerNoConfirmedReservations('trip-far', 'trip-near');
    fixture.detectChanges();
    await fixture.whenStable();

    const items = Array.from(compiled.querySelectorAll('.trip-result'));
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('Centro, Guarapuava');
    expect(items[0].textContent).toContain('Passa perto de você');
    // O selo é lido antes da rota (#43): a ordem do DOM é a de leitura.
    const nearText = items[0].textContent ?? '';
    expect(nearText.indexOf('Passa perto de você')).toBeLessThan(
      nearText.indexOf('Centro, Guarapuava'),
    );
    expect(items[1].textContent).toContain('Trianon, Guarapuava');
    expect(items[1].textContent).not.toContain('Passa perto de você');
  });

  /** Abre a tela, carrega os locais e preenche Centro, volta e dia 20. */
  async function openFilledPage(): Promise<ComponentFixture<TripsPage>> {
    const fixture = TestBed.createComponent(TripsPage);
    fixture.detectChanges();
    httpMock.expectOne('http://localhost:3000/places').flush(PLACES);
    fixture.detectChanges();
    await fixture.whenStable();

    const page = fixture.componentInstance;
    page.placeId.set('place-centro');
    page.direction.set('from-campus');
    page.date.set('2099-01-20');
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  }

  async function submitSearch(fixture: ComponentFixture<TripsPage>): Promise<void> {
    const compiled = fixture.nativeElement as HTMLElement;
    (compiled.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function formValue(fixture: ComponentFixture<TripsPage>): unknown {
    const form = fixture.debugElement.query(By.directive(TripSearchForm))
      .componentInstance as TripSearchForm;
    return form.searchForm.getRawValue();
  }

  const FILLED = { placeId: 'place-centro', direction: 'from-campus', date: '2099-01-20' };

  it('should show the empty search message and keep the form filled when nothing matches (CA6)', async () => {
    const fixture = await openFilledPage();
    await submitSearch(fixture);

    httpMock.expectOne('http://localhost:3000/places/place-centro').flush(PLACES[0]);
    httpMock.expectOne('http://localhost:3000/trips?direction=from-campus').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain(EMPTY_SEARCH_MESSAGE);
    expect(compiled.querySelectorAll('.trip-result').length).toBe(0);
    expect(formValue(fixture)).toEqual(FILLED);
    expect((compiled.querySelector('#trip-search-date') as HTMLInputElement).value).toBe(
      '2099-01-20',
    );
  });

  it('should show the failure message with "Tentar novamente", keep the form and redo the same search (CA7)', async () => {
    const fixture = await openFilledPage();
    await submitSearch(fixture);

    const pendingTrips = httpMock.expectOne('http://localhost:3000/trips?direction=from-campus');
    httpMock
      .expectOne('http://localhost:3000/places/place-centro')
      .error(new ProgressEvent('error'));
    expect(pendingTrips.cancelled).toBe(true);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const alert = compiled.querySelector('[role="alert"]') as HTMLElement;
    expect(alert).toBeTruthy();
    expect(alert.textContent).toContain(SEARCH_FAILED_MESSAGE);
    expect(compiled.textContent).not.toContain(EMPTY_SEARCH_MESSAGE);
    expect(formValue(fixture)).toEqual(FILLED);

    const retry = Array.from(compiled.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Tentar novamente'),
    ) as HTMLButtonElement;
    expect(retry).toBeTruthy();
    retry.click();
    fixture.detectChanges();
    await fixture.whenStable();

    httpMock.expectOne('http://localhost:3000/places/place-centro').flush(PLACES[0]);
    httpMock.expectOne('http://localhost:3000/trips?direction=from-campus').flush([
      {
        id: 'trip-back',
        driverId: 'user-demo-2',
        vehicleId: 'vehicle-other-user',
        direction: 'from-campus',
        origin: 'UTFPR Campus Guarapuava',
        destination: 'Centro, Guarapuava',
        route: [[-25.3935, -51.4562]],
        departureAt: localIso(2099, 0, 20, 18, 0),
        offeredSeats: 2,
        status: 'scheduled',
      },
    ]);
    answerNoConfirmedReservations('trip-back');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(compiled.querySelector('[role="alert"]')).toBeNull();
    expect(compiled.querySelectorAll('.trip-result').length).toBe(1);
    expect(formValue(fixture)).toEqual(FILLED);
  });

  it('should not break when the places fail to load, and retry loading them (CA7)', async () => {
    const fixture = TestBed.createComponent(TripsPage);
    fixture.detectChanges();
    httpMock.expectOne('http://localhost:3000/places').error(new ProgressEvent('error'));
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('form')).toBeTruthy();
    expect((compiled.querySelector('[role="alert"]') as HTMLElement).textContent).toContain(
      PLACES_FAILED_MESSAGE,
    );

    const retry = Array.from(compiled.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Tentar novamente'),
    ) as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();
    await fixture.whenStable();

    httpMock.expectOne('http://localhost:3000/places').flush(PLACES);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(compiled.querySelector('[role="alert"]')).toBeNull();
  });

  it('should tell me the chosen place is no longer available, without offering a useless retry', async () => {
    const fixture = await openFilledPage();
    await submitSearch(fixture);

    httpMock.expectOne('http://localhost:3000/trips?direction=from-campus').flush([]);
    httpMock
      .expectOne('http://localhost:3000/places/place-centro')
      .flush('Not Found', { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const alert = compiled.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain(PLACE_UNAVAILABLE_MESSAGE);
    expect(alert.textContent).not.toContain(SEARCH_FAILED_MESSAGE);
    expect(alert.textContent).not.toContain('Tentar novamente');
    expect(formValue(fixture)).toEqual(FILLED);
  });

  it('should not break on an unexpected (non-HTTP) error: shows a generic message and reports the original error', async () => {
    const handleError = vi
      .spyOn(TestBed.inject(ErrorHandler), 'handleError')
      .mockImplementation(() => undefined);
    const fixture = await openFilledPage();
    await submitSearch(fixture);

    httpMock.expectOne('http://localhost:3000/places/place-centro').flush(PLACES[0]);
    // Registro malformado: sem rota, o cálculo de distância lança TypeError.
    httpMock.expectOne('http://localhost:3000/trips?direction=from-campus').flush([
      {
        id: 'trip-broken',
        direction: 'from-campus',
        origin: 'UTFPR Campus Guarapuava',
        destination: 'Centro, Guarapuava',
        route: null,
        departureAt: localIso(2099, 0, 20, 18, 0),
        offeredSeats: 2,
        status: 'scheduled',
      },
    ]);
    answerNoConfirmedReservations('trip-broken');
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const alert = compiled.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain(UNEXPECTED_ERROR_MESSAGE);
    expect(alert.textContent).not.toContain(SEARCH_FAILED_MESSAGE);
    expect(alert.textContent).toContain('Tentar novamente');
    expect(handleError).toHaveBeenCalledWith(expect.any(TypeError));
    expect(formValue(fixture)).toEqual(FILLED);
  });

  it('should not break on an unexpected (non-HTTP) error while loading the places', async () => {
    const handleError = vi
      .spyOn(TestBed.inject(ErrorHandler), 'handleError')
      .mockImplementation(() => undefined);
    const defect = new TypeError('defeito');
    vi.spyOn(TestBed.inject(TripService), 'getPlaces').mockReturnValue(throwError(() => defect));

    const fixture = TestBed.createComponent(TripsPage);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('form')).toBeTruthy();
    const alert = compiled.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Algo deu errado ao carregar os locais. Tente novamente.');
    expect(alert.textContent).not.toContain(PLACES_FAILED_MESSAGE);
    expect(handleError).toHaveBeenCalledWith(defect);
  });

  it('should discard a search response that arrives after leaving the screen', async () => {
    const fixture = await openFilledPage();
    await submitSearch(fixture);

    const placeReq = httpMock.expectOne('http://localhost:3000/places/place-centro');
    const tripsReq = httpMock.expectOne('http://localhost:3000/trips?direction=from-campus');

    fixture.destroy();

    expect(placeReq.cancelled).toBe(true);
    expect(tripsReq.cancelled).toBe(true);
  });

  describe('remembered search (CA9)', () => {
    it('should not remember a search that was filled but never submitted', async () => {
      const fixture = await openFilledPage();
      TestBed.tick();

      expect(TestBed.inject(TripSearchStore).lastSearch()).toBeNull();
      expect(localStorage.getItem(LAST_TRIP_SEARCH_KEY)).toBeNull();
      fixture.destroy();
    });

    it('should remember the search, with the chosen place name, once it is submitted', async () => {
      const fixture = await openFilledPage();
      await submitSearch(fixture);
      httpMock.expectOne('http://localhost:3000/places/place-centro').flush(PLACES[0]);
      httpMock.expectOne('http://localhost:3000/trips?direction=from-campus').flush([]);
      TestBed.tick();

      const remembered = { ...FILLED, placeName: 'Centro' };
      expect(TestBed.inject(TripSearchStore).lastSearch()).toEqual(remembered);
      expect(JSON.parse(localStorage.getItem(LAST_TRIP_SEARCH_KEY) ?? 'null')).toEqual(remembered);
    });

    it('should open filled with the last search and show its results again', async () => {
      TestBed.inject(TripSearchStore).lastSearch.set({
        placeId: 'place-centro',
        direction: 'from-campus',
        date: '2099-01-20',
      });

      const fixture = TestBed.createComponent(TripsPage);
      fixture.detectChanges();
      httpMock.expectOne('http://localhost:3000/places').flush(PLACES);
      httpMock.expectOne('http://localhost:3000/places/place-centro').flush(PLACES[0]);
      httpMock.expectOne('http://localhost:3000/trips?direction=from-campus').flush([
        {
          id: 'trip-back',
          driverId: 'user-demo-2',
          vehicleId: 'vehicle-other-user',
          direction: 'from-campus',
          origin: 'UTFPR Campus Guarapuava',
          destination: 'Centro, Guarapuava',
          route: [[-25.3935, -51.4562]],
          departureAt: localIso(2099, 0, 20, 18, 0),
          offeredSeats: 2,
          status: 'scheduled',
        },
      ]);
      answerNoConfirmedReservations('trip-back');
      fixture.detectChanges();
      await fixture.whenStable();

      expect(formValue(fixture)).toEqual(FILLED);
      const items = (fixture.nativeElement as HTMLElement).querySelectorAll('.trip-result');
      expect(items.length).toBe(1);
      expect(items[0].textContent).toContain('Centro, Guarapuava');
    });
  });
  describe('schedule published (US06 CA4)', () => {
    const SCHEDULE_PUBLISHED_MESSAGE = 'Programação publicada: 27 viagens até 13/07/2099.';

    /** A busca que a tela da programação deixa lembrada: a primeira ocorrência. */
    const FIRST_OCCURRENCE = {
      placeId: 'place-centro',
      direction: 'to-campus' as const,
      date: '2099-01-19',
      placeName: 'Centro',
    };

    /** Abre `/trips` pela navegação, com ou sem o `state` deixado pela publicação. */
    async function openSearch(state?: Record<string, unknown>): Promise<HTMLElement> {
      TestBed.inject(TripSearchStore).lastSearch.set(FIRST_OCCURRENCE);
      const harness = await RouterTestingHarness.create();
      await TestBed.inject(Router).navigateByUrl('/trips', state ? { state } : {});
      harness.detectChanges();
      httpMock.expectOne('http://localhost:3000/places').flush(PLACES);
      httpMock.expectOne('http://localhost:3000/places/place-centro').flush(PLACES[0]);
      httpMock.expectOne('http://localhost:3000/trips?direction=to-campus').flush([
        {
          id: 'trip-first',
          driverId: 'user-demo-1',
          vehicleId: 'vehicle-1',
          direction: 'to-campus',
          origin: 'Centro, Guarapuava',
          destination: 'UTFPR Campus Guarapuava',
          route: [[-25.3935, -51.4562]],
          departureAt: localIso(2099, 0, 19, 7, 30),
          offeredSeats: 3,
          status: 'scheduled',
          recurringScheduleId: 'schedule-server-1',
        },
      ]);
      answerNoConfirmedReservations('trip-first');
      harness.detectChanges();
      await harness.fixture.whenStable();
      return harness.routeNativeElement as HTMLElement;
    }

    it('should show "Programação publicada: N viagens até DD/MM/AAAA." with the first occurrence when arriving from publishing', async () => {
      const root = await openSearch({ scheduleSummary: { count: 27, until: '2099-07-13' } });

      const status = Array.from(root.querySelectorAll('[role="status"]')).find((element) =>
        element.textContent?.includes(SCHEDULE_PUBLISHED_MESSAGE),
      );
      expect(status).toBeTruthy();
      const items = root.querySelectorAll('.trip-result');
      expect(items.length).toBe(1);
      expect(items[0].textContent).toContain('Saída às 07:30');
    });

    it('should use the singular "1 viagem" when the schedule has a single trip', async () => {
      const root = await openSearch({ scheduleSummary: { count: 1, until: '2099-01-19' } });

      const status = root.querySelector('[role="status"]');
      expect(status?.textContent).toContain('Programação publicada: 1 viagem até 19/01/2099.');
      expect(status?.textContent).not.toContain('1 viagens');
    });

    it('should not show the schedule message when the search is opened any other way', async () => {
      const root = await openSearch();

      expect(root.textContent).not.toContain('Programação publicada');
      expect(root.querySelectorAll('.trip-result').length).toBe(1);
    });
  });

  describe('signed out (US02 CA4)', () => {
    const SIGNED_OUT_MESSAGE = 'Você saiu da sua conta.';

    /** Abre `/trips` pela navegação, com ou sem o `state` deixado por "Sair". */
    async function openSearch(state?: Record<string, unknown>): Promise<HTMLElement> {
      const harness = await RouterTestingHarness.create();
      await TestBed.inject(Router).navigateByUrl('/trips', state ? { state } : {});
      harness.detectChanges();
      httpMock.expectOne('http://localhost:3000/places').flush(PLACES);
      harness.detectChanges();
      await harness.fixture.whenStable();
      return harness.routeNativeElement as HTMLElement;
    }

    it('should show "Você saiu da sua conta." when arriving from "Sair"', async () => {
      const root = await openSearch({ signedOut: true });

      const status = Array.from(root.querySelectorAll('[role="status"]')).find((element) =>
        element.textContent?.includes(SIGNED_OUT_MESSAGE),
      );
      expect(status).toBeTruthy();
    });

    it('should show the message when "Sair" is chosen while already on the search', async () => {
      const harness = await RouterTestingHarness.create('/trips');
      httpMock.expectOne('http://localhost:3000/places').flush(PLACES);
      harness.detectChanges();
      const root = harness.routeNativeElement as HTMLElement;
      expect(root.textContent).not.toContain(SIGNED_OUT_MESSAGE);

      await TestBed.inject(Router).navigate(['/trips'], {
        state: { signedOut: true },
        onSameUrlNavigation: 'reload',
      });
      harness.detectChanges();
      await harness.fixture.whenStable();

      expect(harness.routeNativeElement).toBe(root);
      expect(root.textContent).toContain(SIGNED_OUT_MESSAGE);
    });

    it('should not show the signed-out message when the search is opened any other way', async () => {
      const root = await openSearch();

      expect(root.textContent).not.toContain(SIGNED_OUT_MESSAGE);
    });
  });
  describe('pending or blocked account notices (US02 CA6)', () => {
    const PENDING_MESSAGE =
      'Confirme seu e-mail para solicitar ou oferecer caronas. Enquanto isso, você pode consultar viagens.';

    interface AuthState {
      isSignedIn?: boolean;
      emailConfirmed?: boolean;
      blockedUntil?: string | null;
      resend?: () => Observable<ResendResult>;
    }

    const PASSWORD = 'demo1234';

    /**
     * Usa o `AuthService` de verdade (só o Supabase e os dados simulados são dublê), para que
     * o aviso exibido seja o que o serviço monta, e não uma cópia da tela.
     */
    async function provideAuthState(state: AuthState): Promise<{
      authService: AuthService;
      resendConfirmation: ReturnType<typeof vi.fn>;
    }> {
      const account: MockAuthAccount = {
        id: 'auth-1',
        email: 'ana@exemplo.com',
        emailConfirmedAt: state.emailConfirmed === false ? null : '2099-01-01T10:00:00.000Z',
        confirmationLinks: [],
        lastMessage: null,
        registrationId: 'registration-1',
        blockedUntil: state.blockedUntil ?? null,
      };
      const supabaseAccount = {
        user: supabaseUser({
          id: account.id,
          email: account.email,
          email_confirmed_at: account.emailConfirmedAt ?? undefined,
        }),
        password: PASSWORD,
      };
      const user: User = {
        id: 'user-1',
        firstName: 'Ana',
        lastName: 'Souza',
        authUserId: account.id,
        recoveryStreak: 0,
        infractionCount: 0,
        blockCount: 0,
      };
      // O módulo do `beforeEach` já foi instanciado; refaz o mesmo, trocando só os dublês.
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [TripsPage],
        providers: [
          provideRouter([{ path: 'trips', component: TripsPage }]),
          provideHttpClient(),
          provideHttpClientTesting(),
          provideFakeSupabase(() => [supabaseAccount]),
          {
            provide: MockAuthData,
            useValue: { findUserByAuthUserId: vi.fn(() => of(user)) },
          },
        ],
      });
      httpMock = TestBed.inject(HttpTestingController);
      const authService = TestBed.inject(AuthService);
      if (state.isSignedIn ?? true) {
        await firstValueFrom(
          authService.signIn({ email: account.email, password: PASSWORD, rememberMe: false }),
        );
        if (account.blockedUntil) {
          // O bloqueio (RN18) ainda não tem fonte real: para contas do Supabase ele vem vazio
          // (TODO #14). Para provar o aviso da conta bloqueada, o teste o põe na conta conectada.
          const blockedUntil = account.blockedUntil;
          authService.currentAccount.update((current) => current && { ...current, blockedUntil });
        }
      }
      const resendConfirmation = vi
        .spyOn(authService, 'resendConfirmation')
        .mockImplementation(state.resend ?? (() => of<ResendResult>({ status: 'sent', account })));
      return { authService, resendConfirmation };
    }

    async function openPage(): Promise<{
      root: HTMLElement;
      fixture: ComponentFixture<TripsPage>;
    }> {
      const fixture = TestBed.createComponent(TripsPage);
      fixture.detectChanges();
      httpMock.expectOne('http://localhost:3000/places').flush(PLACES);
      fixture.detectChanges();
      await fixture.whenStable();
      return { root: fixture.nativeElement as HTMLElement, fixture };
    }

    function resendButton(root: HTMLElement): HTMLButtonElement | undefined {
      return Array.from(root.querySelectorAll('button')).find(
        (button) => button.textContent?.trim() === 'Reenviar link de confirmação',
      );
    }

    it('should show the pending e-mail notice with "Reenviar link de confirmação" (RN03)', async () => {
      await provideAuthState({ emailConfirmed: false });
      const { root } = await openPage();

      const notice = Array.from(root.querySelectorAll('[role="status"]')).find((element) =>
        element.textContent?.includes(PENDING_MESSAGE),
      );
      expect(notice).toBeTruthy();
      expect(resendButton(root)).toBeTruthy();
    });

    it('should resend the confirmation link of US01 and say it was sent', async () => {
      const { resendConfirmation } = await provideAuthState({ emailConfirmed: false });
      const { root, fixture } = await openPage();

      resendButton(root)?.click();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(resendConfirmation).toHaveBeenCalledOnce();
      expect(resendConfirmation).toHaveBeenCalledWith();
      expect(root.textContent).toContain('Novo link de confirmação enviado.');
    });

    it('should show the resend failure message and let me try again', async () => {
      const failure = 'Não foi possível reenviar o link de confirmação. Tente novamente.';
      await provideAuthState({
        emailConfirmed: false,
        resend: () => throwError(() => ({ code: 'DELIVERY_FAILED', message: failure })),
      });
      const { root, fixture } = await openPage();

      resendButton(root)?.click();
      fixture.detectChanges();
      await fixture.whenStable();

      const alert = Array.from(root.querySelectorAll('[role="alert"]')).find((element) =>
        element.textContent?.includes(failure),
      );
      expect(alert).toBeTruthy();
      expect(resendButton(root)?.disabled).toBe(false);
    });

    it('should show the blocked notice with the end of the block as DD/MM/AAAA HH:mm (RN18)', async () => {
      const { authService } = await provideAuthState({
        blockedUntil: localIso(2099, 1, 1, 13, 30),
      });
      const { root } = await openPage();

      // O texto vem do serviço (o mesmo motivo de "Oferecer carona"), não de uma cópia na tela.
      expect(authService.accountNotice()?.message).toBe(authService.permissions().offerRide.reason);

      const notice = Array.from(root.querySelectorAll('[role="status"]')).find((element) =>
        element.textContent?.includes(
          'Sua conta está suspensa até 01/02/2099 13:30. Enquanto isso, você só pode consultar viagens.',
        ),
      );
      expect(notice).toBeTruthy();
      expect(root.textContent).not.toContain(PENDING_MESSAGE);
      expect(resendButton(root)).toBeUndefined();
    });

    it('should show only the blocked notice when the account is both pending and blocked', async () => {
      await provideAuthState({ emailConfirmed: false, blockedUntil: localIso(2099, 1, 1, 13, 30) });
      const { root } = await openPage();

      expect(root.textContent).toContain('Sua conta está suspensa até 01/02/2099 13:30.');
      expect(root.textContent).not.toContain(PENDING_MESSAGE);
    });

    it('should not show any notice to a confirmed, unblocked person or to who has not signed in', async () => {
      await provideAuthState({ isSignedIn: false, emailConfirmed: false });
      const { root } = await openPage();

      expect(root.textContent).not.toContain(PENDING_MESSAGE);
      expect(root.textContent).not.toContain('Sua conta está suspensa');
      expect(resendButton(root)).toBeUndefined();
    });
  });
});
