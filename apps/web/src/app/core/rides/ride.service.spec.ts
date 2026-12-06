import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Observable } from 'rxjs';
import { AccountPermissions, AuthService, deriveAccountPermissions } from '../auth/auth';
import { User } from '../auth/auth.model';
import { RideRequest, RideRequestSummary, RideServiceError } from './ride.model';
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
  });
});
