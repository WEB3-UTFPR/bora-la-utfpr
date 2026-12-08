import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Observable } from 'rxjs';
import { AccountPermissions, AuthService, deriveAccountPermissions } from '../auth/auth';
import { User } from '../auth/auth.model';
import { SUPABASE_CLIENT } from '../auth/supabase-client';
import { createFakeSupabase, FakeDatabase } from '../auth/testing/supabase-client.stub';
import { Cancellation } from './cancellation.model';
import { RideRequest, RideRequestSummary, RideServiceError } from './ride.model';
import {
  ALREADY_REQUESTED_MESSAGE,
  isRideServiceError,
  OWN_TRIP_MESSAGE,
  RIDE_CLOCK,
  RIDE_FAILED_MESSAGE,
  RideService,
  TRIP_CANCELLED_MESSAGE,
  TRIP_DEPARTED_MESSAGE,
  TRIP_FULL_MESSAGE,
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
  return `${API}/reservations?tripId=${tripId}&passengerId=${PASSENGER.id}&status=confirmed`;
}

describe('RideService', () => {
  let service: RideService;
  let httpMock: HttpTestingController;
  let database: FakeDatabase;
  // Sessão simulada: só o que o serviço lê do AuthService.
  const currentUser = signal<User | null>(null);
  const isSignedIn = signal(false);
  const permissions = signal<AccountPermissions>(deriveAccountPermissions(true));

  beforeEach(() => {
    currentUser.set(PASSENGER);
    isSignedIn.set(true);
    permissions.set(deriveAccountPermissions(true));
    const supabase = createFakeSupabase();
    database = supabase.database;

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SUPABASE_CLIENT, useValue: supabase.client },
        { provide: AuthService, useValue: { currentUser, isSignedIn, permissions } },
        { provide: RIDE_CLOCK, useValue: () => new Date(NOW) },
      ],
    });

    service = TestBed.inject(RideService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    database.verify();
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

    it('should allow a new request after the passenger cancelled the reservation on the trip (CA9: only confirmed reservations block)', () => {
      const outcome = request('trip-a');

      httpMock.expectOne(`${API}/trips/trip-a`).flush(tripRecord('trip-a'));
      httpMock
        .expectOne(requestsUrl('trip-a'))
        .flush([{ id: 'req-1', tripId: 'trip-a', passengerId: PASSENGER.id, status: 'cancelled' }]);
      // A reserva cancelada não entra na conferência: só a confirmada é reserva.
      httpMock.expectOne(reservationsUrl('trip-a')).flush([]);
      httpMock.expectOne(`${API}/rideRequests`).flush({ id: 'req-2' });

      expect(outcome.error).toBeNull();
      expect(outcome.created).toMatchObject({ id: 'req-2' });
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

    it.each([
      ['cancelled', 'TRIP_CANCELLED', TRIP_CANCELLED_MESSAGE],
      ['active', 'TRIP_DEPARTED', TRIP_DEPARTED_MESSAGE],
      ['completed', 'TRIP_DEPARTED', TRIP_DEPARTED_MESSAGE],
    ] as const)(
      'should refuse a request on a trip whose status is %s with %s, without writing',
      (status, code, message) => {
        const outcome = request('trip-a');

        httpMock.expectOne(`${API}/trips/trip-a`).flush(tripRecord('trip-a', { status }));

        expect(outcome.error).toEqual({ code, message } satisfies RideServiceError);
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
  describe('listing requests', () => {
    /** Perfil completo como gravado em `/users`: o serviço só pode repassar o primeiro nome. */
    function profile(id: string, firstName: string, lastName: string): User {
      return {
        id,
        firstName,
        lastName,
        authUserId: `auth-${id}`,
        recoveryStreak: 2,
        infractionCount: 1,
        blockCount: 0,
      };
    }

    function rideRequest(
      id: string,
      tripId: string,
      passengerId: string,
      status: RideRequest['status'],
    ): RideRequest {
      return { id, tripId, passengerId, status, requestedAt: NOW.toISOString(), decidedAt: null };
    }

    /** Lista e devolve o que chegou: os pedidos ou o erro. */
    function list(source: Observable<RideRequestSummary[]>): {
      summaries: RideRequestSummary[] | null;
      error: unknown;
    } {
      const outcome: { summaries: RideRequestSummary[] | null; error: unknown } = {
        summaries: null,
        error: null,
      };
      source.subscribe({
        next: (summaries) => (outcome.summaries = summaries),
        error: (error: unknown) => (outcome.error = error),
      });
      return outcome;
    }

    describe('listMyRequests', () => {
      it('should bring the session passenger requests with the trip and only the driver first name, earliest departure first (CA1)', () => {
        const outcome = list(service.listMyRequests());

        httpMock
          .expectOne(`${API}/rideRequests?passengerId=${PASSENGER.id}`)
          .flush([
            rideRequest('req-1', 'trip-a', PASSENGER.id, 'pending'),
            rideRequest('req-2', 'trip-b', PASSENGER.id, 'declined'),
          ]);
        httpMock.expectOne(`${API}/trips?id:in=trip-a,trip-b`).flush([
          tripRecord('trip-a', { driverId: 'user-driver-3' }),
          tripRecord('trip-b', {
            driverId: 'user-driver-4',
            origin: 'UTFPR Campus Guarapuava',
            destination: 'Bairro Santa Cruz, Guarapuava',
            departureAt: '2099-01-15T09:30:00.000Z',
          }),
        ]);
        httpMock
          .expectOne(`${API}/users?id:in=user-driver-3,user-driver-4`)
          .flush([
            profile('user-driver-3', 'Carlos', 'Souza'),
            profile('user-driver-4', 'Ana', 'Pereira'),
          ]);

        expect(outcome.error).toBeNull();
        expect(outcome.summaries).toEqual([
          {
            id: 'req-2',
            trip: {
              id: 'trip-b',
              origin: 'UTFPR Campus Guarapuava',
              destination: 'Bairro Santa Cruz, Guarapuava',
              departureAt: '2099-01-15T09:30:00.000Z',
            },
            otherPersonFirstName: 'Ana',
            situation: 'declined',
            cancellationReason: null,
          },
          {
            id: 'req-1',
            trip: {
              id: 'trip-a',
              origin: 'Centro, Guarapuava',
              destination: 'UTFPR Campus Guarapuava',
              departureAt: DEPARTURE,
            },
            otherPersonFirstName: 'Carlos',
            situation: 'pending',
            cancellationReason: null,
          },
        ] satisfies RideRequestSummary[]);
      });

      it('should ask each trip and driver only once', () => {
        const outcome = list(service.listMyRequests());

        httpMock
          .expectOne(`${API}/rideRequests?passengerId=${PASSENGER.id}`)
          .flush([
            rideRequest('req-1', 'trip-a', PASSENGER.id, 'declined'),
            rideRequest('req-2', 'trip-a', PASSENGER.id, 'pending'),
            rideRequest('req-3', 'trip-b', PASSENGER.id, 'pending'),
          ]);
        httpMock
          .expectOne(`${API}/trips?id:in=trip-a,trip-b`)
          .flush([tripRecord('trip-a'), tripRecord('trip-b')]);
        httpMock
          .expectOne(`${API}/users?id:in=user-driver-3`)
          .flush([profile('user-driver-3', 'Carlos', 'Souza')]);

        expect(outcome.summaries?.map((summary) => summary.id)).toEqual([
          'req-1',
          'req-2',
          'req-3',
        ]);
      });

      it('should return an empty list without reading trips or profiles when there are no requests', () => {
        const outcome = list(service.listMyRequests());

        httpMock.expectOne(`${API}/rideRequests?passengerId=${PASSENGER.id}`).flush([]);

        expect(outcome.summaries).toEqual([]);
        expect(outcome.error).toBeNull();
      });

      it.each([
        ['the requests', 0],
        ['the trips', 1],
        ['the profiles', 2],
      ])('should turn a failure while reading %s into RIDE_FAILED', (_label, failingStep) => {
        const outcome = list(service.listMyRequests());
        const steps: [string, object[]][] = [
          [
            `${API}/rideRequests?passengerId=${PASSENGER.id}`,
            [rideRequest('req-1', 'trip-a', PASSENGER.id, 'pending')],
          ],
          [`${API}/trips?id:in=trip-a`, [tripRecord('trip-a')]],
          [`${API}/users?id:in=user-driver-3`, [profile('user-driver-3', 'Carlos', 'Souza')]],
        ];

        for (const [index, [url, body]] of steps.entries()) {
          if (index === failingStep) {
            httpMock.expectOne(url).flush(null, { status: 500, statusText: 'Server Error' });
            break;
          }
          httpMock.expectOne(url).flush(body);
        }

        expect(outcome.error).toEqual({
          code: 'RIDE_FAILED',
          message: RIDE_FAILED_MESSAGE,
        } satisfies RideServiceError);
        expect(outcome.summaries).toBeNull();
      });

      it('should treat listing without a session as a defect, without contacting the server', () => {
        currentUser.set(null);
        isSignedIn.set(false);

        const outcome = list(service.listMyRequests());

        expect(outcome.error).toBeInstanceOf(Error);
        httpMock.expectNone(`${API}/rideRequests?passengerId=${PASSENGER.id}`);
      });

      it.each([
        ['its trip', [], [profile('user-driver-3', 'Carlos', 'Souza')]],
        ['the driver profile', [tripRecord('trip-a')], []],
      ])(
        'should treat a request without %s as a defect, not as RIDE_FAILED',
        (_label, trips, users) => {
          const outcome = list(service.listMyRequests());

          httpMock
            .expectOne(`${API}/rideRequests?passengerId=${PASSENGER.id}`)
            .flush([rideRequest('req-1', 'trip-a', PASSENGER.id, 'pending')]);
          httpMock.expectOne(`${API}/trips?id:in=trip-a`).flush(trips);
          if (trips.length > 0) {
            httpMock.expectOne(`${API}/users?id:in=user-driver-3`).flush(users);
          }

          expect(outcome.error).toBeInstanceOf(Error);
        },
      );

      it('should still list for a blocked account, which can only consult (RN03)', () => {
        permissions.set(deriveAccountPermissions(true, new Date('2099-12-31T23:59:00.000Z')));

        const outcome = list(service.listMyRequests());

        httpMock.expectOne(`${API}/rideRequests?passengerId=${PASSENGER.id}`).flush([]);
        expect(outcome.summaries).toEqual([]);
      });
    });

    describe('listReceivedRequests', () => {
      it('should bring the requests on the session driver trips with the trip and only the passenger first name, earliest departure first (CA1, CA6)', () => {
        const outcome = list(service.listReceivedRequests());

        httpMock.expectOne(`${API}/trips?driverId=${PASSENGER.id}`).flush([
          tripRecord('trip-a', { driverId: PASSENGER.id }),
          tripRecord('trip-b', {
            driverId: PASSENGER.id,
            departureAt: '2099-01-15T09:30:00.000Z',
          }),
        ]);
        httpMock
          .expectOne(`${API}/rideRequests?tripId:in=trip-a,trip-b`)
          .flush([
            rideRequest('req-1', 'trip-a', 'user-rider-5', 'declined'),
            rideRequest('req-2', 'trip-b', 'user-rider-6', 'pending'),
          ]);
        httpMock
          .expectOne(`${API}/users?id:in=user-rider-5,user-rider-6`)
          .flush([
            profile('user-rider-5', 'Davi', 'Rocha'),
            profile('user-rider-6', 'Eva', 'Melo'),
          ]);

        expect(outcome.error).toBeNull();
        expect(outcome.summaries).toEqual([
          {
            id: 'req-2',
            trip: {
              id: 'trip-b',
              origin: 'Centro, Guarapuava',
              destination: 'UTFPR Campus Guarapuava',
              departureAt: '2099-01-15T09:30:00.000Z',
            },
            otherPersonFirstName: 'Eva',
            situation: 'pending',
            cancellationReason: null,
          },
          {
            id: 'req-1',
            trip: {
              id: 'trip-a',
              origin: 'Centro, Guarapuava',
              destination: 'UTFPR Campus Guarapuava',
              departureAt: DEPARTURE,
            },
            otherPersonFirstName: 'Davi',
            situation: 'declined',
            cancellationReason: null,
          },
        ] satisfies RideRequestSummary[]);
      });

      it('should return an empty list without reading requests when the driver has no trips', () => {
        const outcome = list(service.listReceivedRequests());

        httpMock.expectOne(`${API}/trips?driverId=${PASSENGER.id}`).flush([]);

        expect(outcome.summaries).toEqual([]);
      });

      it('should return an empty list without reading profiles when the trips have no requests', () => {
        const outcome = list(service.listReceivedRequests());

        httpMock
          .expectOne(`${API}/trips?driverId=${PASSENGER.id}`)
          .flush([tripRecord('trip-a', { driverId: PASSENGER.id })]);
        httpMock.expectOne(`${API}/rideRequests?tripId:in=trip-a`).flush([]);

        expect(outcome.summaries).toEqual([]);
      });

      it.each([
        ['the trips', 0],
        ['the requests', 1],
        ['the profiles', 2],
      ])('should turn a failure while reading %s into RIDE_FAILED', (_label, failingStep) => {
        const outcome = list(service.listReceivedRequests());
        const steps: [string, object[]][] = [
          [
            `${API}/trips?driverId=${PASSENGER.id}`,
            [tripRecord('trip-a', { driverId: PASSENGER.id })],
          ],
          [
            `${API}/rideRequests?tripId:in=trip-a`,
            [rideRequest('req-1', 'trip-a', 'user-rider-5', 'pending')],
          ],
          [`${API}/users?id:in=user-rider-5`, [profile('user-rider-5', 'Davi', 'Rocha')]],
        ];

        for (const [index, [url, body]] of steps.entries()) {
          if (index === failingStep) {
            httpMock.expectOne(url).flush(null, { status: 0, statusText: 'Unknown Error' });
            break;
          }
          httpMock.expectOne(url).flush(body);
        }

        expect(outcome.error).toEqual({
          code: 'RIDE_FAILED',
          message: RIDE_FAILED_MESSAGE,
        } satisfies RideServiceError);
      });

      it('should treat listing without a session as a defect, without contacting the server', () => {
        currentUser.set(null);
        isSignedIn.set(false);

        const outcome = list(service.listReceivedRequests());

        expect(outcome.error).toBeInstanceOf(Error);
        httpMock.expectNone(`${API}/trips?driverId=${PASSENGER.id}`);
      });
    });

    describe('situation shown', () => {
      /** Recebe um único pedido em "Meus pedidos" e devolve a situação mostrada. */
      function situationOf(status: RideRequest['status'], departureAt: string): string | undefined {
        const outcome = list(service.listMyRequests());
        httpMock
          .expectOne(`${API}/rideRequests?passengerId=${PASSENGER.id}`)
          .flush([rideRequest('req-1', 'trip-a', PASSENGER.id, status)]);
        httpMock
          .expectOne(`${API}/trips?id:in=trip-a`)
          .flush([tripRecord('trip-a', { departureAt })]);
        httpMock
          .expectOne(`${API}/users?id:in=user-driver-3`)
          .flush([profile('user-driver-3', 'Carlos', 'Souza')]);
        return outcome.summaries?.[0]?.situation;
      }

      it.each([
        ['pending', 'pending'],
        ['awaiting-confirmation', 'awaiting-confirmation'],
        ['accepted', 'confirmed'],
        ['declined', 'declined'],
        ['auto-cancelled', 'auto-cancelled'],
      ] as const)('should show %s before the departure as %s', (status, situation) => {
        expect(situationOf(status, DEPARTURE)).toBe(situation);
      });

      it.each([
        ['pending', 'at the departure time', NOW.toISOString()],
        ['pending', 'after the departure time', '2099-01-15T08:59:00.000Z'],
        ['awaiting-confirmation', 'at the departure time', NOW.toISOString()],
        ['awaiting-confirmation', 'after the departure time', '2099-01-15T08:59:00.000Z'],
      ] as const)(
        'should show %s %s as expired, without writing anything (CA8)',
        (status, _label, departureAt) => {
          expect(situationOf(status, departureAt)).toBe('expired');
          // Nada é gravado: o afterEach confere que não sobrou nenhuma requisição (PATCH ou POST).
        },
      );

      it.each([
        ['accepted', 'confirmed'],
        ['declined', 'declined'],
        ['auto-cancelled', 'auto-cancelled'],
      ] as const)('should keep %s after the departure as %s', (status, situation) => {
        expect(situationOf(status, '2099-01-15T08:59:00.000Z')).toBe(situation);
      });

      it('should show an expired request on the driver side too (CA8)', () => {
        const outcome = list(service.listReceivedRequests());

        httpMock
          .expectOne(`${API}/trips?driverId=${PASSENGER.id}`)
          .flush([
            tripRecord('trip-a', { driverId: PASSENGER.id, departureAt: NOW.toISOString() }),
          ]);
        httpMock
          .expectOne(`${API}/rideRequests?tripId:in=trip-a`)
          .flush([rideRequest('req-1', 'trip-a', 'user-rider-5', 'awaiting-confirmation')]);
        httpMock
          .expectOne(`${API}/users?id:in=user-rider-5`)
          .flush([profile('user-rider-5', 'Davi', 'Rocha')]);

        expect(outcome.summaries?.[0]?.situation).toBe('expired');
      });
    });

    describe('who cancelled and why (CA1, CA2, CA3)', () => {
      const PASSENGER_REASON = 'Minha aula foi cancelada hoje';
      const DRIVER_REASON = 'O carro quebrou de manhã';

      /** Cancelamento gravado com alvo no pedido (pelo passageiro) ou na viagem (pelo motorista). */
      function cancellation(
        id: string,
        target: { rideRequestId: string } | { tripId: string },
        actorId: string,
        reason: string,
      ): Cancellation {
        return {
          id,
          actorId,
          rideRequestId: 'rideRequestId' in target ? target.rideRequestId : null,
          tripId: 'tripId' in target ? target.tripId : null,
          reason,
          cancelledAt: NOW.toISOString(),
          isAutomatic: false,
          isLate: false,
        };
      }

      function shown(summaries: RideRequestSummary[] | null): unknown[] | undefined {
        return summaries?.map(({ id, situation, cancellationReason }) => ({
          id,
          situation,
          cancellationReason,
        }));
      }

      it('should show in "Meus pedidos" who cancelled each request and the reason, and null for the others', () => {
        const outcome = list(service.listMyRequests());

        httpMock
          .expectOne(`${API}/rideRequests?passengerId=${PASSENGER.id}`)
          .flush([
            rideRequest('req-1', 'trip-a', PASSENGER.id, 'cancelled'),
            rideRequest('req-2', 'trip-b', PASSENGER.id, 'cancelled'),
            rideRequest('req-3', 'trip-c', PASSENGER.id, 'pending'),
          ]);
        httpMock
          .expectOne(`${API}/trips?id:in=trip-a,trip-b,trip-c`)
          .flush([
            tripRecord('trip-a', { departureAt: '2099-01-15T09:10:00.000Z' }),
            tripRecord('trip-b', { departureAt: '2099-01-15T09:20:00.000Z', status: 'cancelled' }),
            tripRecord('trip-c'),
          ]);
        httpMock
          .expectOne(`${API}/users?id:in=user-driver-3`)
          .flush([profile('user-driver-3', 'Carlos', 'Souza')]);
        httpMock
          .expectOne(`${API}/cancellations?rideRequestId:in=req-1,req-2`)
          .flush([
            cancellation('cancel-1', { rideRequestId: 'req-1' }, PASSENGER.id, PASSENGER_REASON),
          ]);
        httpMock
          .expectOne(`${API}/cancellations?tripId:in=trip-a,trip-b`)
          .flush([cancellation('cancel-2', { tripId: 'trip-b' }, 'user-driver-3', DRIVER_REASON)]);

        expect(outcome.error).toBeNull();
        expect(shown(outcome.summaries)).toEqual([
          {
            id: 'req-1',
            situation: 'cancelled-by-passenger',
            cancellationReason: PASSENGER_REASON,
          },
          { id: 'req-2', situation: 'cancelled-by-driver', cancellationReason: DRIVER_REASON },
          { id: 'req-3', situation: 'pending', cancellationReason: null },
        ]);
      });

      it('should show in "Pedidos recebidos" who cancelled each request and the reason, and null for the others', () => {
        const outcome = list(service.listReceivedRequests());

        httpMock.expectOne(`${API}/trips?driverId=${PASSENGER.id}`).flush([
          tripRecord('trip-a', { driverId: PASSENGER.id, departureAt: '2099-01-15T09:10:00.000Z' }),
          tripRecord('trip-b', {
            driverId: PASSENGER.id,
            departureAt: '2099-01-15T09:20:00.000Z',
            status: 'cancelled',
          }),
        ]);
        httpMock
          .expectOne(`${API}/rideRequests?tripId:in=trip-a,trip-b`)
          .flush([
            rideRequest('req-1', 'trip-a', 'user-rider-5', 'cancelled'),
            rideRequest('req-2', 'trip-a', 'user-rider-6', 'accepted'),
            rideRequest('req-3', 'trip-b', 'user-rider-6', 'cancelled'),
          ]);
        httpMock
          .expectOne(`${API}/users?id:in=user-rider-5,user-rider-6`)
          .flush([
            profile('user-rider-5', 'Davi', 'Rocha'),
            profile('user-rider-6', 'Eva', 'Melo'),
          ]);
        httpMock
          .expectOne(`${API}/cancellations?rideRequestId:in=req-1,req-3`)
          .flush([
            cancellation('cancel-1', { rideRequestId: 'req-1' }, 'user-rider-5', PASSENGER_REASON),
          ]);
        httpMock
          .expectOne(`${API}/cancellations?tripId:in=trip-a,trip-b`)
          .flush([cancellation('cancel-2', { tripId: 'trip-b' }, PASSENGER.id, DRIVER_REASON)]);

        expect(outcome.error).toBeNull();
        expect(shown(outcome.summaries)).toEqual([
          {
            id: 'req-1',
            situation: 'cancelled-by-passenger',
            cancellationReason: PASSENGER_REASON,
          },
          { id: 'req-2', situation: 'confirmed', cancellationReason: null },
          { id: 'req-3', situation: 'cancelled-by-driver', cancellationReason: DRIVER_REASON },
        ]);
      });

      it('should keep the passenger cancellation of a request when the driver later cancels the trip', () => {
        const outcome = list(service.listMyRequests());

        httpMock
          .expectOne(`${API}/rideRequests?passengerId=${PASSENGER.id}`)
          .flush([rideRequest('req-1', 'trip-a', PASSENGER.id, 'cancelled')]);
        httpMock
          .expectOne(`${API}/trips?id:in=trip-a`)
          .flush([tripRecord('trip-a', { status: 'cancelled' })]);
        httpMock
          .expectOne(`${API}/users?id:in=user-driver-3`)
          .flush([profile('user-driver-3', 'Carlos', 'Souza')]);
        httpMock
          .expectOne(`${API}/cancellations?rideRequestId:in=req-1`)
          .flush([
            cancellation('cancel-1', { rideRequestId: 'req-1' }, PASSENGER.id, PASSENGER_REASON),
          ]);
        httpMock
          .expectOne(`${API}/cancellations?tripId:in=trip-a`)
          .flush([cancellation('cancel-2', { tripId: 'trip-a' }, 'user-driver-3', DRIVER_REASON)]);

        expect(shown(outcome.summaries)).toEqual([
          {
            id: 'req-1',
            situation: 'cancelled-by-passenger',
            cancellationReason: PASSENGER_REASON,
          },
        ]);
      });

      it('should show the passenger cancellation of a cancelled request, not an automatic one left over by an interrupted auto-cancelling (CA9, CA10)', () => {
        const outcome = list(service.listMyRequests());

        httpMock
          .expectOne(`${API}/rideRequests?passengerId=${PASSENGER.id}`)
          .flush([rideRequest('req-1', 'trip-a', PASSENGER.id, 'cancelled')]);
        httpMock.expectOne(`${API}/trips?id:in=trip-a`).flush([tripRecord('trip-a')]);
        httpMock
          .expectOne(`${API}/users?id:in=user-driver-3`)
          .flush([profile('user-driver-3', 'Carlos', 'Souza')]);
        httpMock.expectOne(`${API}/cancellations?rideRequestId:in=req-1`).flush([
          {
            id: 'cancel-auto',
            actorId: null,
            rideRequestId: 'req-1',
            tripId: null,
            reason: null,
            cancelledAt: NOW.toISOString(),
            isAutomatic: true,
            isLate: false,
          } satisfies Cancellation,
          cancellation('cancel-1', { rideRequestId: 'req-1' }, PASSENGER.id, PASSENGER_REASON),
        ]);
        httpMock.expectOne(`${API}/cancellations?tripId:in=trip-a`).flush([]);

        expect(shown(outcome.summaries)).toEqual([
          {
            id: 'req-1',
            situation: 'cancelled-by-passenger',
            cancellationReason: PASSENGER_REASON,
          },
        ]);
      });

      it('should keep a cancelled request as cancelled after the departure, not as expired', () => {
        const outcome = list(service.listMyRequests());

        httpMock
          .expectOne(`${API}/rideRequests?passengerId=${PASSENGER.id}`)
          .flush([rideRequest('req-1', 'trip-a', PASSENGER.id, 'cancelled')]);
        httpMock
          .expectOne(`${API}/trips?id:in=trip-a`)
          .flush([tripRecord('trip-a', { departureAt: '2099-01-15T08:59:00.000Z' })]);
        httpMock
          .expectOne(`${API}/users?id:in=user-driver-3`)
          .flush([profile('user-driver-3', 'Carlos', 'Souza')]);
        httpMock.expectOne(`${API}/cancellations?rideRequestId:in=req-1`).flush([]);
        httpMock
          .expectOne(`${API}/cancellations?tripId:in=trip-a`)
          .flush([cancellation('cancel-2', { tripId: 'trip-a' }, 'user-driver-3', DRIVER_REASON)]);

        expect(shown(outcome.summaries)).toEqual([
          { id: 'req-1', situation: 'cancelled-by-driver', cancellationReason: DRIVER_REASON },
        ]);
      });

      it('should not read cancellations when no request is cancelled', () => {
        const outcome = list(service.listMyRequests());

        httpMock
          .expectOne(`${API}/rideRequests?passengerId=${PASSENGER.id}`)
          .flush([rideRequest('req-1', 'trip-a', PASSENGER.id, 'auto-cancelled')]);
        httpMock.expectOne(`${API}/trips?id:in=trip-a`).flush([tripRecord('trip-a')]);
        httpMock
          .expectOne(`${API}/users?id:in=user-driver-3`)
          .flush([profile('user-driver-3', 'Carlos', 'Souza')]);

        expect(shown(outcome.summaries)).toEqual([
          { id: 'req-1', situation: 'auto-cancelled', cancellationReason: null },
        ]);
        // O afterEach confere que nenhuma leitura de `/cancellations` ficou pendente.
      });

      it('should treat a cancelled request without a saved cancellation as a defect, not as RIDE_FAILED', () => {
        const outcome = list(service.listMyRequests());

        httpMock
          .expectOne(`${API}/rideRequests?passengerId=${PASSENGER.id}`)
          .flush([rideRequest('req-1', 'trip-a', PASSENGER.id, 'cancelled')]);
        httpMock.expectOne(`${API}/trips?id:in=trip-a`).flush([tripRecord('trip-a')]);
        httpMock
          .expectOne(`${API}/users?id:in=user-driver-3`)
          .flush([profile('user-driver-3', 'Carlos', 'Souza')]);
        httpMock.expectOne(`${API}/cancellations?rideRequestId:in=req-1`).flush([]);
        httpMock.expectOne(`${API}/cancellations?tripId:in=trip-a`).flush([]);

        expect(outcome.error).toBeInstanceOf(Error);
        expect(outcome.summaries).toBeNull();
      });

      it('should turn a failure while reading the cancellations into RIDE_FAILED', () => {
        const outcome = list(service.listMyRequests());

        httpMock
          .expectOne(`${API}/rideRequests?passengerId=${PASSENGER.id}`)
          .flush([rideRequest('req-1', 'trip-a', PASSENGER.id, 'cancelled')]);
        httpMock.expectOne(`${API}/trips?id:in=trip-a`).flush([tripRecord('trip-a')]);
        httpMock
          .expectOne(`${API}/users?id:in=user-driver-3`)
          .flush([profile('user-driver-3', 'Carlos', 'Souza')]);
        // As duas leituras de cancelamentos saem juntas; basta uma falhar.
        httpMock.expectOne(`${API}/cancellations?tripId:in=trip-a`).flush([]);
        httpMock
          .expectOne(`${API}/cancellations?rideRequestId:in=req-1`)
          .flush(null, { status: 500, statusText: 'Server Error' });

        expect(outcome.error).toEqual({
          code: 'RIDE_FAILED',
          message: RIDE_FAILED_MESSAGE,
        } satisfies RideServiceError);
        expect(outcome.summaries).toBeNull();
      });
    });
  });

  describe('deciding a request', () => {
    const RIDER = 'user-rider-5';
    /** Saída exatamente 15 minutos depois de `NOW`. */
    const LAST_MINUTE = '2099-01-15T09:15:00.000Z';
    const ACTIVE_FILTER = 'status:in=pending,awaiting-confirmation';

    function pendingRequest(overrides: Partial<RideRequest> = {}): RideRequest {
      return {
        id: 'req-1',
        tripId: 'trip-a',
        passengerId: RIDER,
        status: 'pending',
        requestedAt: '2099-01-14T20:00:00.000Z',
        decidedAt: null,
        ...overrides,
      };
    }

    /** Viagem da pessoa da sessão, que decide como motorista. */
    function ownTrip(overrides: Record<string, unknown> = {}): Record<string, unknown> {
      return tripRecord('trip-a', { driverId: PASSENGER.id, ...overrides });
    }

    function reservation(id: string, rideRequestId: string): Record<string, unknown> {
      return {
        id,
        rideRequestId,
        tripId: 'trip-a',
        passengerId: `rider-of-${rideRequestId}`,
        confirmedAt: '2099-01-14T21:00:00.000Z',
        status: 'confirmed',
        attendanceConfirmedAt: null,
        participated: null,
      };
    }

    const confirmedOnTrip = `${API}/reservations?tripId=trip-a&status=confirmed`;
    const riderActiveRequests = `${API}/rideRequests?passengerId=${RIDER}&${ACTIVE_FILTER}`;

    /** Decide e devolve o que chegou: o pedido atualizado ou o erro. */
    function decide(source: Observable<RideRequest>): {
      saved: RideRequest | null;
      error: unknown;
    } {
      const outcome: { saved: RideRequest | null; error: unknown } = { saved: null, error: null };
      source.subscribe({
        next: (saved) => (outcome.saved = saved),
        error: (error: unknown) => (outcome.error = error),
      });
      return outcome;
    }

    /** Responde às leituras do aceite: pedido, viagem e reservas confirmadas da viagem. */
    function flushAcceptReads(
      request: RideRequest,
      trip: Record<string, unknown>,
      reservations: Record<string, unknown>[] = [],
    ): void {
      httpMock.expectOne(`${API}/rideRequests/${request.id}`).flush(request);
      httpMock.expectOne(`${API}/trips/trip-a`).flush(trip);
      httpMock.expectOne(confirmedOnTrip).flush(reservations);
    }

    /** Nada foi gravado: nem reserva, nem mudança de pedido. */
    function expectNothingWritten(): void {
      expect(httpMock.match((req) => req.method !== 'GET')).toEqual([]);
    }

    /** Viagem cancelada (US11) ou que já saiu (`active`, `completed`): o erro de cada uma. */
    const TRIP_STATUS_REFUSALS = [
      ['cancelled', 'TRIP_CANCELLED', TRIP_CANCELLED_MESSAGE],
      ['active', 'TRIP_DEPARTED', TRIP_DEPARTED_MESSAGE],
      ['completed', 'TRIP_DEPARTED', TRIP_DEPARTED_MESSAGE],
    ] as const;

    /** Cancelamento automático esperado de um pedido (CA9): sem autor, sem motivo, nunca tardio. */
    function automaticCancellation(rideRequestId: string): Omit<Cancellation, 'id'> {
      return {
        actorId: null,
        rideRequestId,
        tripId: null,
        reason: null,
        cancelledAt: NOW.toISOString(),
        isAutomatic: true,
        isLate: false,
      };
    }

    /**
     * Responde ao cancelamento automático dos pedidos `ids` (CA5, CA9): a leitura dos cancelamentos
     * já gravados, a gravação dos que faltam e, por último, a mudança de cada pedido.
     */
    function flushAutoCancelling(ids: string[], alreadySaved: Cancellation[] = []): void {
      httpMock
        .expectOne(`${API}/cancellations?rideRequestId:in=${ids.join(',')}`)
        .flush(alreadySaved);
      const missing = ids.filter(
        (id) => !alreadySaved.some((saved) => saved.rideRequestId === id && saved.isAutomatic),
      );
      const posts = httpMock.match(
        (req) => req.method === 'POST' && req.url === `${API}/cancellations`,
      );
      expect(posts.map((post) => post.request.body)).toEqual(missing.map(automaticCancellation));
      for (const post of posts) {
        post.flush({ id: `can-${post.request.body.rideRequestId}`, ...post.request.body });
      }
      for (const id of ids) {
        const cancel = httpMock.expectOne(`${API}/rideRequests/${id}`);
        expect(cancel.request.method).toBe('PATCH');
        expect(cancel.request.body).toEqual({
          status: 'auto-cancelled',
          decidedAt: NOW.toISOString(),
        });
        cancel.flush({});
      }
    }

    describe('accept', () => {
      it('should create the reservation, accept the request and auto-cancel the other active requests at the same time (CA3, CA5)', () => {
        const outcome = decide(service.accept('req-1'));

        flushAcceptReads(pendingRequest(), ownTrip(), [reservation('res-9', 'req-9')]);

        const post = httpMock.expectOne(`${API}/reservations`);
        expect(post.request.method).toBe('POST');
        expect(post.request.body).toEqual({
          rideRequestId: 'req-1',
          tripId: 'trip-a',
          passengerId: RIDER,
          confirmedAt: NOW.toISOString(),
          status: 'confirmed',
          attendanceConfirmedAt: null,
          participated: null,
        });
        post.flush({ id: 'res-1', ...post.request.body });

        const accept = httpMock.expectOne(`${API}/rideRequests/req-1`);
        expect(accept.request.method).toBe('PATCH');
        expect(accept.request.body).toEqual({ status: 'accepted', decidedAt: NOW.toISOString() });
        const accepted = pendingRequest({ status: 'accepted', decidedAt: NOW.toISOString() });
        accept.flush(accepted);

        httpMock
          .expectOne(riderActiveRequests)
          .flush([
            pendingRequest(),
            pendingRequest({ id: 'req-2', tripId: 'trip-b' }),
            pendingRequest({ id: 'req-3', tripId: 'trip-c', status: 'awaiting-confirmation' }),
            pendingRequest({ id: 'req-4', tripId: 'trip-d' }),
          ]);
        httpMock
          .expectOne(`${API}/trips?id:in=trip-b,trip-c,trip-d`)
          .flush([
            tripRecord('trip-b', { driverId: 'user-driver-4' }),
            tripRecord('trip-c', { driverId: 'user-driver-6' }),
            tripRecord('trip-d', { departureAt: '2099-01-15T11:30:00.000Z' }),
          ]);
        flushAutoCancelling(['req-2', 'req-3']);
        // Outro horário não é tocado.
        httpMock.expectNone(`${API}/rideRequests/req-4`);

        expect(outcome.error).toBeNull();
        expect(outcome.saved).toEqual(accepted);
      });

      it('should accept without reading other trips when the passenger has no other active request', () => {
        const outcome = decide(service.accept('req-1'));

        flushAcceptReads(pendingRequest(), ownTrip());
        httpMock.expectOne(`${API}/reservations`).flush({ id: 'res-1' });
        httpMock
          .expectOne(`${API}/rideRequests/req-1`)
          .flush(pendingRequest({ status: 'accepted' }));
        httpMock.expectOne(riderActiveRequests).flush([pendingRequest()]);

        expect(outcome.error).toBeNull();
        expect(outcome.saved?.status).toBe('accepted');
      });

      it.each([
        ['exactly 15 minutes before', LAST_MINUTE],
        ['less than 15 minutes before', '2099-01-15T09:05:00.000Z'],
      ])(
        'should only move the request to awaiting-confirmation when accepted %s the departure (CA4)',
        (_label, departureAt) => {
          const outcome = decide(service.accept('req-1'));

          flushAcceptReads(pendingRequest(), ownTrip({ departureAt }));

          const patch = httpMock.expectOne(`${API}/rideRequests/req-1`);
          expect(patch.request.method).toBe('PATCH');
          expect(patch.request.body).toEqual({
            status: 'awaiting-confirmation',
            decidedAt: NOW.toISOString(),
          });
          const awaiting = pendingRequest({
            status: 'awaiting-confirmation',
            decidedAt: NOW.toISOString(),
          });
          patch.flush(awaiting);

          expect(outcome.saved).toEqual(awaiting);
          // Sem reserva e sem cancelar os outros pedidos: a vaga só é ocupada se o passageiro confirmar.
          httpMock.expectNone(`${API}/reservations`);
          httpMock.expectNone(riderActiveRequests);
        },
      );

      it('should confirm when a bit more than 15 minutes are left (CA3)', () => {
        const outcome = decide(service.accept('req-1'));

        flushAcceptReads(pendingRequest(), ownTrip({ departureAt: '2099-01-15T09:15:00.001Z' }));
        httpMock.expectOne(`${API}/reservations`).flush({ id: 'res-1' });
        httpMock
          .expectOne(`${API}/rideRequests/req-1`)
          .flush(pendingRequest({ status: 'accepted' }));
        httpMock.expectOne(riderActiveRequests).flush([]);

        expect(outcome.saved?.status).toBe('accepted');
      });

      it.each([
        ['more than 15 minutes', DEPARTURE],
        ['15 minutes or less', LAST_MINUTE],
      ])(
        'should refuse a full trip with TRIP_FULL, without writing, with %s left (CA7)',
        (_label, departureAt) => {
          const outcome = decide(service.accept('req-1'));

          flushAcceptReads(pendingRequest(), ownTrip({ departureAt, offeredSeats: 2 }), [
            reservation('res-8', 'req-8'),
            reservation('res-9', 'req-9'),
          ]);

          expect(outcome.error).toEqual({
            code: 'TRIP_FULL',
            message: TRIP_FULL_MESSAGE,
          } satisfies RideServiceError);
          expect(TRIP_FULL_MESSAGE).toBe('Não há mais vagas nesta viagem.');
          expectNothingWritten();
        },
      );

      it.each(TRIP_STATUS_REFUSALS)(
        'should refuse a trip whose status is %s with %s, without writing (CA7, US11)',
        (status, code, message) => {
          const outcome = decide(service.accept('req-1'));

          flushAcceptReads(pendingRequest(), ownTrip({ status }));

          expect(outcome.error).toEqual({ code, message } satisfies RideServiceError);
          expectNothingWritten();
        },
      );

      it.each([
        ['at the departure time', NOW.toISOString()],
        ['after the departure time', '2099-01-15T08:59:00.000Z'],
      ])(
        'should refuse a pending request %s with TRIP_DEPARTED, without writing (CA8)',
        (_label, departureAt) => {
          const outcome = decide(service.accept('req-1'));

          flushAcceptReads(pendingRequest(), ownTrip({ departureAt }));

          expect(outcome.error).toEqual({
            code: 'TRIP_DEPARTED',
            message: TRIP_DEPARTED_MESSAGE,
          } satisfies RideServiceError);
          expectNothingWritten();
        },
      );

      it('should not duplicate the reservation when retrying after the request update failed', () => {
        const first = decide(service.accept('req-1'));
        flushAcceptReads(pendingRequest(), ownTrip({ offeredSeats: 1 }));
        httpMock.expectOne(`${API}/reservations`).flush({ id: 'res-1' });
        httpMock
          .expectOne(`${API}/rideRequests/req-1`)
          .flush(null, { status: 0, statusText: 'Unknown Error' });
        expect((first.error as RideServiceError).code).toBe('RIDE_FAILED');

        // A reserva gravada pela metade ocupa a única vaga, mas é deste mesmo pedido.
        const retry = decide(service.accept('req-1'));
        flushAcceptReads(pendingRequest(), ownTrip({ offeredSeats: 1 }), [
          reservation('res-1', 'req-1'),
        ]);
        httpMock.expectNone(`${API}/reservations`);
        const accept = httpMock.expectOne(`${API}/rideRequests/req-1`);
        expect(accept.request.method).toBe('PATCH');
        accept.flush(pendingRequest({ status: 'accepted' }));
        httpMock.expectOne(riderActiveRequests).flush([]);

        expect(retry.error).toBeNull();
        expect(retry.saved?.status).toBe('accepted');
      });

      it('should finish as accepted, not awaiting-confirmation, when the retry with 15 minutes or less finds the reservation already saved (CA4)', () => {
        const first = decide(service.accept('req-1'));
        flushAcceptReads(pendingRequest(), ownTrip());
        httpMock.expectOne(`${API}/reservations`).flush({ id: 'res-1' });
        httpMock
          .expectOne(`${API}/rideRequests/req-1`)
          .flush(null, { status: 0, statusText: 'Unknown Error' });
        expect((first.error as RideServiceError).code).toBe('RIDE_FAILED');

        // A decisão foi tomada com mais de 15 minutos; a nova tentativa já cai na última hora.
        const retry = decide(service.accept('req-1'));
        flushAcceptReads(pendingRequest(), ownTrip({ departureAt: LAST_MINUTE }), [
          reservation('res-1', 'req-1'),
        ]);
        httpMock.expectNone(`${API}/reservations`);
        const accept = httpMock.expectOne(`${API}/rideRequests/req-1`);
        expect(accept.request.body).toEqual({ status: 'accepted', decidedAt: NOW.toISOString() });
        accept.flush(pendingRequest({ status: 'accepted' }));
        httpMock.expectOne(riderActiveRequests).flush([]);

        expect(retry.error).toBeNull();
        expect(retry.saved?.status).toBe('accepted');
      });

      it('should only finish the auto-cancelling when retrying after it failed on an accepted request (CA5)', () => {
        const first = decide(service.accept('req-1'));
        flushAcceptReads(pendingRequest(), ownTrip());
        httpMock.expectOne(`${API}/reservations`).flush({ id: 'res-1' });
        const accepted = pendingRequest({ status: 'accepted', decidedAt: NOW.toISOString() });
        httpMock.expectOne(`${API}/rideRequests/req-1`).flush(accepted);
        httpMock
          .expectOne(riderActiveRequests)
          .flush(null, { status: 0, statusText: 'Unknown Error' });
        expect((first.error as RideServiceError).code).toBe('RIDE_FAILED');

        const retry = decide(service.accept('req-1'));
        flushAcceptReads(accepted, ownTrip(), [reservation('res-1', 'req-1')]);
        httpMock
          .expectOne(riderActiveRequests)
          .flush([pendingRequest({ id: 'req-2', tripId: 'trip-b' })]);
        httpMock.expectOne(`${API}/trips?id:in=trip-b`).flush([tripRecord('trip-b')]);
        flushAutoCancelling(['req-2']);
        // Nem reserva repetida, nem nova mudança do pedido já aceito.
        httpMock.expectNone(`${API}/reservations`);
        httpMock.expectNone(`${API}/rideRequests/req-1`);

        expect(retry.error).toBeNull();
        expect(retry.saved).toEqual(accepted);
      });

      it.each([
        ['reading the request', 0],
        ['reading the trip', 1],
        ['saving the reservation', 2],
        ['accepting the request', 3],
        ['reading the other requests', 4],
        ['reading the other trips', 5],
        ['reading the saved cancellations', 6],
        ['saving the automatic cancellation', 7],
        ['auto-cancelling another request', 8],
      ])('should turn a failure while %s into RIDE_FAILED', (_label, failingStep) => {
        const outcome = decide(service.accept('req-1'));
        const steps: [string, unknown][] = [
          [`${API}/rideRequests/req-1`, pendingRequest()],
          [`${API}/trips/trip-a`, ownTrip()],
          [`${API}/reservations`, { id: 'res-1' }],
          [`${API}/rideRequests/req-1`, pendingRequest({ status: 'accepted' })],
          [riderActiveRequests, [pendingRequest({ id: 'req-2', tripId: 'trip-b' })]],
          [`${API}/trips?id:in=trip-b`, [tripRecord('trip-b')]],
          [`${API}/cancellations?rideRequestId:in=req-2`, []],
          [`${API}/cancellations`, { id: 'can-1' }],
          [`${API}/rideRequests/req-2`, {}],
        ];

        for (const [index, [url, body]] of steps.entries()) {
          if (index === failingStep) {
            httpMock.expectOne(url).flush(null, { status: 500, statusText: 'Server Error' });
            break;
          }
          httpMock.expectOne(url).flush(body as object);
          if (index === 1) {
            httpMock.expectOne(confirmedOnTrip).flush([]);
          }
        }
        // A leitura das reservas pode já ter saído junto com a da viagem.
        httpMock.match(confirmedOnTrip);

        expect(outcome.error).toEqual({
          code: 'RIDE_FAILED',
          message: RIDE_FAILED_MESSAGE,
        } satisfies RideServiceError);
        expect(outcome.saved).toBeNull();
      });

      it('should treat accepting a request on a trip of someone else as a defect, without writing', () => {
        const outcome = decide(service.accept('req-1'));

        flushAcceptReads(pendingRequest(), tripRecord('trip-a'));

        expect(outcome.error).toBeInstanceOf(Error);
        expectNothingWritten();
      });

      it.each(['awaiting-confirmation', 'accepted', 'declined', 'auto-cancelled'] as const)(
        'should treat accepting a request that is %s as a defect, without writing',
        (status) => {
          const outcome = decide(service.accept('req-1'));

          flushAcceptReads(pendingRequest({ status }), ownTrip());

          expect(outcome.error).toBeInstanceOf(Error);
          expectNothingWritten();
        },
      );

      it('should treat accepting without a session as a defect, without contacting the server', () => {
        currentUser.set(null);
        isSignedIn.set(false);

        const outcome = decide(service.accept('req-1'));

        expect(outcome.error).toBeInstanceOf(Error);
        httpMock.expectNone(`${API}/rideRequests/req-1`);
      });
    });

    describe('decline', () => {
      it('should move the request to declined with decidedAt, without a reservation (CA6)', () => {
        const outcome = decide(service.decline('req-1'));

        httpMock.expectOne(`${API}/rideRequests/req-1`).flush(pendingRequest());
        httpMock.expectOne(`${API}/trips/trip-a`).flush(ownTrip());
        const patch = httpMock.expectOne(`${API}/rideRequests/req-1`);
        expect(patch.request.method).toBe('PATCH');
        expect(patch.request.body).toEqual({ status: 'declined', decidedAt: NOW.toISOString() });
        const declined = pendingRequest({ status: 'declined', decidedAt: NOW.toISOString() });
        patch.flush(declined);

        expect(outcome.error).toBeNull();
        expect(outcome.saved).toEqual(declined);
        httpMock.expectNone(`${API}/reservations`);
      });

      it.each([
        ['at the departure time', NOW.toISOString()],
        ['after the departure time', '2099-01-15T08:59:00.000Z'],
      ])(
        'should refuse declining a pending request %s with TRIP_DEPARTED, without writing (CA8)',
        (_label, departureAt) => {
          const outcome = decide(service.decline('req-1'));

          httpMock.expectOne(`${API}/rideRequests/req-1`).flush(pendingRequest());
          httpMock.expectOne(`${API}/trips/trip-a`).flush(ownTrip({ departureAt }));

          expect(outcome.error).toEqual({
            code: 'TRIP_DEPARTED',
            message: TRIP_DEPARTED_MESSAGE,
          } satisfies RideServiceError);
          expectNothingWritten();
        },
      );

      it.each([
        ['reading the request', 0],
        ['reading the trip', 1],
        ['declining the request', 2],
      ])('should turn a failure while %s into RIDE_FAILED', (_label, failingStep) => {
        const outcome = decide(service.decline('req-1'));
        const steps: [string, object][] = [
          [`${API}/rideRequests/req-1`, pendingRequest()],
          [`${API}/trips/trip-a`, ownTrip()],
          [`${API}/rideRequests/req-1`, pendingRequest({ status: 'declined' })],
        ];

        for (const [index, [url, body]] of steps.entries()) {
          if (index === failingStep) {
            httpMock.expectOne(url).flush(null, { status: 0, statusText: 'Unknown Error' });
            break;
          }
          httpMock.expectOne(url).flush(body);
        }

        expect(outcome.error).toEqual({
          code: 'RIDE_FAILED',
          message: RIDE_FAILED_MESSAGE,
        } satisfies RideServiceError);
      });

      it('should treat declining a request on a trip of someone else as a defect, without writing', () => {
        const outcome = decide(service.decline('req-1'));

        httpMock.expectOne(`${API}/rideRequests/req-1`).flush(pendingRequest());
        httpMock.expectOne(`${API}/trips/trip-a`).flush(tripRecord('trip-a'));

        expect(outcome.error).toBeInstanceOf(Error);
        expectNothingWritten();
      });

      it.each(['awaiting-confirmation', 'accepted', 'declined', 'auto-cancelled'] as const)(
        'should treat declining a request that is %s as a defect, without writing',
        (status) => {
          const outcome = decide(service.decline('req-1'));

          httpMock.expectOne(`${API}/rideRequests/req-1`).flush(pendingRequest({ status }));
          httpMock.expectOne(`${API}/trips/trip-a`).flush(ownTrip());

          expect(outcome.error).toBeInstanceOf(Error);
          expectNothingWritten();
        },
      );
    });

    describe('last-minute confirmation (passenger)', () => {
      /** Pedido da pessoa da sessão, aceito pelo motorista na última hora. */
      function awaitingRequest(overrides: Partial<RideRequest> = {}): RideRequest {
        return pendingRequest({
          passengerId: PASSENGER.id,
          status: 'awaiting-confirmation',
          decidedAt: '2099-01-15T08:50:00.000Z',
          ...overrides,
        });
      }

      /** Viagem de outro motorista, saindo na última hora. */
      function lastMinuteTrip(overrides: Record<string, unknown> = {}): Record<string, unknown> {
        return tripRecord('trip-a', { departureAt: LAST_MINUTE, ...overrides });
      }

      const myActiveRequests = `${API}/rideRequests?passengerId=${PASSENGER.id}&${ACTIVE_FILTER}`;

      describe('confirm', () => {
        it('should create the reservation with attendanceConfirmedAt, accept the request and auto-cancel the other active requests at the same time (CA4, CA5)', () => {
          const outcome = decide(service.confirm('req-1'));

          flushAcceptReads(awaitingRequest(), lastMinuteTrip(), [reservation('res-9', 'req-9')]);

          const post = httpMock.expectOne(`${API}/reservations`);
          expect(post.request.method).toBe('POST');
          expect(post.request.body).toEqual({
            rideRequestId: 'req-1',
            tripId: 'trip-a',
            passengerId: PASSENGER.id,
            confirmedAt: NOW.toISOString(),
            status: 'confirmed',
            attendanceConfirmedAt: NOW.toISOString(),
            participated: null,
          });
          post.flush({ id: 'res-1', ...post.request.body });

          const accept = httpMock.expectOne(`${API}/rideRequests/req-1`);
          expect(accept.request.method).toBe('PATCH');
          expect(accept.request.body).toEqual({ status: 'accepted', decidedAt: NOW.toISOString() });
          const accepted = awaitingRequest({ status: 'accepted', decidedAt: NOW.toISOString() });
          accept.flush(accepted);

          httpMock
            .expectOne(myActiveRequests)
            .flush([
              awaitingRequest(),
              awaitingRequest({ id: 'req-2', tripId: 'trip-b', status: 'pending' }),
              awaitingRequest({ id: 'req-3', tripId: 'trip-c' }),
              awaitingRequest({ id: 'req-4', tripId: 'trip-d', status: 'pending' }),
            ]);
          httpMock
            .expectOne(`${API}/trips?id:in=trip-b,trip-c,trip-d`)
            .flush([
              tripRecord('trip-b', { driverId: 'user-driver-4', departureAt: LAST_MINUTE }),
              tripRecord('trip-c', { driverId: 'user-driver-6', departureAt: LAST_MINUTE }),
              tripRecord('trip-d', { departureAt: DEPARTURE }),
            ]);
          flushAutoCancelling(['req-2', 'req-3']);
          // Outro horário não é tocado.
          httpMock.expectNone(`${API}/rideRequests/req-4`);

          expect(outcome.error).toBeNull();
          expect(outcome.saved).toEqual(accepted);
        });

        it('should record each auto-cancelled request as automatic, without actor, reason or infraction, with less than 15 minutes left (CA9)', () => {
          const soon = '2099-01-15T09:05:00.000Z';
          const outcome = decide(service.confirm('req-1'));

          flushAcceptReads(awaitingRequest(), lastMinuteTrip({ departureAt: soon }));
          httpMock.expectOne(`${API}/reservations`).flush({ id: 'res-1' });
          const accepted = awaitingRequest({ status: 'accepted', decidedAt: NOW.toISOString() });
          httpMock.expectOne(`${API}/rideRequests/req-1`).flush(accepted);
          httpMock
            .expectOne(myActiveRequests)
            .flush([
              awaitingRequest({ id: 'req-2', tripId: 'trip-b', status: 'pending' }),
              awaitingRequest({ id: 'req-3', tripId: 'trip-c' }),
            ]);
          httpMock
            .expectOne(`${API}/trips?id:in=trip-b,trip-c`)
            .flush([
              tripRecord('trip-b', { departureAt: soon }),
              tripRecord('trip-c', { departureAt: soon }),
            ]);

          // Um cancelamento por pedido, gravado antes da mudança de situação.
          flushAutoCancelling(['req-2', 'req-3']);

          // Nenhuma infração e nenhum contador mexido (RN19).
          httpMock.expectNone((req) => req.url.startsWith(`${API}/infractions`));
          httpMock.expectNone((req) => req.url.startsWith(`${API}/users`));
          expect(outcome.error).toBeNull();
          expect(outcome.saved).toEqual(accepted);
        });

        it('should not duplicate the automatic cancellation when retrying after the auto-cancelling failed (CA9, CA10)', () => {
          const first = decide(service.confirm('req-1'));
          flushAcceptReads(awaitingRequest(), lastMinuteTrip());
          httpMock.expectOne(`${API}/reservations`).flush({ id: 'res-1' });
          const accepted = awaitingRequest({ status: 'accepted', decidedAt: NOW.toISOString() });
          httpMock.expectOne(`${API}/rideRequests/req-1`).flush(accepted);
          const other = awaitingRequest({ id: 'req-2', tripId: 'trip-b', status: 'pending' });
          httpMock.expectOne(myActiveRequests).flush([other]);
          httpMock
            .expectOne(`${API}/trips?id:in=trip-b`)
            .flush([tripRecord('trip-b', { departureAt: LAST_MINUTE })]);
          httpMock.expectOne(`${API}/cancellations?rideRequestId:in=req-2`).flush([]);
          const post = httpMock.expectOne(`${API}/cancellations`);
          expect(post.request.body).toEqual(automaticCancellation('req-2'));
          const saved: Cancellation = { id: 'can-1', ...automaticCancellation('req-2') };
          post.flush(saved);
          httpMock
            .expectOne(`${API}/rideRequests/req-2`)
            .flush(null, { status: 0, statusText: 'Unknown Error' });
          expect((first.error as RideServiceError).code).toBe('RIDE_FAILED');

          const retry = decide(service.confirm('req-1'));
          flushAcceptReads(accepted, lastMinuteTrip(), [reservation('res-1', 'req-1')]);
          httpMock.expectOne(myActiveRequests).flush([other]);
          httpMock
            .expectOne(`${API}/trips?id:in=trip-b`)
            .flush([tripRecord('trip-b', { departureAt: LAST_MINUTE })]);
          // O cancelamento já gravado é reaproveitado: só a mudança do pedido é refeita.
          flushAutoCancelling(['req-2'], [saved]);

          expect(retry.error).toBeNull();
          expect(retry.saved).toEqual(accepted);
        });

        it('should record the automatic cancellation even when a manual one was left over by an interrupted cancelling (CA9, CA10)', () => {
          const outcome = decide(service.confirm('req-1'));
          flushAcceptReads(awaitingRequest(), lastMinuteTrip());
          httpMock.expectOne(`${API}/reservations`).flush({ id: 'res-1' });
          const accepted = awaitingRequest({ status: 'accepted', decidedAt: NOW.toISOString() });
          httpMock.expectOne(`${API}/rideRequests/req-1`).flush(accepted);
          const other = awaitingRequest({ id: 'req-2', tripId: 'trip-b', status: 'pending' });
          httpMock.expectOne(myActiveRequests).flush([other]);
          httpMock
            .expectOne(`${API}/trips?id:in=trip-b`)
            .flush([tripRecord('trip-b', { departureAt: LAST_MINUTE })]);
          // Cancelamento manual cujo PATCH final não chegou: não é o registro desta operação.
          const manual: Cancellation = {
            id: 'can-manual',
            actorId: PASSENGER.id,
            rideRequestId: 'req-2',
            tripId: null,
            reason: 'Minha aula foi cancelada hoje',
            cancelledAt: NOW.toISOString(),
            isAutomatic: false,
            isLate: false,
          };

          flushAutoCancelling(['req-2'], [manual]);

          expect(outcome.error).toBeNull();
          expect(outcome.saved).toEqual(accepted);
        });

        it('should refuse a full trip with TRIP_FULL, without writing (CA7)', () => {
          const outcome = decide(service.confirm('req-1'));

          flushAcceptReads(awaitingRequest(), lastMinuteTrip({ offeredSeats: 2 }), [
            reservation('res-8', 'req-8'),
            reservation('res-9', 'req-9'),
          ]);

          expect(outcome.error).toEqual({
            code: 'TRIP_FULL',
            message: TRIP_FULL_MESSAGE,
          } satisfies RideServiceError);
          expectNothingWritten();
        });

        it.each(TRIP_STATUS_REFUSALS)(
          'should refuse a trip whose status is %s with %s, without writing (CA7, US11)',
          (status, code, message) => {
            const outcome = decide(service.confirm('req-1'));

            flushAcceptReads(awaitingRequest(), lastMinuteTrip({ status }));

            expect(outcome.error).toEqual({ code, message } satisfies RideServiceError);
            expectNothingWritten();
          },
        );

        it.each([
          ['at the departure time', NOW.toISOString()],
          ['after the departure time', '2099-01-15T08:59:00.000Z'],
        ])(
          'should refuse confirming %s with TRIP_DEPARTED, without writing (CA8)',
          (_label, departureAt) => {
            const outcome = decide(service.confirm('req-1'));

            flushAcceptReads(awaitingRequest(), lastMinuteTrip({ departureAt }));

            expect(outcome.error).toEqual({
              code: 'TRIP_DEPARTED',
              message: TRIP_DEPARTED_MESSAGE,
            } satisfies RideServiceError);
            expectNothingWritten();
          },
        );

        it('should not duplicate the reservation when retrying after the request update failed', () => {
          const first = decide(service.confirm('req-1'));
          flushAcceptReads(awaitingRequest(), lastMinuteTrip({ offeredSeats: 1 }));
          httpMock.expectOne(`${API}/reservations`).flush({ id: 'res-1' });
          httpMock
            .expectOne(`${API}/rideRequests/req-1`)
            .flush(null, { status: 0, statusText: 'Unknown Error' });
          expect((first.error as RideServiceError).code).toBe('RIDE_FAILED');

          // A reserva gravada pela metade ocupa a única vaga, mas é deste mesmo pedido.
          const retry = decide(service.confirm('req-1'));
          flushAcceptReads(awaitingRequest(), lastMinuteTrip({ offeredSeats: 1 }), [
            reservation('res-1', 'req-1'),
          ]);
          httpMock.expectNone(`${API}/reservations`);
          const accept = httpMock.expectOne(`${API}/rideRequests/req-1`);
          expect(accept.request.body).toEqual({ status: 'accepted', decidedAt: NOW.toISOString() });
          accept.flush(awaitingRequest({ status: 'accepted' }));
          httpMock.expectOne(myActiveRequests).flush([]);

          expect(retry.error).toBeNull();
          expect(retry.saved?.status).toBe('accepted');
        });

        it('should only finish the auto-cancelling when retrying after it failed on an accepted request (CA5)', () => {
          const first = decide(service.confirm('req-1'));
          flushAcceptReads(awaitingRequest(), lastMinuteTrip());
          httpMock.expectOne(`${API}/reservations`).flush({ id: 'res-1' });
          const accepted = awaitingRequest({ status: 'accepted', decidedAt: NOW.toISOString() });
          httpMock.expectOne(`${API}/rideRequests/req-1`).flush(accepted);
          httpMock
            .expectOne(myActiveRequests)
            .flush(null, { status: 0, statusText: 'Unknown Error' });
          expect((first.error as RideServiceError).code).toBe('RIDE_FAILED');

          const retry = decide(service.confirm('req-1'));
          flushAcceptReads(accepted, lastMinuteTrip(), [reservation('res-1', 'req-1')]);
          httpMock
            .expectOne(myActiveRequests)
            .flush([awaitingRequest({ id: 'req-2', tripId: 'trip-b', status: 'pending' })]);
          httpMock
            .expectOne(`${API}/trips?id:in=trip-b`)
            .flush([tripRecord('trip-b', { departureAt: LAST_MINUTE })]);
          flushAutoCancelling(['req-2']);
          // Nem reserva repetida, nem nova mudança do pedido já aceito.
          httpMock.expectNone(`${API}/reservations`);
          httpMock.expectNone(`${API}/rideRequests/req-1`);

          expect(retry.error).toBeNull();
          expect(retry.saved).toEqual(accepted);
        });

        it.each([
          ['reading the request', 0],
          ['reading the trip', 1],
          ['saving the reservation', 2],
          ['accepting the request', 3],
          ['reading the other requests', 4],
        ])('should turn a failure while %s into RIDE_FAILED', (_label, failingStep) => {
          const outcome = decide(service.confirm('req-1'));
          const steps: [string, unknown][] = [
            [`${API}/rideRequests/req-1`, awaitingRequest()],
            [`${API}/trips/trip-a`, lastMinuteTrip()],
            [`${API}/reservations`, { id: 'res-1' }],
            [`${API}/rideRequests/req-1`, awaitingRequest({ status: 'accepted' })],
            [myActiveRequests, []],
          ];

          for (const [index, [url, body]] of steps.entries()) {
            if (index === failingStep) {
              httpMock.expectOne(url).flush(null, { status: 500, statusText: 'Server Error' });
              break;
            }
            httpMock.expectOne(url).flush(body as object);
            if (index === 1) {
              httpMock.expectOne(confirmedOnTrip).flush([]);
            }
          }
          // A leitura das reservas pode já ter saído junto com a da viagem.
          httpMock.match(confirmedOnTrip);

          expect(outcome.error).toEqual({
            code: 'RIDE_FAILED',
            message: RIDE_FAILED_MESSAGE,
          } satisfies RideServiceError);
          expect(outcome.saved).toBeNull();
        });

        it('should treat confirming a request of someone else as a defect, without writing', () => {
          const outcome = decide(service.confirm('req-1'));

          flushAcceptReads(awaitingRequest({ passengerId: RIDER }), lastMinuteTrip());

          expect(outcome.error).toBeInstanceOf(Error);
          expectNothingWritten();
        });

        it.each(['pending', 'accepted', 'declined', 'auto-cancelled'] as const)(
          'should treat confirming a request that is %s, without its reservation, as a defect, without writing',
          (status) => {
            const outcome = decide(service.confirm('req-1'));

            flushAcceptReads(awaitingRequest({ status }), lastMinuteTrip());

            expect(outcome.error).toBeInstanceOf(Error);
            expectNothingWritten();
          },
        );

        it('should treat confirming without a session as a defect, without contacting the server', () => {
          currentUser.set(null);
          isSignedIn.set(false);

          const outcome = decide(service.confirm('req-1'));

          expect(outcome.error).toBeInstanceOf(Error);
          httpMock.expectNone(`${API}/rideRequests/req-1`);
        });
      });

      describe('refuse', () => {
        it('should move the request to declined with decidedAt, without a reservation (CA6)', () => {
          const outcome = decide(service.refuse('req-1'));

          httpMock.expectOne(`${API}/rideRequests/req-1`).flush(awaitingRequest());
          httpMock.expectOne(`${API}/trips/trip-a`).flush(lastMinuteTrip());
          const patch = httpMock.expectOne(`${API}/rideRequests/req-1`);
          expect(patch.request.method).toBe('PATCH');
          expect(patch.request.body).toEqual({ status: 'declined', decidedAt: NOW.toISOString() });
          const declined = awaitingRequest({ status: 'declined', decidedAt: NOW.toISOString() });
          patch.flush(declined);

          expect(outcome.error).toBeNull();
          expect(outcome.saved).toEqual(declined);
          httpMock.expectNone(`${API}/reservations`);
          httpMock.expectNone(myActiveRequests);
        });

        it.each([
          ['at the departure time', NOW.toISOString()],
          ['after the departure time', '2099-01-15T08:59:00.000Z'],
        ])(
          'should refuse refusing %s with TRIP_DEPARTED, without writing (CA8)',
          (_label, departureAt) => {
            const outcome = decide(service.refuse('req-1'));

            httpMock.expectOne(`${API}/rideRequests/req-1`).flush(awaitingRequest());
            httpMock.expectOne(`${API}/trips/trip-a`).flush(lastMinuteTrip({ departureAt }));

            expect(outcome.error).toEqual({
              code: 'TRIP_DEPARTED',
              message: TRIP_DEPARTED_MESSAGE,
            } satisfies RideServiceError);
            expectNothingWritten();
          },
        );

        it.each([
          ['reading the request', 0],
          ['reading the trip', 1],
          ['refusing the request', 2],
        ])('should turn a failure while %s into RIDE_FAILED', (_label, failingStep) => {
          const outcome = decide(service.refuse('req-1'));
          const steps: [string, object][] = [
            [`${API}/rideRequests/req-1`, awaitingRequest()],
            [`${API}/trips/trip-a`, lastMinuteTrip()],
            [`${API}/rideRequests/req-1`, awaitingRequest({ status: 'declined' })],
          ];

          for (const [index, [url, body]] of steps.entries()) {
            if (index === failingStep) {
              httpMock.expectOne(url).flush(null, { status: 0, statusText: 'Unknown Error' });
              break;
            }
            httpMock.expectOne(url).flush(body);
          }

          expect(outcome.error).toEqual({
            code: 'RIDE_FAILED',
            message: RIDE_FAILED_MESSAGE,
          } satisfies RideServiceError);
        });

        it('should treat refusing a request of someone else as a defect, without writing', () => {
          const outcome = decide(service.refuse('req-1'));

          httpMock
            .expectOne(`${API}/rideRequests/req-1`)
            .flush(awaitingRequest({ passengerId: RIDER }));
          httpMock.expectOne(`${API}/trips/trip-a`).flush(lastMinuteTrip());

          expect(outcome.error).toBeInstanceOf(Error);
          expectNothingWritten();
        });

        it.each(['pending', 'accepted', 'declined', 'auto-cancelled'] as const)(
          'should treat refusing a request that is %s as a defect, without writing',
          (status) => {
            const outcome = decide(service.refuse('req-1'));

            httpMock.expectOne(`${API}/rideRequests/req-1`).flush(awaitingRequest({ status }));
            httpMock.expectOne(`${API}/trips/trip-a`).flush(lastMinuteTrip());

            expect(outcome.error).toBeInstanceOf(Error);
            expectNothingWritten();
          },
        );
      });
    });
  });

  describe('confirmedVehicle (CA10)', () => {
    const CONFIRMED_URL = `${API}/reservations?tripId=trip-a&passengerId=${PASSENGER.id}&status=confirmed`;

    function confirmedReservation(): Record<string, unknown> {
      return {
        id: 'res-1',
        rideRequestId: 'req-1',
        tripId: 'trip-a',
        passengerId: PASSENGER.id,
        confirmedAt: '2099-01-14T10:00:00.000Z',
        status: 'confirmed',
        attendanceConfirmedAt: null,
        participated: null,
      };
    }

    /** A linha da tabela `vehicles` do Supabase com só as colunas pedidas (#36, CA4). */
    const VEHICLE_ROW = { license_plate: 'XYZ9K88', color: 'Branco' };

    /** Deixa a resposta do Supabase de mentira chegar ao serviço. */
    const settle = () => new Promise<void>((resolve) => setTimeout(resolve));

    function load(tripId = 'trip-a'): { vehicle: unknown; error: unknown; done: boolean } {
      const outcome: { vehicle: unknown; error: unknown; done: boolean } = {
        vehicle: undefined,
        error: null,
        done: false,
      };
      service.confirmedVehicle(tripId).subscribe({
        next: (vehicle) => (outcome.vehicle = vehicle),
        error: (error: unknown) => (outcome.error = error),
        complete: () => (outcome.done = true),
      });
      return outcome;
    }

    /** Responde à reserva confirmada e à viagem antes da saída; sobra a leitura do veículo. */
    function reachVehicle(): void {
      httpMock.expectOne(CONFIRMED_URL).flush([confirmedReservation()]);
      httpMock.expectOne(`${API}/trips/trip-a`).flush(tripRecord('trip-a'));
    }

    function expectVehicleQuery() {
      const query = database.expectOne('vehicles', 'select');
      expect(query.columns).toBe('license_plate,color');
      expect(query.filters).toEqual([{ column: 'id', value: 'vehicle-3' }]);
      return query;
    }

    it('should give only plate and color, read from Supabase, to the passenger with a confirmed reservation before departure (#36 CA4)', async () => {
      const outcome = load();

      reachVehicle();
      expectVehicleQuery().respond([VEHICLE_ROW]);
      await settle();

      expect(outcome.vehicle).toEqual({ licensePlate: 'XYZ9K88', color: 'Branco' });
      expect(outcome.error).toBeNull();
      expect(outcome.done).toBe(true);
      httpMock.expectNone(`${API}/vehicles/vehicle-3`);
    });

    it('should normalize to RIDE_FAILED when the vehicle is not in Supabase, as the missing vehicle did before', async () => {
      const outcome = load();

      reachVehicle();
      expectVehicleQuery().respond([]);
      await settle();

      expect(outcome.error).toEqual({
        code: 'RIDE_FAILED',
        message: RIDE_FAILED_MESSAGE,
      } satisfies RideServiceError);
      expect(outcome.vehicle).toBeUndefined();
      expect(outcome.done).toBe(false);
    });

    it('should give null, without reading the trip or calling Supabase, when the person has no confirmed reservation on the trip', () => {
      const outcome = load();

      httpMock.expectOne(CONFIRMED_URL).flush([]);

      expect(outcome.vehicle).toBeNull();
      expect(outcome.error).toBeNull();
      httpMock.expectNone(`${API}/trips/trip-a`);
      expect(database.from).not.toHaveBeenCalled();
    });

    it.each([
      ['at the departure time', NOW.toISOString()],
      ['after the departure', '2099-01-15T08:00:00.000Z'],
    ])('should give null %s, without calling Supabase', (_label, departureAt) => {
      const outcome = load();

      httpMock.expectOne(CONFIRMED_URL).flush([confirmedReservation()]);
      httpMock.expectOne(`${API}/trips/trip-a`).flush(tripRecord('trip-a', { departureAt }));

      expect(outcome.vehicle).toBeNull();
      expect(outcome.error).toBeNull();
      expect(database.from).not.toHaveBeenCalled();
    });

    it.each([
      ['the reservations', 0],
      ['the trip', 1],
    ])('should normalize a failure reading %s to RIDE_FAILED', (_label, failingStep) => {
      const outcome = load();
      const steps = [
        () => httpMock.expectOne(CONFIRMED_URL),
        () => httpMock.expectOne(`${API}/trips/trip-a`),
      ];
      const answers = [[confirmedReservation()]];

      for (let step = 0; step < failingStep; step++) {
        steps[step]().flush(answers[step]);
      }
      steps[failingStep]().error(new ProgressEvent('error'));

      expect(outcome.error).toEqual({
        code: 'RIDE_FAILED',
        message: RIDE_FAILED_MESSAGE,
      } satisfies RideServiceError);
      expect(outcome.vehicle).toBeUndefined();
    });

    it.each([
      ['refuses the query', (query: ReturnType<typeof expectVehicleQuery>) => query.fail()],
      ['is unreachable', (query: ReturnType<typeof expectVehicleQuery>) => query.reject()],
    ])(
      'should normalize to RIDE_FAILED when Supabase %s reading the vehicle',
      async (_label, answer) => {
        const outcome = load();

        reachVehicle();
        answer(expectVehicleQuery());
        await settle();

        expect(outcome.error).toEqual({
          code: 'RIDE_FAILED',
          message: RIDE_FAILED_MESSAGE,
        } satisfies RideServiceError);
        expect(outcome.vehicle).toBeUndefined();
      },
    );

    it('should treat a call without a signed-in person as a defect, without querying', () => {
      currentUser.set(null);
      isSignedIn.set(false);

      const outcome = load();

      expect(outcome.error).toBeInstanceOf(Error);
      expect(isRideServiceError(outcome.error)).toBe(false);
      httpMock.expectNone(() => true);
      expect(database.from).not.toHaveBeenCalled();
    });
  });
});

describe('isRideServiceError', () => {
  it.each([
    'RIDE_FAILED',
    'TRIP_FULL',
    'TRIP_CANCELLED',
    'TRIP_DEPARTED',
    'ALREADY_REQUESTED',
    'OWN_TRIP',
  ])('recognizes the normalized error %s', (code) => {
    expect(isRideServiceError({ code, message: 'Mensagem' })).toBe(true);
  });

  it.each([
    ['an unknown code', { code: 'ROUTE_FAILED', message: 'Mensagem' }],
    ['a missing message', { code: 'TRIP_FULL' }],
    ['a plain Error', new Error('boom')],
    ['null', null],
    ['a string', 'TRIP_FULL'],
  ])('treats %s as an internal defect', (_, error) => {
    expect(isRideServiceError(error)).toBe(false);
  });
});
