import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { throwError } from 'rxjs';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import {
  OFFERED_TRIPS_FAILED_MESSAGE,
  PLACE_UNAVAILABLE_MESSAGE,
  PLACES_FAILED_MESSAGE,
  PUBLISH_FAILED_MESSAGE,
  SCHEDULE_PUBLISH_FAILED_MESSAGE,
  SCHEDULE_PUBLISH_LEFTOVER_MESSAGE,
  SEARCH_FAILED_MESSAGE,
  isTripServiceError,
  toLocalDateKey,
  TRIP_UNAVAILABLE_MESSAGE,
  TripService,
} from './trip.service';
import {
  OfferedTrip,
  Place,
  PublicTrip,
  PublishedSchedule,
  PublishScheduleInput,
  PublishTripInput,
  TripSearchResult,
  TripServiceError,
} from './trip.model';
import { API_BASE_URL } from '../api/api-base-url';
import { signal } from '@angular/core';
import { AuthService } from '../auth/auth';
import { User } from '../auth/auth.model';
import { buildOccurrences, Occurrence } from './recurrence';
import { Reservation } from '../rides/ride.model';

function localIso(year: number, monthIndex: number, day: number, hour: number, minute = 0): string {
  return new Date(year, monthIndex, day, hour, minute).toISOString();
}

const CENTRO: Place = { id: 'place-centro', name: 'Centro', lat: -25.3935, lng: -51.4562 };

/** Um grau de latitude mede cerca de 111,2 km. */
const METERS_PER_LATITUDE_DEGREE = 111_195;

/** Rota reta, no sentido leste-oeste, passando `meters` ao norte do Centro. */
function routeNorthOfCentro(meters: number): [number, number][] {
  const lat = CENTRO.lat + meters / METERS_PER_LATITUDE_DEGREE;
  return [
    [lat, CENTRO.lng + 0.01],
    [lat, CENTRO.lng - 0.01],
  ];
}

const baseRecord = {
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
  offeredSeats: 3,
  status: 'scheduled',
};

/** Perfil da sessão nos testes: de propósito, não é a antiga pessoa fixa `user-demo-1` (US02 CA1). */
const SESSION_USER: User = {
  id: 'user-session-7',
  firstName: 'Bia',
  lastName: 'Lima',
  authUserId: 'auth-session-7',
  recoveryStreak: 0,
  infractionCount: 0,
  blockCount: 0,
};

const RESERVATIONS_URL = 'http://localhost:3000/reservations';

/** Reservas confirmadas de uma viagem, como a coleção `reservations` do json-server as devolve. */
function confirmedReservations(tripId: string, count: number): Reservation[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `reservation-${tripId}-${index}`,
    rideRequestId: `request-${tripId}-${index}`,
    tripId,
    passengerId: `user-passenger-${index}`,
    confirmedAt: localIso(2099, 0, 14, 10, 0),
    status: 'confirmed' as const,
    attendanceConfirmedAt: null,
    participated: null,
  }));
}

