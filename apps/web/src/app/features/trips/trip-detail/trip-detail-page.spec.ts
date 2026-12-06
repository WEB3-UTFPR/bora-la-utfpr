import { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PUBLISHED_MESSAGE, TripDetailPage } from './trip-detail-page';
import { tripsRoutes } from '../trips.routes';
import { TripSearchStore } from '../../../core/trips/trip-search.store';

/*
 * O builder do Angular roda o Vitest com `isolate: false`: os arquivos de teste
 * compartilham o cache de módulos e o `TripRouteMap` fica ligado ao mock de
 * `leaflet` do primeiro arquivo que o carregar. Por isso este mock é único e
 * guardado em `globalThis` (mesma chave em trip-route-map.spec.ts e
 * trip-detail-page.spec.ts), para a ordem dos arquivos não mudar o resultado.
 */
const leafletMock = vi.hoisted(() => {
  const registry = globalThis as Record<symbol, unknown>;
  const key = Symbol.for('bora-la-utfpr/leaflet-mock');
  if (!registry[key]) {
    const mapInstance = { fitBounds: vi.fn(), remove: vi.fn() };
    const layer: { addTo: ReturnType<typeof vi.fn> } = { addTo: vi.fn(() => layer) };
    const line: { addTo: ReturnType<typeof vi.fn>; getBounds: ReturnType<typeof vi.fn> } = {
      addTo: vi.fn(() => line),
      getBounds: vi.fn(() => 'route-bounds'),
    };
    registry[key] = {
      mapInstance,
      layer,
      line,
      map: vi.fn(() => mapInstance),
      tileLayer: vi.fn(() => layer),
      polyline: vi.fn(() => line),
    };
  }
  return registry[key] as {
    mapInstance: { fitBounds: ReturnType<typeof vi.fn>; remove: ReturnType<typeof vi.fn> };
    layer: { addTo: ReturnType<typeof vi.fn> };
    line: { addTo: ReturnType<typeof vi.fn>; getBounds: ReturnType<typeof vi.fn> };
    map: ReturnType<typeof vi.fn>;
    tileLayer: ReturnType<typeof vi.fn>;
    polyline: ReturnType<typeof vi.fn>;
  };
});

vi.mock('leaflet', () => ({
  map: leafletMock.map,
  tileLayer: leafletMock.tileLayer,
  polyline: leafletMock.polyline,
}));

const MAP_WAITING_MESSAGE = 'Carregando o mapa do trajeto...';
const MAP_FAILED_MESSAGE =
  'Não foi possível carregar o mapa. As informações da viagem continuam disponíveis.';
const UNAVAILABLE_MESSAGE = 'Esta carona não está mais disponível.';
const SEARCH_FAILED_MESSAGE =
  'Não foi possível buscar as caronas agora. Verifique sua conexão e tente novamente.';

function localIso(year: number, monthIndex: number, day: number, hour: number, minute = 0): string {
  return new Date(year, monthIndex, day, hour, minute).toISOString();
}

const TRIP_RECORD = {
  id: 'trip-1',
  driverId: 'user-demo-2',
  vehicleId: 'vehicle-other-user',
  licensePlate: 'XYZ9K88',
  color: 'Branco',
  direction: 'to-campus',
  origin: 'Centro, Guarapuava',
  destination: 'UTFPR Campus Guarapuava',
  route: [
    [-25.3935, -51.4562],
    [-25.3874, -51.4932],
  ],
  departureAt: localIso(2099, 0, 15, 7, 30),
  offeredSeats: 3,
  status: 'scheduled',
};

