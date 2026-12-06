import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AccountPermissions, AuthService, deriveAccountPermissions } from '../auth/auth';
import { User } from '../auth/auth.model';
import { RideRequest, RideServiceError } from './ride.model';
import {
  ALREADY_REQUESTED_MESSAGE,
  OWN_TRIP_MESSAGE,
  RIDE_CLOCK,
  RIDE_FAILED_MESSAGE,
  RideService,
  TRIP_CANCELLED_MESSAGE,
  TRIP_DEPARTED_MESSAGE,
} from './ride.service';

const API = 'http://localhost:3000';

/** "Agora" dos testes. */
const NOW = new Date('2099-01-15T09:00:00.000Z');
const DEPARTURE = '2099-01-15T10:30:00.000Z';

/** Perfil da sessão: de propósito, não é nenhuma conta de demonstração do `db.json`. */
const PASSENGER: User = {
  id: 'user-session-7',
  firstName: 'Bia',
  lastName: 'Lima',
  authUserId: 'auth-session-7',
  recoveryStreak: 0,
  infractionCount: 0,
  blockCount: 0,
};

function tripRecord(id: string, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id,
    driverId: 'user-driver-3',
    vehicleId: 'vehicle-3',
    direction: 'to-campus',
    origin: 'Centro, Guarapuava',
    destination: 'UTFPR Campus Guarapuava',
    route: [
      [-25.3935, -51.4562],
      [-25.3874, -51.4932],
    ],
    departureAt: DEPARTURE,
    offeredSeats: 3,
    status: 'scheduled',
    ...overrides,
  };
}

function requestsUrl(tripId: string): string {
  return `${API}/rideRequests?tripId=${tripId}&passengerId=${PASSENGER.id}`;
}

function reservationsUrl(tripId: string): string {
  return `${API}/reservations?tripId=${tripId}&passengerId=${PASSENGER.id}`;
}