describe('TripService', () => {
  let service: TripService;
  let httpMock: HttpTestingController;
  // Sessão simulada: só o que o serviço lê do AuthService.
  const currentUser = signal<User | null>(null);
  const isSignedIn = signal(false);

  function signOut(): void {
    currentUser.set(null);
    isSignedIn.set(false);
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2099, 0, 15, 6, 0));
    currentUser.set(SESSION_USER);
    isSignedIn.set(true);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { currentUser, isSignedIn } },
      ],
    });

    service = TestBed.inject(TripService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
  });

  /** Responde a consulta única das reservas confirmadas das viagens candidatas da busca (RN27). */
  function answerSearchReservations(tripIds: string[], reservations: Reservation[] = []): void {
    const req = httpMock.expectOne(
      `${RESERVATIONS_URL}?tripId:in=${tripIds.join(',')}&status=confirmed`,
    );
    expect(req.request.method).toBe('GET');
    req.flush(reservations);
  }

  it('should load the reference places from GET /places', () => {
    const places: Place[] = [
      { id: 'place-centro', name: 'Centro', lat: -25.3935, lng: -51.4562 },
      { id: 'place-utfpr', name: 'UTFPR Campus Guarapuava', lat: -25.3874, lng: -51.4932 },
    ];
    let received: Place[] = [];

    service.getPlaces().subscribe((items) => (received = items));
    const req = httpMock.expectOne('http://localhost:3000/places');
    expect(req.request.method).toBe('GET');
    req.flush(places);

    expect(received).toEqual(places);
  });

  it('should query trips by direction and return only available trips of the chosen day (CA1, CA5)', () => {
    let received: TripSearchResult[] = [];

    service
      .search({ placeId: 'place-centro', direction: 'to-campus', date: '2099-01-15' })
      .subscribe((trips) => (received = trips));

    httpMock.expectOne('http://localhost:3000/places/place-centro').flush(CENTRO);
    const req = httpMock.expectOne('http://localhost:3000/trips?direction=to-campus');
    expect(req.request.method).toBe('GET');
    req.flush([
      { ...baseRecord, id: 'trip-ok', departureAt: localIso(2099, 0, 15, 7, 30) },
      { ...baseRecord, id: 'trip-late-ok', departureAt: localIso(2099, 0, 15, 23, 30) },
      { ...baseRecord, id: 'trip-other-day', departureAt: localIso(2099, 0, 16, 7, 30) },
      { ...baseRecord, id: 'trip-day-before', departureAt: localIso(2099, 0, 14, 23, 30) },
      {
        ...baseRecord,
        id: 'trip-full',
        departureAt: localIso(2099, 0, 15, 8, 0),
        offeredSeats: 0,
      },
      {
        ...baseRecord,
        id: 'trip-cancelled',
        departureAt: localIso(2099, 0, 15, 8, 0),
        status: 'cancelled',
      },
      { ...baseRecord, id: 'trip-past', departureAt: localIso(2099, 0, 15, 5, 30) },
      {
        ...baseRecord,
        id: 'trip-wrong-direction',
        direction: 'from-campus',
        departureAt: localIso(2099, 0, 15, 9, 0),
      },
    ]);
    answerSearchReservations(['trip-ok', 'trip-late-ok']);

    expect(received.map((trip) => trip.id)).toEqual(['trip-ok', 'trip-late-ok']);
  });

  it('should expose only public fields, without vehicleId, license plate or color (CA5, RN28)', () => {
    let received: TripSearchResult[] = [];

    service
      .search({ placeId: 'place-centro', direction: 'to-campus', date: '2099-01-15' })
      .subscribe((trips) => (received = trips));

    const departureAt = localIso(2099, 0, 15, 7, 30);
    httpMock.expectOne('http://localhost:3000/places/place-centro').flush(CENTRO);
    httpMock
      .expectOne('http://localhost:3000/trips?direction=to-campus')
      .flush([{ ...baseRecord, id: 'trip-ok', departureAt }]);
    answerSearchReservations(['trip-ok']);

    expect(received).toEqual([
      {
        id: 'trip-ok',
        direction: 'to-campus',
        origin: 'Centro, Guarapuava',
        destination: 'UTFPR Campus Guarapuava',
        departureAt,
        availableSeats: 3,
        route: baseRecord.route,
        isOwnTrip: false,
        isRecurring: false,
        distanceMeters: 0,
        isNearby: true,
      },
    ]);
    const exposed = received[0] as unknown as Record<string, unknown>;
    expect(exposed['vehicleId']).toBeUndefined();
    expect(exposed['licensePlate']).toBeUndefined();
    expect(exposed['color']).toBeUndefined();
    expect(exposed['driverId']).toBeUndefined();
  });

  it('should request the from-campus direction when searching the way back', () => {
    service
      .search({ placeId: 'place-centro', direction: 'from-campus', date: '2099-01-15' })
      .subscribe();

    httpMock.expectOne('http://localhost:3000/places/place-centro').flush(CENTRO);
    httpMock.expectOne('http://localhost:3000/trips?direction=from-campus').flush([]);
    // Nenhuma viagem candidata: não há vagas a descontar.
    httpMock.expectNone((req) => req.url.startsWith(RESERVATIONS_URL));
  });

  it('should list trips passing up to 100 m first as nearby, then the others by increasing distance (CA3)', () => {
    let received: TripSearchResult[] = [];

    service
      .search({ placeId: 'place-centro', direction: 'to-campus', date: '2099-01-15' })
      .subscribe((trips) => (received = trips));

    const departureAt = localIso(2099, 0, 15, 7, 30);
    httpMock.expectOne('http://localhost:3000/places/place-centro').flush(CENTRO);
    httpMock.expectOne('http://localhost:3000/trips?direction=to-campus').flush([
      { ...baseRecord, id: 'trip-2km', departureAt, route: routeNorthOfCentro(2000) },
      { ...baseRecord, id: 'trip-99m', departureAt, route: routeNorthOfCentro(99) },
      { ...baseRecord, id: 'trip-500m', departureAt, route: routeNorthOfCentro(500) },
      { ...baseRecord, id: 'trip-102m', departureAt, route: routeNorthOfCentro(102) },
      { ...baseRecord, id: 'trip-on-route', departureAt, route: routeNorthOfCentro(0) },
      { ...baseRecord, id: 'trip-50m', departureAt, route: routeNorthOfCentro(50) },
    ]);
    answerSearchReservations([
      'trip-2km',
      'trip-99m',
      'trip-500m',
      'trip-102m',
      'trip-on-route',
      'trip-50m',
    ]);

    expect(received.map((trip) => trip.id)).toEqual([
      'trip-on-route',
      'trip-50m',
      'trip-99m',
      'trip-102m',
      'trip-500m',
      'trip-2km',
    ]);
    expect(received.map((trip) => trip.isNearby)).toEqual([true, true, true, false, false, false]);
    expect(received[3].distanceMeters).toBeGreaterThan(100);
    expect(Math.round(received[4].distanceMeters)).toBe(500);
  });

  it('should measure the distance from the drop-off place on the way back (CA2)', () => {
    let received: TripSearchResult[] = [];

    service
      .search({ placeId: 'place-centro', direction: 'from-campus', date: '2099-01-15' })
      .subscribe((trips) => (received = trips));

    const departureAt = localIso(2099, 0, 15, 18, 0);
    const back = { ...baseRecord, direction: 'from-campus', departureAt };
    httpMock.expectOne('http://localhost:3000/places/place-centro').flush(CENTRO);
    httpMock.expectOne('http://localhost:3000/trips?direction=from-campus').flush([
      { ...back, id: 'trip-back-far', route: routeNorthOfCentro(800) },
      { ...back, id: 'trip-back-near', route: [...routeNorthOfCentro(30)].reverse() },
    ]);
    answerSearchReservations(['trip-back-far', 'trip-back-near']);

    expect(received.map((trip) => [trip.id, trip.isNearby])).toEqual([
      ['trip-back-near', true],
      ['trip-back-far', false],
    ]);
  });

  it('should normalize a network failure while searching into NETWORK_ERROR (CA7)', () => {
    let error: TripServiceError | undefined;

    service
      .search({ placeId: 'place-centro', direction: 'to-campus', date: '2099-01-15' })
      .subscribe({ error: (err: TripServiceError) => (error = err) });

    const tripsReq = httpMock.expectOne('http://localhost:3000/trips?direction=to-campus');
    httpMock
      .expectOne('http://localhost:3000/places/place-centro')
      .error(new ProgressEvent('error'));

    expect(error).toEqual({ code: 'NETWORK_ERROR', message: SEARCH_FAILED_MESSAGE });
    expect(tripsReq.cancelled).toBe(true);
    expect(SEARCH_FAILED_MESSAGE).toBe(
      'Não foi possível buscar as caronas agora. Verifique sua conexão e tente novamente.',
    );
  });

  it('should normalize a server failure on GET /trips into NETWORK_ERROR (CA7)', () => {
    let error: TripServiceError | undefined;

    service
      .search({ placeId: 'place-centro', direction: 'to-campus', date: '2099-01-15' })
      .subscribe({ error: (err: TripServiceError) => (error = err) });

    httpMock.expectOne('http://localhost:3000/places/place-centro').flush(CENTRO);
    httpMock
      .expectOne('http://localhost:3000/trips?direction=to-campus')
      .flush('Internal Server Error', { status: 500, statusText: 'Internal Server Error' });

    expect(error).toEqual({ code: 'NETWORK_ERROR', message: SEARCH_FAILED_MESSAGE });
  });

  it('should report a chosen place that no longer exists (404) as PLACE_UNAVAILABLE, not as a connection problem', () => {
    let error: TripServiceError | undefined;

    service
      .search({ placeId: 'place-removed', direction: 'to-campus', date: '2099-01-15' })
      .subscribe({ error: (err: TripServiceError) => (error = err) });

    httpMock.expectOne('http://localhost:3000/trips?direction=to-campus').flush([]);
    httpMock
      .expectOne('http://localhost:3000/places/place-removed')
      .flush('Not Found', { status: 404, statusText: 'Not Found' });

    expect(error).toEqual({ code: 'PLACE_UNAVAILABLE', message: PLACE_UNAVAILABLE_MESSAGE });
    expect(PLACE_UNAVAILABLE_MESSAGE).toBe(
      'O local escolhido não está mais disponível. Escolha outro local.',
    );
  });

  it('should let an error that is not HTTP pass through untouched, not disguised as a connection problem', () => {
    let error: unknown;

    service
      .search({ placeId: 'place-centro', direction: 'to-campus', date: '2099-01-15' })
      .subscribe({ error: (err: unknown) => (error = err) });

    httpMock.expectOne('http://localhost:3000/places/place-centro').flush(CENTRO);
    // Registro malformado: sem rota, o cálculo de distância lança TypeError (defeito, não rede).
    httpMock
      .expectOne('http://localhost:3000/trips?direction=to-campus')
      .flush([
        { ...baseRecord, id: 'trip-broken', route: null, departureAt: localIso(2099, 0, 15, 7) },
      ]);
    answerSearchReservations(['trip-broken']);

    expect(error).toBeInstanceOf(TypeError);
  });

  it('should normalize a network failure while loading the places into NETWORK_ERROR about the places (CA7)', () => {
    let error: TripServiceError | undefined;

    service.getPlaces().subscribe({ error: (err: TripServiceError) => (error = err) });
    httpMock.expectOne('http://localhost:3000/places').error(new ProgressEvent('error'));

    expect(error).toEqual({ code: 'NETWORK_ERROR', message: PLACES_FAILED_MESSAGE });
    expect(PLACES_FAILED_MESSAGE).toBe(
      'Não foi possível carregar os locais agora. Verifique sua conexão e tente novamente.',
    );
  });

  describe('available seats in the search (CA3, RN27)', () => {
    function searchToCampus(): { trips?: TripSearchResult[]; error?: TripServiceError } {
      const outcome: { trips?: TripSearchResult[]; error?: TripServiceError } = {};
      service
        .search({ placeId: 'place-centro', direction: 'to-campus', date: '2099-01-15' })
        .subscribe({
          next: (trips) => (outcome.trips = trips),
          error: (err: TripServiceError) => (outcome.error = err),
        });
      return outcome;
    }

    it('should subtract the confirmed reservations of each trip from the offered seats, with a single GET', () => {
      const outcome = searchToCampus();
      const departureAt = localIso(2099, 0, 15, 7, 30);
      httpMock.expectOne('http://localhost:3000/places/place-centro').flush(CENTRO);
      httpMock.expectOne('http://localhost:3000/trips?direction=to-campus').flush([
        { ...baseRecord, id: 'trip-one-taken', departureAt, offeredSeats: 3 },
        { ...baseRecord, id: 'trip-free', departureAt, offeredSeats: 2 },
        { ...baseRecord, id: 'trip-two-taken', departureAt, offeredSeats: 4 },
      ]);
      answerSearchReservations(
        ['trip-one-taken', 'trip-free', 'trip-two-taken'],
        [
          ...confirmedReservations('trip-one-taken', 1),
          ...confirmedReservations('trip-two-taken', 2),
        ],
      );

      const seats = Object.fromEntries(
        (outcome.trips ?? []).map((trip) => [trip.id, trip.availableSeats]),
      );
      expect(seats).toEqual({ 'trip-one-taken': 2, 'trip-free': 2, 'trip-two-taken': 2 });
    });

    it('should not subtract pending requests: only confirmed reservations take a seat (CA1, RN08)', () => {
      const outcome = searchToCampus();
      httpMock.expectOne('http://localhost:3000/places/place-centro').flush(CENTRO);
      httpMock
        .expectOne('http://localhost:3000/trips?direction=to-campus')
        .flush([{ ...baseRecord, id: 'trip-ok', departureAt: localIso(2099, 0, 15, 7, 30) }]);
      // Pedidos pendentes vivem em `rideRequests` e não são consultados para contar vagas.
      httpMock.expectNone((req) => req.url.includes('rideRequests'));
      answerSearchReservations(['trip-ok'], []);

      expect(outcome.trips?.map((trip) => trip.availableSeats)).toEqual([3]);
    });

    it('should hide a trip whose seats are all taken by confirmed reservations (RN27)', () => {
      const outcome = searchToCampus();
      const departureAt = localIso(2099, 0, 15, 7, 30);
      httpMock.expectOne('http://localhost:3000/places/place-centro').flush(CENTRO);
      httpMock.expectOne('http://localhost:3000/trips?direction=to-campus').flush([
        { ...baseRecord, id: 'trip-full-now', departureAt, offeredSeats: 2 },
        { ...baseRecord, id: 'trip-last-seat', departureAt, offeredSeats: 2 },
      ]);
      answerSearchReservations(
        ['trip-full-now', 'trip-last-seat'],
        [
          ...confirmedReservations('trip-full-now', 2),
          ...confirmedReservations('trip-last-seat', 1),
        ],
      );

      expect(outcome.trips?.map((trip) => [trip.id, trip.availableSeats])).toEqual([
        ['trip-last-seat', 1],
      ]);
    });

    it('should normalize a failure while counting the reservations into NETWORK_ERROR (CA7 da US07)', () => {
      const outcome = searchToCampus();
      httpMock.expectOne('http://localhost:3000/places/place-centro').flush(CENTRO);
      httpMock
        .expectOne('http://localhost:3000/trips?direction=to-campus')
        .flush([{ ...baseRecord, id: 'trip-ok', departureAt: localIso(2099, 0, 15, 7, 30) }]);
      httpMock
        .expectOne(`${RESERVATIONS_URL}?tripId:in=trip-ok&status=confirmed`)
        .flush('Internal Server Error', { status: 500, statusText: 'Internal Server Error' });

      expect(outcome.trips).toBeUndefined();
      expect(outcome.error).toEqual({ code: 'NETWORK_ERROR', message: SEARCH_FAILED_MESSAGE });
    });

    it('should encode the trip ids in the reservations filter', () => {
      searchToCampus();
      httpMock.expectOne('http://localhost:3000/places/place-centro').flush(CENTRO);
      httpMock
        .expectOne('http://localhost:3000/trips?direction=to-campus')
        .flush([{ ...baseRecord, id: 'trip/1', departureAt: localIso(2099, 0, 15, 7, 30) }]);
      answerSearchReservations(['trip%2F1']);
    });

    it('should mark in the search the trips driven by the person of the session (US08 CA11)', () => {
      const outcome = searchToCampus();
      const departureAt = localIso(2099, 0, 15, 7, 30);
      httpMock.expectOne('http://localhost:3000/places/place-centro').flush(CENTRO);
      httpMock.expectOne('http://localhost:3000/trips?direction=to-campus').flush([
        { ...baseRecord, id: 'trip-mine', driverId: SESSION_USER.id, departureAt },
        { ...baseRecord, id: 'trip-other', departureAt },
      ]);
      answerSearchReservations(['trip-mine', 'trip-other']);

      expect(outcome.trips?.map((trip) => [trip.id, trip.isOwnTrip])).toEqual([
        ['trip-mine', true],
        ['trip-other', false],
      ]);
    });
  });

  describe('getPublicTrip', () => {
    const UNAVAILABLE: TripServiceError = {
      code: 'TRIP_UNAVAILABLE',
      message: 'Esta carona não está mais disponível.',
    };

    function fetchTrip(id: string): { trip?: PublicTrip; error?: TripServiceError } {
      const outcome: { trip?: PublicTrip; error?: TripServiceError } = {};
      service.getPublicTrip(id).subscribe({
        next: (trip) => (outcome.trip = trip),
        error: (err: TripServiceError) => (outcome.error = err),
      });
      return outcome;
    }

    /** Responde a consulta única das reservas confirmadas da viagem aberta no detalhe (CA3). */
    function answerTripReservations(encodedTripId: string, reservations: Reservation[]): void {
      const req = httpMock.expectOne(
        `${RESERVATIONS_URL}?tripId=${encodedTripId}&status=confirmed`,
      );
      expect(req.request.method).toBe('GET');
      req.flush(reservations);
    }

    it('should load an available trip from GET /trips/:id with only public fields (CA4, RN28)', () => {
      const departureAt = localIso(2099, 0, 15, 7, 30);
      const outcome = fetchTrip('trip-1');

      const req = httpMock.expectOne('http://localhost:3000/trips/trip-1');
      expect(req.request.method).toBe('GET');
      req.flush({ ...baseRecord, id: 'trip-1', departureAt });
      answerTripReservations('trip-1', []);

      expect(outcome.error).toBeUndefined();
      expect(outcome.trip).toEqual({
        id: 'trip-1',
        direction: 'to-campus',
        origin: 'Centro, Guarapuava',
        destination: 'UTFPR Campus Guarapuava',
        departureAt,
        availableSeats: 3,
        route: baseRecord.route,
        isOwnTrip: false,
        isRecurring: false,
      });
      const exposed = outcome.trip as unknown as Record<string, unknown>;
      expect(exposed['vehicleId']).toBeUndefined();
      expect(exposed['licensePlate']).toBeUndefined();
      expect(exposed['color']).toBeUndefined();
      expect(exposed['driverId']).toBeUndefined();
    });

    it('should encode the trip id in the URL', () => {
      fetchTrip('trip/1');
      httpMock.expectOne('http://localhost:3000/trips/trip%2F1').flush({
        ...baseRecord,
        id: 'trip/1',
        departureAt: localIso(2099, 0, 15, 7, 30),
      });
      answerTripReservations('trip%2F1', []);
    });

    it.each([
      ['cancelled', { status: 'cancelled', departureAt: localIso(2099, 0, 15, 7, 30) }],
      ['full', { offeredSeats: 0, departureAt: localIso(2099, 0, 15, 7, 30) }],
      ['already departed', { departureAt: localIso(2099, 0, 15, 5, 30) }],
    ])('should report a %s trip as unavailable (CA5)', (_label, override) => {
      const outcome = fetchTrip('trip-1');
      httpMock
        .expectOne('http://localhost:3000/trips/trip-1')
        .flush({ ...baseRecord, id: 'trip-1', ...override });

      expect(outcome.trip).toBeUndefined();
      expect(outcome.error).toEqual(UNAVAILABLE);
    });

    it('should report a trip that does not exist (404) as TRIP_NOT_FOUND, not as a network failure (#36 CA7)', () => {
      const outcome = fetchTrip('trip-missing');
      httpMock
        .expectOne('http://localhost:3000/trips/trip-missing')
        .flush('Not Found', { status: 404, statusText: 'Not Found' });

      // Código próprio para o resolver mandar à 404; a mensagem continua a de indisponível (CA5).
      expect(outcome.error).toEqual({ code: 'TRIP_NOT_FOUND', message: TRIP_UNAVAILABLE_MESSAGE });
      expect(isTripServiceError(outcome.error)).toBe(true);
      expect(TRIP_UNAVAILABLE_MESSAGE).toBe('Esta carona não está mais disponível.');
    });

    it('should normalize a network failure into NETWORK_ERROR (CA7)', () => {
      const outcome = fetchTrip('trip-1');
      httpMock.expectOne('http://localhost:3000/trips/trip-1').error(new ProgressEvent('error'));

      expect(outcome.error).toEqual({ code: 'NETWORK_ERROR', message: SEARCH_FAILED_MESSAGE });
    });

    it('should normalize a server failure (500) into NETWORK_ERROR (CA7)', () => {
      const outcome = fetchTrip('trip-1');
      httpMock
        .expectOne('http://localhost:3000/trips/trip-1')
        .flush('Internal Server Error', { status: 500, statusText: 'Internal Server Error' });

      expect(outcome.error).toEqual({ code: 'NETWORK_ERROR', message: SEARCH_FAILED_MESSAGE });
    });
    it('should subtract the confirmed reservations from the offered seats in the detail (CA3)', () => {
      const outcome = fetchTrip('trip-1');
      httpMock
        .expectOne('http://localhost:3000/trips/trip-1')
        .flush({ ...baseRecord, id: 'trip-1', departureAt: localIso(2099, 0, 15, 7, 30) });
      answerTripReservations('trip-1', confirmedReservations('trip-1', 2));

      expect(outcome.error).toBeUndefined();
      expect(outcome.trip?.availableSeats).toBe(1);
    });

    it('should not subtract pending requests in the detail (CA1, RN08)', () => {
      const outcome = fetchTrip('trip-1');
      httpMock
        .expectOne('http://localhost:3000/trips/trip-1')
        .flush({ ...baseRecord, id: 'trip-1', departureAt: localIso(2099, 0, 15, 7, 30) });
      httpMock.expectNone((req) => req.url.includes('rideRequests'));
      answerTripReservations('trip-1', []);

      expect(outcome.trip?.availableSeats).toBe(3);
    });

    it('should still open a trip with every seat reserved in the detail, with 0 seats (CA3, CA10)', () => {
      const outcome = fetchTrip('trip-1');
      httpMock
        .expectOne('http://localhost:3000/trips/trip-1')
        .flush({ ...baseRecord, id: 'trip-1', departureAt: localIso(2099, 0, 15, 7, 30) });
      answerTripReservations('trip-1', confirmedReservations('trip-1', 3));

      expect(outcome.error).toBeUndefined();
      expect(outcome.trip?.id).toBe('trip-1');
      expect(outcome.trip?.availableSeats).toBe(0);
    });

    it('should not count reservations of a trip that is already unavailable', () => {
      const outcome = fetchTrip('trip-1');
      httpMock.expectOne('http://localhost:3000/trips/trip-1').flush({
        ...baseRecord,
        id: 'trip-1',
        status: 'cancelled',
        departureAt: localIso(2099, 0, 15, 7, 30),
      });
      httpMock.expectNone((req) => req.url.startsWith(RESERVATIONS_URL));

      expect(outcome.error).toEqual(UNAVAILABLE);
    });

    it('should normalize a failure while counting the reservations into NETWORK_ERROR (CA7 da US07)', () => {
      const outcome = fetchTrip('trip-1');
      httpMock
        .expectOne('http://localhost:3000/trips/trip-1')
        .flush({ ...baseRecord, id: 'trip-1', departureAt: localIso(2099, 0, 15, 7, 30) });
      httpMock
        .expectOne(`${RESERVATIONS_URL}?tripId=trip-1&status=confirmed`)
        .error(new ProgressEvent('error'));

      expect(outcome.trip).toBeUndefined();
      expect(outcome.error).toEqual({ code: 'NETWORK_ERROR', message: SEARCH_FAILED_MESSAGE });
    });

    describe('isRecurring (US11 CA4, CA5)', () => {
      function openTripWith(recurringScheduleId?: string | null): PublicTrip | undefined {
        const outcome = fetchTrip('trip-1');
        httpMock.expectOne('http://localhost:3000/trips/trip-1').flush({
          ...baseRecord,
          id: 'trip-1',
          departureAt: localIso(2099, 0, 15, 7, 30),
          ...(recurringScheduleId === undefined ? {} : { recurringScheduleId }),
        });
        answerTripReservations('trip-1', []);
        return outcome.trip;
      }

      it('should mark an occurrence of a recurring schedule, without exposing the schedule id', () => {
        const trip = openTripWith('schedule-1');

        expect(trip?.isRecurring).toBe(true);
        expect((trip as unknown as Record<string, unknown>)['recurringScheduleId']).toBeUndefined();
      });

      it.each([
        ['null', null],
        ['missing', undefined],
      ])('should not mark a one-off trip as recurring (schedule id %s)', (_label, scheduleId) => {
        expect(openTripWith(scheduleId)?.isRecurring).toBe(false);
      });
    });

    describe('isOwnTrip (US08 CA11)', () => {
      function openTripOf(driverId: string): PublicTrip | undefined {
        const outcome = fetchTrip('trip-1');
        httpMock.expectOne('http://localhost:3000/trips/trip-1').flush({
          ...baseRecord,
          id: 'trip-1',
          driverId,
          departureAt: localIso(2099, 0, 15, 7, 30),
        });
        answerTripReservations('trip-1', []);
        return outcome.trip;
      }

      it('should mark the trip as own when its driver is the person of the session, without exposing the driver id', () => {
        const trip = openTripOf(SESSION_USER.id);

        expect(trip?.isOwnTrip).toBe(true);
        expect((trip as unknown as Record<string, unknown>)['driverId']).toBeUndefined();
      });

      it('should not mark the trip as own when another person drives it', () => {
        expect(openTripOf('user-demo-2')?.isOwnTrip).toBe(false);
      });

      it('should not mark the trip as own for a visitor, without a session', () => {
        signOut();

        expect(openTripOf(SESSION_USER.id)?.isOwnTrip).toBe(false);
      });

      it('should not mark the trip as own while the profile is loaded but the session is not confirmed', () => {
        isSignedIn.set(false);

        expect(openTripOf(SESSION_USER.id)?.isOwnTrip).toBe(false);
      });
    });
  });

  describe('publishTrip', () => {
    const ROUTE: [number, number][] = [
      [-25.3935, -51.4562],
      [-25.3854, -51.4935],
    ];

    const INPUT: PublishTripInput = {
      vehicleId: 'vehicle-1',
      direction: 'to-campus',
      meetingAddress: {
        street: 'Rua XV de Novembro',
        number: '100',
        neighborhood: 'Centro',
        city: 'Guarapuava',
      },
      route: ROUTE,
      date: '2099-01-16',
      time: '07:30',
      offeredSeats: 3,
    };

    function publish(input: PublishTripInput): { trip?: PublicTrip; error?: unknown } {
      const outcome: { trip?: PublicTrip; error?: unknown } = {};
      service.publishTrip(input).subscribe({
        next: (trip) => (outcome.trip = trip),
        error: (err: unknown) => (outcome.error = err),
      });
      return outcome;
    }

    it('should POST /trips a scheduled trip of the signed-in person with the campus as destination going to UTFPR (CA4, RN06; US02 CA1)', () => {
      const outcome = publish(INPUT);

      const req = httpMock.expectOne('http://localhost:3000/trips');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        driverId: 'user-session-7',
        vehicleId: 'vehicle-1',
        direction: 'to-campus',
        origin: 'Centro, Guarapuava',
        destination: 'UTFPR Campus Guarapuava',
        meetingAddress: 'Rua XV de Novembro, 100 - Centro, Guarapuava',
        route: ROUTE,
        departureAt: localIso(2099, 0, 16, 7, 30),
        offeredSeats: 3,
        status: 'scheduled',
      });
      req.flush({ ...req.request.body, id: 'trip-new' });

      expect(outcome.error).toBeUndefined();
      expect(outcome.trip?.id).toBe('trip-new');
      expect(outcome.trip?.isOwnTrip).toBe(true);
    });

    it('should not publish without a session, with no fixed person as fallback (US02 CA1)', () => {
      signOut();

      const outcome = publish(INPUT);

      httpMock.expectNone('http://localhost:3000/trips');
      expect(outcome.trip).toBeUndefined();
      expect(outcome.error).toBeInstanceOf(Error);
    });

    it('should put the campus as origin coming back from UTFPR (RN06)', () => {
      publish({ ...INPUT, direction: 'from-campus' });

      const req = httpMock.expectOne('http://localhost:3000/trips');
      expect(req.request.body).toMatchObject({
        direction: 'from-campus',
        origin: 'UTFPR Campus Guarapuava',
        destination: 'Centro, Guarapuava',
      });
      req.flush({ ...req.request.body, id: 'trip-new' });
    });

    it.each([
      ['network failure', (req: TestRequest) => req.error(new ProgressEvent('error'))],
      [
        'server failure (500)',
        (req: TestRequest) =>
          req.flush('Internal Server Error', { status: 500, statusText: 'Internal Server Error' }),
      ],
    ])('should normalize a %s into PUBLISH_FAILED (CA7)', (_label, fail) => {
      const outcome = publish(INPUT);
      fail(httpMock.expectOne('http://localhost:3000/trips'));

      expect(outcome.trip).toBeUndefined();
      expect(outcome.error).toEqual({ code: 'PUBLISH_FAILED', message: PUBLISH_FAILED_MESSAGE });
      expect(PUBLISH_FAILED_MESSAGE).toBe(
        'Não foi possível publicar a viagem. Verifique sua conexão e tente novamente.',
      );
    });

    it('should let an error that is not HTTP pass through untouched, not disguised as PUBLISH_FAILED', () => {
      // Defeito interno que não vem da resposta: o envio falha antes de chegar à rede.
      const defect = new Error('defeito interno');
      vi.spyOn(TestBed.inject(HttpClient), 'post').mockReturnValue(throwError(() => defect));

      const outcome = publish(INPUT);

      expect(outcome.error).toBe(defect);
      expect(outcome.error).not.toEqual(expect.objectContaining({ code: 'PUBLISH_FAILED' }));
    });
  });

  describe('publishSchedule', () => {
    const SCHEDULES_URL = 'http://localhost:3000/recurringSchedules';
    const TRIPS_URL = 'http://localhost:3000/trips';
    const ROUTE: [number, number][] = [
      [-25.3935, -51.4562],
      [-25.3854, -51.4935],
    ];

    // "Agora" (beforeEach) é quinta, 15/01/2099, às 06:00; 19/01/2099 é a segunda seguinte.
    const INPUT: PublishScheduleInput = {
      vehicleId: 'vehicle-1',
      direction: 'to-campus',
      meetingAddress: {
        street: 'Rua XV de Novembro',
        number: '100',
        neighborhood: 'Centro',
        city: 'Guarapuava',
      },
      route: ROUTE,
      offeredSeats: 3,
      startDate: '2099-01-19',
      timesByDay: { 1: '07:30', 3: '18:00' },
    };

    /** As ocorrências esperadas, pela regra já provada em `recurrence.spec.ts`. */
    function occurrencesOf(input: PublishScheduleInput): Occurrence[] {
      return buildOccurrences(
        { scheduleId: '', startDate: input.startDate, timesByDay: input.timesByDay },
        new Date(),
      );
    }

    // driverId: o perfil da sessão, não uma pessoa fixa (US02 CA1).
    const TRIP_FIELDS = {
      driverId: 'user-session-7',
      vehicleId: 'vehicle-1',
      direction: 'to-campus',
      origin: 'Centro, Guarapuava',
      destination: 'UTFPR Campus Guarapuava',
      meetingAddress: 'Rua XV de Novembro, 100 - Centro, Guarapuava',
      route: ROUTE,
    };

    function publish(
      input: PublishScheduleInput,
      scheduleId?: string,
    ): { result?: PublishedSchedule; error?: unknown } {
      const outcome: { result?: PublishedSchedule; error?: unknown } = {};
      service.publishSchedule(input, scheduleId).subscribe({
        next: (result) => (outcome.result = result),
        error: (err: unknown) => (outcome.error = err),
      });
      return outcome;
    }

    /** Responde à criação da programação com o id aleatório do servidor. */
    function answerSchedule(id: string): TestRequest {
      const req = httpMock.expectOne(SCHEDULES_URL);
      expect(req.request.method).toBe('POST');
      req.flush({ ...req.request.body, id });
      return req;
    }

    /** Responde aos `POST /trips` seguintes, em ordem, com ids do servidor; devolve os corpos. */
    function answerTrips(count: number, ids: string[] = []): unknown[] {
      const bodies: unknown[] = [];
      for (let index = 0; index < count; index++) {
        const req = httpMock.expectOne({ method: 'POST', url: TRIPS_URL });
        bodies.push(req.request.body);
        req.flush({ ...req.request.body, id: ids[index] ?? `trip-server-${index}` });
      }
      return bodies;
    }

    /** O que a programação salva recebe ao ser acertada com o formulário atual (CA8). */
    function scheduleBodyOf(input: PublishScheduleInput, seats = 3): Record<string, unknown> {
      const occurrences = occurrencesOf(input);
      return {
        ...TRIP_FIELDS,
        offeredSeats: seats,
        startDate: occurrences[0].date,
        endDate: occurrences.at(-1)?.date,
        weeklyDepartureTimes: input.timesByDay,
      };
    }

    /** Viagem que sobrou de uma tentativa anterior, igual à ocorrência de hoje salvo `changes`. */
    function leftover(
      id: string,
      departureAt: string,
      changes: Record<string, unknown> = {},
    ): Record<string, unknown> {
      return {
        ...TRIP_FIELDS,
        id,
        departureAt,
        offeredSeats: 3,
        status: 'scheduled',
        recurringScheduleId: 'schedule-server-1',
        ...changes,
      };
    }

    /** Nova tentativa: responde ao GET das viagens que sobraram e devolve o PUT da programação. */
    function answerRetryStart(existing: Record<string, unknown>[]): TestRequest {
      httpMock.expectOne(`${TRIPS_URL}?recurringScheduleId=schedule-server-1`).flush(existing);
      return httpMock.expectOne({ method: 'PUT', url: `${SCHEDULES_URL}/schedule-server-1` });
    }

    function serverFailure(req: TestRequest): void {
      req.flush('Internal Server Error', { status: 500, statusText: 'Internal Server Error' });
    }

    it('should POST /recurringSchedules with the glossary fields, direction and meetingAddress (CA1)', () => {
      const occurrences = occurrencesOf(INPUT);
      publish(INPUT);

      const req = answerSchedule('schedule-server-1');
      expect(req.request.body).toEqual({
        ...TRIP_FIELDS,
        offeredSeats: 3,
        startDate: occurrences[0].date,
        endDate: occurrences.at(-1)?.date,
        weeklyDepartureTimes: { 1: '07:30', 3: '18:00' },
      });
      expect(req.request.body).not.toHaveProperty('id');

      answerTrips(occurrences.length);
    });

    it('should not publish the schedule without a session, with no fixed person as fallback (US02 CA1)', () => {
      signOut();

      const outcome = publish(INPUT);

      httpMock.expectNone(SCHEDULES_URL);
      httpMock.expectNone(TRIPS_URL);
      expect(outcome.result).toBeUndefined();
      expect(outcome.error).toBeInstanceOf(Error);
    });

    it('should POST /trips once per occurrence, each scheduled, with its own seats and the id returned by the server (CA1, CA5)', () => {
      const occurrences = occurrencesOf(INPUT);
      expect(occurrences.length).toBeGreaterThan(40);
      const outcome = publish(INPUT);
      answerSchedule('schedule-server-1');

      const bodies = answerTrips(occurrences.length);

      expect(bodies).toEqual(
        occurrences.map((occurrence) => ({
          ...TRIP_FIELDS,
          departureAt: occurrence.departureAt,
          offeredSeats: 3,
          status: 'scheduled',
          recurringScheduleId: 'schedule-server-1',
        })),
      );
      // Uma viagem separada por ocorrência: nenhuma saída se repete (CA5).
      const departures = bodies.map((body) => (body as { departureAt: string }).departureAt);
      expect(new Set(departures).size).toBe(occurrences.length);
      expect(outcome.error).toBeUndefined();
      expect(outcome.result).toEqual({
        scheduleId: 'schedule-server-1',
        tripCount: occurrences.length,
        firstDate: occurrences[0].date,
        endDate: occurrences.at(-1)?.date,
      });
    });

    it('should generate the occurrences at the moment of sending, not before', () => {
      const observable = service.publishSchedule(INPUT);
      // Entre montar o envio e enviar, a segunda 19/01 às 07:30 passou.
      vi.setSystemTime(new Date(2099, 0, 19, 8, 0));
      const occurrences = occurrencesOf(INPUT);
      expect(occurrences[0].date).toBe('2099-01-21');

      observable.subscribe();
      answerSchedule('schedule-server-1');
      const bodies = answerTrips(occurrences.length);

      expect(bodies[0]).toMatchObject({ departureAt: occurrences[0].departureAt });
    });

    it.each([
      ['network failure', (req: TestRequest) => req.error(new ProgressEvent('error'))],
      ['server failure (500)', serverFailure],
    ])(
      'should delete the trips created and then the schedule when a %s happens in the middle (CA7)',
      (_label, fail) => {
        const outcome = publish(INPUT);
        answerSchedule('schedule-server-1');
        answerTrips(2, ['trip-a', 'trip-b']);

        fail(httpMock.expectOne({ method: 'POST', url: TRIPS_URL }));

        // Viagens primeiro: apagar a programação antes anularia o vínculo delas no json-server.
        httpMock.expectOne({ method: 'DELETE', url: `${TRIPS_URL}/trip-a` }).flush({});
        httpMock.expectOne({ method: 'DELETE', url: `${TRIPS_URL}/trip-b` }).flush({});
        httpMock
          .expectOne({ method: 'DELETE', url: `${SCHEDULES_URL}/schedule-server-1` })
          .flush({});
        httpMock.expectNone({ method: 'POST', url: TRIPS_URL });

        expect(outcome.result).toBeUndefined();
        expect(outcome.error).toEqual({
          code: 'SCHEDULE_PUBLISH_FAILED',
          message: SCHEDULE_PUBLISH_FAILED_MESSAGE,
          scheduleId: null,
        });
        expect(SCHEDULE_PUBLISH_FAILED_MESSAGE).toBe(
          'Não foi possível publicar a programação. Nenhuma viagem foi criada. Verifique sua conexão e toque em "Publicar" de novo.',
        );
      },
    );

    it('should not delete anything when creating the schedule itself fails (CA7)', () => {
      const outcome = publish(INPUT);

      serverFailure(httpMock.expectOne(SCHEDULES_URL));

      httpMock.expectNone({ method: 'POST', url: TRIPS_URL });
      expect(outcome.error).toEqual({
        code: 'SCHEDULE_PUBLISH_FAILED',
        message: SCHEDULE_PUBLISH_FAILED_MESSAGE,
        scheduleId: null,
      });
    });

    it('should keep the schedule and give back its id when deleting a created trip fails, so a new try finds the trip (CA8)', () => {
      const outcome = publish(INPUT);
      answerSchedule('schedule-server-1');
      answerTrips(2, ['trip-a', 'trip-b']);
      serverFailure(httpMock.expectOne({ method: 'POST', url: TRIPS_URL }));

      serverFailure(httpMock.expectOne({ method: 'DELETE', url: `${TRIPS_URL}/trip-a` }));

      // Sem apagar a programação, as viagens que sobraram continuam ligadas a ela.
      httpMock.expectNone({ method: 'DELETE', url: `${TRIPS_URL}/trip-b` });
      httpMock.expectNone({ method: 'DELETE', url: `${SCHEDULES_URL}/schedule-server-1` });
      // Sobraram viagens: a mensagem não pode dizer "Nenhuma viagem foi criada".
      expect(outcome.error).toEqual({
        code: 'SCHEDULE_PUBLISH_FAILED',
        message: SCHEDULE_PUBLISH_LEFTOVER_MESSAGE,
        scheduleId: 'schedule-server-1',
      });
      expect(SCHEDULE_PUBLISH_LEFTOVER_MESSAGE).toBe(
        'Não foi possível publicar a programação, e algumas viagens ficaram salvas. Não saia desta tela: verifique sua conexão e toque em "Publicar" de novo para concluir sem duplicar.',
      );
    });

    it('should keep the id when deleting the schedule fails (CA8)', () => {
      const outcome = publish(INPUT);
      answerSchedule('schedule-server-1');
      serverFailure(httpMock.expectOne({ method: 'POST', url: TRIPS_URL }));

      serverFailure(
        httpMock.expectOne({ method: 'DELETE', url: `${SCHEDULES_URL}/schedule-server-1` }),
      );

      // As viagens foram apagadas; só a programação ficou, e ela não aparece na busca.
      expect(outcome.error).toEqual({
        code: 'SCHEDULE_PUBLISH_FAILED',
        message: SCHEDULE_PUBLISH_FAILED_MESSAGE,
        scheduleId: 'schedule-server-1',
      });
    });

    it('should GET the trips of the saved schedule and create only the occurrences whose departureAt does not exist yet (CA8)', () => {
      const occurrences = occurrencesOf(INPUT);
      const outcome = publish(INPUT, 'schedule-server-1');

      httpMock.expectNone({ method: 'POST', url: SCHEDULES_URL });
      const req = httpMock.expectOne(`${TRIPS_URL}?recurringScheduleId=schedule-server-1`);
      expect(req.request.method).toBe('GET');
      // Sobra de uma tentativa interrompida: a primeira e a terceira ocorrência já existem.
      req.flush([
        leftover('trip-old-1', occurrences[0].departureAt),
        leftover('trip-old-3', occurrences[2].departureAt),
      ]);
      const put = httpMock.expectOne({ method: 'PUT', url: `${SCHEDULES_URL}/schedule-server-1` });
      put.flush({ ...put.request.body, id: 'schedule-server-1' });
      httpMock.expectNone({ method: 'DELETE' });

      const bodies = answerTrips(occurrences.length - 2);
      httpMock.expectNone({ method: 'POST', url: TRIPS_URL });

      const missing = occurrences.filter((_occurrence, index) => index !== 0 && index !== 2);
      expect(bodies.map((body) => (body as { departureAt: string }).departureAt)).toEqual(
        missing.map((occurrence) => occurrence.departureAt),
      );
      expect(
        bodies.every(
          (body) =>
            (body as { recurringScheduleId: string }).recurringScheduleId === 'schedule-server-1',
        ),
      ).toBe(true);
      expect(outcome.result).toEqual({
        scheduleId: 'schedule-server-1',
        tripCount: occurrences.length,
        firstDate: occurrences[0].date,
        endDate: occurrences.at(-1)?.date,
      });
    });

    it('should undo only the trips of this attempt and keep the saved schedule when a new try fails (CA7, CA8)', () => {
      const occurrences = occurrencesOf(INPUT);
      const outcome = publish(INPUT, 'schedule-server-1');
      const put = answerRetryStart([leftover('trip-old-1', occurrences[0].departureAt)]);
      put.flush({ ...put.request.body, id: 'schedule-server-1' });
      answerTrips(1, ['trip-new-2']);

      serverFailure(httpMock.expectOne({ method: 'POST', url: TRIPS_URL }));

      httpMock.expectOne({ method: 'DELETE', url: `${TRIPS_URL}/trip-new-2` }).flush({});
      httpMock.expectNone(`${TRIPS_URL}/trip-old-1`);
      httpMock.expectNone(`${SCHEDULES_URL}/schedule-server-1`);
      expect(outcome.error).toEqual({
        code: 'SCHEDULE_PUBLISH_FAILED',
        message: SCHEDULE_PUBLISH_FAILED_MESSAGE,
        scheduleId: 'schedule-server-1',
      });
    });

    it('should update the saved schedule with the current form, so its dates and times follow this try (CA8)', () => {
      // O formulário mudou depois da falha: segunda às 08:00, só, e 2 vagas.
      const changed: PublishScheduleInput = {
        ...INPUT,
        offeredSeats: 2,
        timesByDay: { 1: '08:00' },
      };
      const occurrences = occurrencesOf(changed);
      publish(changed, 'schedule-server-1');

      const put = answerRetryStart([]);
      expect(put.request.body).toEqual(scheduleBodyOf(changed, 2));
      put.flush({ ...put.request.body, id: 'schedule-server-1' });

      answerTrips(occurrences.length);
    });

    it('should delete the leftover trips that no longer match and create only the missing occurrences, each once (CA8)', () => {
      const changed: PublishScheduleInput = { ...INPUT, timesByDay: { 1: '08:00', 3: '18:00' } };
      const occurrences = occurrencesOf(changed);
      // 19/01 às 08:00 e 21/01 às 18:00 são as duas primeiras ocorrências atuais.
      expect(occurrences[0].departureAt).toBe(localIso(2099, 0, 19, 8, 0));
      expect(occurrences[1].departureAt).toBe(localIso(2099, 0, 21, 18, 0));
      const outcome = publish(changed, 'schedule-server-1');

      const put = answerRetryStart([
        // Horário antigo, que saiu da programação.
        leftover('trip-old-time', localIso(2099, 0, 19, 7, 30)),
        // Mesma saída, mas com dados que mudaram: vagas, veículo e rota.
        leftover('trip-old-seats', occurrences[1].departureAt, { offeredSeats: 4 }),
        leftover('trip-old-vehicle', occurrences[2].departureAt, { vehicleId: 'vehicle-2' }),
        leftover('trip-old-route', occurrences[3].departureAt, { route: [[0, 0]] }),
        // Ainda vale, e aparece duas vezes: fica só uma.
        leftover('trip-keep', occurrences[4].departureAt),
        leftover('trip-twin', occurrences[4].departureAt),
      ]);
      put.flush({ ...put.request.body, id: 'schedule-server-1' });

      for (const id of [
        'trip-old-time',
        'trip-old-seats',
        'trip-old-vehicle',
        'trip-old-route',
        'trip-twin',
      ]) {
        httpMock.expectOne({ method: 'DELETE', url: `${TRIPS_URL}/${id}` }).flush({});
      }
      const bodies = answerTrips(occurrences.length - 1);
      httpMock.expectNone({ method: 'POST', url: TRIPS_URL });
      httpMock.expectNone({ method: 'DELETE' });

      const created = bodies.map((body) => (body as { departureAt: string }).departureAt);
      expect(created).toEqual(
        occurrences
          .filter((_occurrence, index) => index !== 4)
          .map((occurrence) => occurrence.departureAt),
      );
      expect(outcome.result).toMatchObject({ scheduleId: 'schedule-server-1' });
    });

    it('should not delete or create any trip when updating the saved schedule fails, and keep the id (CA7, CA8)', () => {
      const outcome = publish(INPUT, 'schedule-server-1');

      serverFailure(answerRetryStart([leftover('trip-old', localIso(2099, 0, 19, 9, 0))]));

      httpMock.expectNone({ method: 'DELETE' });
      httpMock.expectNone({ method: 'POST', url: TRIPS_URL });
      expect(outcome.error).toEqual({
        code: 'SCHEDULE_PUBLISH_FAILED',
        message: SCHEDULE_PUBLISH_FAILED_MESSAGE,
        scheduleId: 'schedule-server-1',
      });
    });

    it('should say that trips were left when undoing a new try fails, keeping the id (CA8)', () => {
      const outcome = publish(INPUT, 'schedule-server-1');
      const put = answerRetryStart([]);
      put.flush({ ...put.request.body, id: 'schedule-server-1' });
      answerTrips(1, ['trip-new-1']);
      serverFailure(httpMock.expectOne({ method: 'POST', url: TRIPS_URL }));

      serverFailure(httpMock.expectOne({ method: 'DELETE', url: `${TRIPS_URL}/trip-new-1` }));

      expect(outcome.error).toEqual({
        code: 'SCHEDULE_PUBLISH_FAILED',
        message: SCHEDULE_PUBLISH_LEFTOVER_MESSAGE,
        scheduleId: 'schedule-server-1',
      });
    });

    it('should report SCHEDULE_PUBLISH_FAILED, keeping the id, when the GET of a new try fails (CA7)', () => {
      const outcome = publish(INPUT, 'schedule-server-1');

      serverFailure(httpMock.expectOne(`${TRIPS_URL}?recurringScheduleId=schedule-server-1`));

      httpMock.expectNone({ method: 'POST', url: TRIPS_URL });
      expect(outcome.error).toEqual({
        code: 'SCHEDULE_PUBLISH_FAILED',
        message: SCHEDULE_PUBLISH_FAILED_MESSAGE,
        scheduleId: 'schedule-server-1',
      });
    });

    it('should let an error that is not HTTP pass through untouched, not disguised as SCHEDULE_PUBLISH_FAILED', () => {
      // Defeito interno que não vem da resposta: o envio falha antes de chegar à rede.
      const defect = new Error('defeito interno');
      vi.spyOn(TestBed.inject(HttpClient), 'post').mockReturnValue(throwError(() => defect));

      const outcome = publish(INPUT);

      expect(outcome.error).toBe(defect);
      expect(outcome.error).not.toEqual(
        expect.objectContaining({ code: 'SCHEDULE_PUBLISH_FAILED' }),
      );
    });

    it('should let a visitor find a published occurrence with the search of US07, on its date and time (CA4)', () => {
      const occurrences = occurrencesOf(INPUT);
      publish(INPUT);
      answerSchedule('schedule-server-1');
      const saved: unknown[] = [];
      for (let index = 0; index < occurrences.length; index++) {
        const req = httpMock.expectOne({ method: 'POST', url: TRIPS_URL });
        const record = { ...req.request.body, id: `trip-server-${index}` };
        saved.push(record);
        req.flush(record);
      }
      // Uma ocorrência do meio: a quarta-feira 21/01/2099 às 18:00.
      const occurrence = occurrences[1];
      expect(occurrence.departureAt).toBe(localIso(2099, 0, 21, 18, 0));

      // Visitante: a busca não pede sessão nem envia credenciais (RN28).
      let found: TripSearchResult[] = [];
      service
        .search({ placeId: 'place-centro', direction: 'to-campus', date: occurrence.date })
        .subscribe((results) => (found = results));
      httpMock.expectOne(`http://localhost:3000/places/place-centro`).flush(CENTRO);
      const searchReq = httpMock.expectOne(`${TRIPS_URL}?direction=to-campus`);
      expect(searchReq.request.headers.has('Authorization')).toBe(false);
      expect(searchReq.request.withCredentials).toBe(false);
      searchReq.flush(saved);
      answerSearchReservations(['trip-server-1']);

      expect(found.map((trip) => trip.id)).toEqual(['trip-server-1']);
      expect(found[0].departureAt).toBe(occurrence.departureAt);
      expect(found[0].availableSeats).toBe(3);
    });
  });

  describe('listMyOfferedTrips (US11)', () => {
    const MY_TRIPS_URL = 'http://localhost:3000/trips?driverId=user-session-7&status=scheduled';

    function list(): { trips?: OfferedTrip[]; error?: unknown } {
      const outcome: { trips?: OfferedTrip[]; error?: unknown } = {};
      service.listMyOfferedTrips().subscribe({
        next: (trips) => (outcome.trips = trips),
        error: (err: unknown) => (outcome.error = err),
      });
      return outcome;
    }

    it('should bring only the scheduled future trips of the person of the session, the nearest first', () => {
      const outcome = list();

      const req = httpMock.expectOne(MY_TRIPS_URL);
      expect(req.request.method).toBe('GET');
      req.flush([
        {
          ...baseRecord,
          id: 'trip-later',
          driverId: SESSION_USER.id,
          departureAt: localIso(2099, 0, 20, 7, 30),
        },
        {
          ...baseRecord,
          id: 'trip-gone',
          driverId: SESSION_USER.id,
          departureAt: localIso(2099, 0, 15, 5, 59),
        },
        { ...baseRecord, id: 'trip-other-driver', departureAt: localIso(2099, 0, 16, 7, 30) },
        {
          ...baseRecord,
          id: 'trip-cancelled',
          driverId: SESSION_USER.id,
          status: 'cancelled',
          departureAt: localIso(2099, 0, 16, 7, 30),
        },
        {
          ...baseRecord,
          id: 'trip-sooner',
          driverId: SESSION_USER.id,
          departureAt: localIso(2099, 0, 15, 6, 30),
        },
      ]);

      expect(outcome.error).toBeUndefined();
      expect(outcome.trips).toEqual([
        {
          id: 'trip-sooner',
          origin: 'Centro, Guarapuava',
          destination: 'UTFPR Campus Guarapuava',
          departureAt: localIso(2099, 0, 15, 6, 30),
        },
        {
          id: 'trip-later',
          origin: 'Centro, Guarapuava',
          destination: 'UTFPR Campus Guarapuava',
          departureAt: localIso(2099, 0, 20, 7, 30),
        },
      ]);
    });

    it('should not list anything without a session, with no fixed person as fallback', () => {
      signOut();

      const outcome = list();

      httpMock.expectNone((req) => req.url.startsWith('http://localhost:3000/trips'));
      expect(outcome.trips).toBeUndefined();
      expect(outcome.error).toBeInstanceOf(Error);
    });

    it.each([
      ['network failure', (req: TestRequest) => req.error(new ProgressEvent('error'))],
      [
        'server failure (500)',
        (req: TestRequest) =>
          req.flush('Internal Server Error', { status: 500, statusText: 'Internal Server Error' }),
      ],
    ])('should normalize a %s into NETWORK_ERROR about the offered trips', (_label, fail) => {
      const outcome = list();
      fail(httpMock.expectOne(MY_TRIPS_URL));

      expect(outcome.trips).toBeUndefined();
      expect(outcome.error).toEqual({
        code: 'NETWORK_ERROR',
        message: OFFERED_TRIPS_FAILED_MESSAGE,
      });
    });

    it('should let an error that is not HTTP pass through untouched', () => {
      const defect = new Error('defeito interno');
      vi.spyOn(TestBed.inject(HttpClient), 'get').mockReturnValue(throwError(() => defect));

      const outcome = list();

      expect(outcome.error).toBe(defect);
    });
  });

  it('should format a date as the local calendar day (YYYY-MM-DD)', () => {
    expect(toLocalDateKey(new Date(2099, 0, 5, 23, 59))).toBe('2099-01-05');
    expect(toLocalDateKey(new Date(2099, 11, 31, 0, 0))).toBe('2099-12-31');
  });
});

describe('TripService API address', () => {
  it('should call the API at the configured base URL', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
      ],
    });
    const service = TestBed.inject(TripService);
    const httpMock = TestBed.inject(HttpTestingController);

    service.getPlaces().subscribe();

    httpMock.expectOne('https://api.example.test/places').flush([]);
    httpMock.verify();
  });
});