describe('TripDetailPage', () => {
  let httpMock: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    localStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2099, 0, 15, 6, 0));

    TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [
        provideRouter([{ path: 'trips', children: tripsRoutes }], withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
    localStorage.clear();
  });

  /** Consulta das reservas confirmadas que o detalhe faz depois de `/trips/<id>`: nenhuma. */
  function answerNoConfirmedReservations(): void {
    httpMock
      .expectOne('http://localhost:3000/reservations?tripId=trip-1&status=confirmed')
      .flush([]);
  }

  async function openTrip(): Promise<TripDetailPage> {
    const page = await harness.navigateByUrl('/trips/trip-1', TripDetailPage);
    harness.detectChanges();
    return page;
  }

  async function settle(): Promise<HTMLElement> {
    harness.detectChanges();
    await harness.fixture.whenStable();
    return harness.routeNativeElement as HTMLElement;
  }

  function findButton(root: HTMLElement, text: string): HTMLButtonElement | undefined {
    return Array.from(root.querySelectorAll('button')).find((button) =>
      button.textContent?.includes(text),
    );
  }

  describe('success message after publishing (US05)', () => {
    it('should show "Viagem publicada!" when the person arrives from publishing the trip', async () => {
      await TestBed.inject(Router).navigateByUrl('/trips/trip-1', { state: { published: true } });
      harness.detectChanges();
      httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
      answerNoConfirmedReservations();
      const root = await settle();

      const status = Array.from(root.querySelectorAll('[role="status"]')).find((element) =>
        element.textContent?.includes(PUBLISHED_MESSAGE),
      );
      expect(status).toBeTruthy();
      expect(root.textContent).toContain('Centro, Guarapuava');
      expect(PUBLISHED_MESSAGE).toBe('Viagem publicada!');
    });

    it('should not show the success message when the detail is opened from the search', async () => {
      await openTrip();
      httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
      answerNoConfirmedReservations();
      const root = await settle();

      expect(root.textContent).toContain('Centro, Guarapuava');
      expect(root.textContent).not.toContain(PUBLISHED_MESSAGE);
    });
  });

  it('should receive the tripId from the URL through the input() (ID16, ID17)', async () => {
    const page = await openTrip();

    expect(page.tripId()).toBe('trip-1');
    httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
    answerNoConfirmedReservations();
  });

  it('should show origin, destination, date, departure time and available seats, without plate or color (CA4)', async () => {
    await openTrip();
    httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
    answerNoConfirmedReservations();
    const root = await settle();

    const text = root.textContent ?? '';
    expect(text).toContain('Centro, Guarapuava');
    expect(text).toContain('UTFPR Campus Guarapuava');
    expect(text).toContain('15/01/2099');
    expect(text).toContain('07:30');
    expect(text).toContain('3 vagas disponíveis');
    expect(text).not.toContain('XYZ9K88');
    expect(text).not.toContain('Branco');
    expect(text).not.toContain(UNAVAILABLE_MESSAGE);
    expect(root.querySelector('[role="alert"]')).toBeNull();
  });

  it('should show the unavailable message with a link back to the search for a cancelled trip (CA5)', async () => {
    await openTrip();
    httpMock
      .expectOne('http://localhost:3000/trips/trip-1')
      .flush({ ...TRIP_RECORD, status: 'cancelled' });
    const root = await settle();

    expect(root.textContent).toContain(UNAVAILABLE_MESSAGE);
    expect(root.textContent).not.toContain('Centro, Guarapuava');
    expect(findButton(root, 'Tentar novamente')).toBeUndefined();
    const back = Array.from(root.querySelectorAll('a')).find((link) =>
      link.textContent?.includes('Voltar para a busca'),
    ) as HTMLAnchorElement;
    expect(back).toBeTruthy();
    expect(back.getAttribute('href')).toBe('/trips');
  });

  it('should show the unavailable message when the trip does not exist (CA5)', async () => {
    await openTrip();
    httpMock
      .expectOne('http://localhost:3000/trips/trip-1')
      .flush('Not Found', { status: 404, statusText: 'Not Found' });
    const root = await settle();

    expect(root.textContent).toContain(UNAVAILABLE_MESSAGE);
    expect(root.textContent).not.toContain(SEARCH_FAILED_MESSAGE);
  });

  it('should show the failure message with "Tentar novamente" that loads the trip again (CA7)', async () => {
    await openTrip();
    httpMock.expectOne('http://localhost:3000/trips/trip-1').error(new ProgressEvent('error'));
    const root = await settle();

    const alert = root.querySelector('[role="alert"]') as HTMLElement;
    expect(alert).toBeTruthy();
    expect(alert.textContent).toContain(SEARCH_FAILED_MESSAGE);
    expect(root.textContent).not.toContain(UNAVAILABLE_MESSAGE);

    const retry = findButton(root, 'Tentar novamente') as HTMLButtonElement;
    expect(retry).toBeTruthy();
    retry.click();
    await settle();

    httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
    answerNoConfirmedReservations();
    await settle();

    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(root.textContent).toContain('Centro, Guarapuava');
  });

  it('should go back to /trips with the results of the search kept in the store (CA9)', async () => {
    TestBed.inject(TripSearchStore).lastSearch.set({
      placeId: 'place-centro',
      direction: 'to-campus',
      date: '2099-01-15',
    });
    await openTrip();
    httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
    answerNoConfirmedReservations();
    const detail = await settle();

    const back = Array.from(detail.querySelectorAll('a')).find((link) =>
      link.textContent?.includes('Voltar para a busca'),
    ) as HTMLAnchorElement;
    back.click();
    await settle();
    expect(TestBed.inject(Router).url).toBe('/trips');

    httpMock
      .expectOne('http://localhost:3000/places')
      .flush([{ id: 'place-centro', name: 'Centro', lat: -25.3935, lng: -51.4562 }]);
    httpMock
      .expectOne('http://localhost:3000/places/place-centro')
      .flush({ id: 'place-centro', name: 'Centro', lat: -25.3935, lng: -51.4562 });
    httpMock.expectOne('http://localhost:3000/trips?direction=to-campus').flush([TRIP_RECORD]);
    httpMock
      .expectOne('http://localhost:3000/reservations?tripId:in=trip-1&status=confirmed')
      .flush([]);
    const search = await settle();

    const results = search.querySelectorAll('.trip-result');
    expect(results.length).toBe(1);
    expect(results[0].textContent).toContain('Centro, Guarapuava');
    expect((search.querySelector('#trip-search-date') as HTMLInputElement).value).toBe(
      '2099-01-15',
    );
  });

  function backLink(root: HTMLElement): HTMLAnchorElement | undefined {
    return Array.from(root.querySelectorAll('a')).find((link) =>
      link.textContent?.includes('Voltar para a busca'),
    );
  }

  it('should name the remembered place in the link back to the search, read from the store (ID15)', async () => {
    TestBed.inject(TripSearchStore).lastSearch.set({
      placeId: 'place-centro',
      direction: 'to-campus',
      date: '2099-01-15',
      placeName: 'Centro',
    });
    await openTrip();
    httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
    answerNoConfirmedReservations();
    const root = await settle();

    const back = backLink(root) as HTMLAnchorElement;
    expect(back.textContent?.trim()).toBe('Voltar para a busca em Centro');
    expect(back.getAttribute('href')).toBe('/trips');
  });

  it('should keep the plain "Voltar para a busca" link when there is no remembered search', async () => {
    await openTrip();
    httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
    answerNoConfirmedReservations();
    const root = await settle();

    const back = backLink(root) as HTMLAnchorElement;
    expect(back.textContent?.trim()).toBe('Voltar para a busca');
    expect(back.getAttribute('href')).toBe('/trips');
  });

  it('should keep the plain link when the remembered search has no place name (old saved value)', async () => {
    TestBed.inject(TripSearchStore).lastSearch.set({
      placeId: 'place-centro',
      direction: 'to-campus',
      date: '2099-01-15',
    });
    await openTrip();
    httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
    answerNoConfirmedReservations();
    const root = await settle();

    expect(backLink(root)?.textContent?.trim()).toBe('Voltar para a busca');
  });

  describe('route map loaded on demand (CA10)', () => {
    async function openLoadedTrip(): Promise<HTMLElement> {
      await openTrip();
      httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
      answerNoConfirmedReservations();
      return settle();
    }

    function expectTripInfoVisible(root: HTMLElement): void {
      const text = root.textContent ?? '';
      expect(text).toContain('Centro, Guarapuava');
      expect(text).toContain('UTFPR Campus Guarapuava');
      expect(text).toContain('07:30');
      expect(text).toContain('3 vagas disponíveis');
    }

    it('should show the waiting text before the map is loaded, with the trip info visible', async () => {
      const root = await openLoadedTrip();

      expect(root.textContent).toContain(MAP_WAITING_MESSAGE);
      expect(root.querySelector('app-trip-route-map')).toBeNull();
      expectTripInfoVisible(root);
    });

    it('should show the waiting text while the map is loading, with the trip info visible', async () => {
      const root = await openLoadedTrip();
      const [mapBlock] = await harness.fixture.getDeferBlocks();

      await mapBlock.render(DeferBlockState.Loading);

      expect(root.textContent).toContain(MAP_WAITING_MESSAGE);
      expect(root.querySelector('app-trip-route-map')).toBeNull();
      expectTripInfoVisible(root);
    });

    it('should show the route map once the deferred block is released, with the trip info visible', async () => {
      const root = await openLoadedTrip();
      const [mapBlock] = await harness.fixture.getDeferBlocks();

      await mapBlock.render(DeferBlockState.Complete);

      expect(root.querySelector('app-trip-route-map')).toBeTruthy();
      expect(root.textContent).not.toContain(MAP_WAITING_MESSAGE);
      expect(root.textContent).not.toContain(MAP_FAILED_MESSAGE);
      expectTripInfoVisible(root);
    });

    it('should show the map unavailable message when the map fails to load, with the trip info visible', async () => {
      const root = await openLoadedTrip();
      const [mapBlock] = await harness.fixture.getDeferBlocks();

      await mapBlock.render(DeferBlockState.Error);

      expect(root.textContent).toContain(MAP_FAILED_MESSAGE);
      expect(root.querySelector('app-trip-route-map')).toBeNull();
      expectTripInfoVisible(root);
    });
  });
});