describe('RideService', () => {
  let service: RideService;
  let httpMock: HttpTestingController;
  // Sessão simulada: só o que o serviço lê do AuthService.
  const currentUser = signal<User | null>(null);
  const isSignedIn = signal(false);
  const permissions = signal<AccountPermissions>(deriveAccountPermissions(true));

  beforeEach(() => {
    currentUser.set(PASSENGER);
    isSignedIn.set(true);
    permissions.set(deriveAccountPermissions(true));

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { currentUser, isSignedIn, permissions } },
        { provide: RIDE_CLOCK, useValue: () => new Date(NOW) },
      ],
    });

    service = TestBed.inject(RideService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  /** Pede a carona e devolve o que chegou: o pedido criado ou o erro. */
  function request(tripId: string): { created: RideRequest | null; error: unknown } {
    const outcome: { created: RideRequest | null; error: unknown } = {
      created: null,
      error: null,
    };
    service.requestRide(tripId).subscribe({
      next: (created) => (outcome.created = created),
      error: (error: unknown) => (outcome.error = error),
    });
    return outcome;
  }

  /** Responde à leitura da viagem e às conferências de duplicidade. */
  function flushChecks(
    tripId: string,
    requests: Partial<RideRequest>[] = [],
    reservations: Record<string, unknown>[] = [],
  ): void {
    httpMock.expectOne(`${API}/trips/${tripId}`).flush(tripRecord(tripId));
    httpMock.expectOne(requestsUrl(tripId)).flush(requests);
    httpMock.expectOne(reservationsUrl(tripId)).flush(reservations);
  }

  describe('requestRide', () => {
    it('should create a pending request with the session passenger and requestedAt, without a reservation (CA1)', () => {
      const outcome = request('trip-a');

      flushChecks('trip-a');
      const post = httpMock.expectOne(`${API}/rideRequests`);
      expect(post.request.method).toBe('POST');
      expect(post.request.body).toEqual({
        tripId: 'trip-a',
        passengerId: PASSENGER.id,
        status: 'pending',
        requestedAt: NOW.toISOString(),
        decidedAt: null,
      });
      const saved: RideRequest = { id: 'req-1', ...post.request.body };
      post.flush(saved);

      expect(outcome.created).toEqual(saved);
      expect(outcome.error).toBeNull();
      // Nada mais é gravado: nenhuma reserva nasce do pedido (RN08).
      httpMock.expectNone(`${API}/reservations`);
    });

    it('should keep several pending requests for trips with the same departure time (CA2)', () => {
      const first = request('trip-a');
      flushChecks('trip-a');
      httpMock.expectOne(`${API}/rideRequests`).flush({ id: 'req-1' });

      const second = request('trip-b');
      httpMock
        .expectOne(`${API}/trips/trip-b`)
        .flush(tripRecord('trip-b', { driverId: 'user-driver-4', departureAt: DEPARTURE }));
      httpMock.expectOne(requestsUrl('trip-b')).flush([]);
      httpMock.expectOne(reservationsUrl('trip-b')).flush([]);
      const post = httpMock.expectOne(`${API}/rideRequests`);
      expect(post.request.body).toMatchObject({ tripId: 'trip-b', status: 'pending' });
      post.flush({ id: 'req-2' });

      expect(first.error).toBeNull();
      expect(second.error).toBeNull();
      expect(second.created).toMatchObject({ id: 'req-2' });
    });

    it.each(['pending', 'awaiting-confirmation'] as const)(
      'should refuse a second request while one is %s on the same trip, without writing (CA9)',
      (status) => {
        const outcome = request('trip-a');

        flushChecks('trip-a', [
          { id: 'req-1', tripId: 'trip-a', passengerId: PASSENGER.id, status },
        ]);

        expect(outcome.error).toEqual({
          code: 'ALREADY_REQUESTED',
          message: ALREADY_REQUESTED_MESSAGE,
        } satisfies RideServiceError);
        expect(ALREADY_REQUESTED_MESSAGE).toBe('Você já tem um pedido ou reserva nesta viagem.');
        httpMock.expectNone(`${API}/rideRequests`);
      },
    );

    it('should refuse a request when the passenger already has a reservation on the trip, without writing (CA9)', () => {
      const outcome = request('trip-a');

      flushChecks(
        'trip-a',
        [{ id: 'req-1', tripId: 'trip-a', passengerId: PASSENGER.id, status: 'accepted' }],
        [
          {
            id: 'res-1',
            rideRequestId: 'req-1',
            tripId: 'trip-a',
            passengerId: PASSENGER.id,
            status: 'confirmed',
          },
        ],
      );

      expect((outcome.error as RideServiceError).code).toBe('ALREADY_REQUESTED');
      httpMock.expectNone(`${API}/rideRequests`);
    });

    it.each(['declined', 'auto-cancelled'] as const)(
      'should allow a new request when the previous one on the trip is %s (CA9: only active ones block)',
      (status) => {
        const outcome = request('trip-a');

        flushChecks('trip-a', [
          { id: 'req-1', tripId: 'trip-a', passengerId: PASSENGER.id, status },
        ]);
        httpMock.expectOne(`${API}/rideRequests`).flush({ id: 'req-2' });

        expect(outcome.error).toBeNull();
        expect(outcome.created).toMatchObject({ id: 'req-2' });
      },
    );

    it('should refuse a request on the passenger own trip, without checking or writing ("a viagem é sua")', () => {
      const outcome = request('trip-own');

      httpMock
        .expectOne(`${API}/trips/trip-own`)
        .flush(tripRecord('trip-own', { driverId: PASSENGER.id }));

      expect(outcome.error).toEqual({
        code: 'OWN_TRIP',
        message: OWN_TRIP_MESSAGE,
      } satisfies RideServiceError);
      expect(OWN_TRIP_MESSAGE).toBe('Esta viagem é sua.');
      httpMock.expectNone(requestsUrl('trip-own'));
      httpMock.expectNone(`${API}/rideRequests`);
    });

    it.each(['cancelled', 'active', 'completed'] as const)(
      'should refuse a request on a trip whose status is %s, without writing',
      (status) => {
        const outcome = request('trip-a');

        httpMock.expectOne(`${API}/trips/trip-a`).flush(tripRecord('trip-a', { status }));

        expect(outcome.error).toEqual({
          code: 'TRIP_CANCELLED',
          message: TRIP_CANCELLED_MESSAGE,
        } satisfies RideServiceError);
        expect(TRIP_CANCELLED_MESSAGE).toBe('Esta viagem foi cancelada.');
        httpMock.expectNone(`${API}/rideRequests`);
      },
    );

    it.each([
      ['at the departure time', NOW.toISOString()],
      ['after the departure time', '2099-01-15T08:59:00.000Z'],
    ])('should refuse a request %s, without writing', (_label, departureAt) => {
      const outcome = request('trip-a');

      httpMock.expectOne(`${API}/trips/trip-a`).flush(tripRecord('trip-a', { departureAt }));

      expect(outcome.error).toEqual({
        code: 'TRIP_DEPARTED',
        message: TRIP_DEPARTED_MESSAGE,
      } satisfies RideServiceError);
      expect(TRIP_DEPARTED_MESSAGE).toBe('Encerrado: a viagem já saiu.');
      httpMock.expectNone(`${API}/rideRequests`);
    });

    it.each([
      ['reading the trip', 0],
      ['reading the trip (not found)', 404],
    ])('should turn a failure while %s into RIDE_FAILED (status %s)', (_label, status) => {
      const outcome = request('trip-a');

      httpMock
        .expectOne(`${API}/trips/trip-a`)
        .flush(null, { status, statusText: status === 0 ? 'Unknown Error' : 'Not Found' });

      expect(outcome.error).toEqual({
        code: 'RIDE_FAILED',
        message: RIDE_FAILED_MESSAGE,
      } satisfies RideServiceError);
      expect(RIDE_FAILED_MESSAGE).toBe(
        'Não foi possível concluir agora. Verifique sua conexão e tente de novo.',
      );
      httpMock.expectNone(`${API}/rideRequests`);
    });

    it('should turn a failure while checking duplicates into RIDE_FAILED, without writing', () => {
      const outcome = request('trip-a');

      httpMock.expectOne(`${API}/trips/trip-a`).flush(tripRecord('trip-a'));
      httpMock
        .expectOne(requestsUrl('trip-a'))
        .flush(null, { status: 500, statusText: 'Server Error' });
      // A outra conferência pode já ter saído; a resposta dela não importa mais.
      httpMock.match(reservationsUrl('trip-a'));

      expect((outcome.error as RideServiceError).code).toBe('RIDE_FAILED');
      httpMock.expectNone(`${API}/rideRequests`);
    });

    it('should turn a failure while saving the request into RIDE_FAILED', () => {
      const outcome = request('trip-a');

      flushChecks('trip-a');
      httpMock
        .expectOne(`${API}/rideRequests`)
        .flush(null, { status: 0, statusText: 'Unknown Error' });

      expect(outcome.error).toEqual({ code: 'RIDE_FAILED', message: RIDE_FAILED_MESSAGE });
      expect(outcome.created).toBeNull();
    });

    it('should treat a request without a session as a defect, without contacting the server', () => {
      currentUser.set(null);
      isSignedIn.set(false);

      const outcome = request('trip-a');

      expect(outcome.error).toBeInstanceOf(Error);
      httpMock.expectNone(`${API}/trips/trip-a`);
    });

    it.each([
      ['with the e-mail pending', () => deriveAccountPermissions(false)],
      ['while blocked', () => deriveAccountPermissions(true, new Date('2099-12-31T23:59:00.000Z'))],
    ])(
      'should treat a request %s as a defect, without contacting the server (RN03)',
      (_label, make) => {
        permissions.set(make());

        const outcome = request('trip-a');

        expect(outcome.error).toBeInstanceOf(Error);
        httpMock.expectNone(`${API}/trips/trip-a`);
      },
    );
  });
});
