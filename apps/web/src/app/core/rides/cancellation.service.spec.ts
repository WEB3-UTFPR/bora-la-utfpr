import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../auth/auth';
import { User } from '../auth/auth.model';
import { Cancellation, CancellationResult, CancellationServiceError } from './cancellation.model';
import {
  ALREADY_CANCELLED_MESSAGE,
  CancellationService,
  INVALID_REASON_MESSAGE,
  isCancellationServiceError,
} from './cancellation.service';
import { RideRequest, Reservation } from './ride.model';
import { RIDE_CLOCK, RIDE_FAILED_MESSAGE, TRIP_DEPARTED_MESSAGE } from './ride.service';

const API = 'http://localhost:3000';

/** "Agora" dos testes. */
const NOW = new Date('2099-01-15T09:00:00.000Z');
const DEPARTURE = '2099-01-15T10:30:00.000Z';
const REASON = 'não vou conseguir ir';

/** Perfil da sessão: de propósito, não é nenhuma conta de demonstração do `db.json`. */
const PASSENGER: User = {
  id: 'user-session-11',
  firstName: 'Bia',
  lastName: 'Lima',
  authUserId: 'auth-session-11',
  recoveryStreak: 0,
  infractionCount: 0,
  blockCount: 0,
};

function rideRequest(overrides: Partial<RideRequest> = {}): RideRequest {
  return {
    id: 'req-1',
    tripId: 'trip-a',
    passengerId: PASSENGER.id,
    status: 'pending',
    requestedAt: '2099-01-14T09:00:00.000Z',
    decidedAt: null,
    ...overrides,
  };
}

function tripRecord(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'trip-a',
    driverId: 'user-driver-3',
    vehicleId: 'vehicle-3',
    origin: 'Centro, Guarapuava',
    destination: 'UTFPR Campus Guarapuava',
    departureAt: DEPARTURE,
    offeredSeats: 3,
    status: 'scheduled',
    ...overrides,
  };
}

function savedCancellation(overrides: Partial<Cancellation> = {}): Cancellation {
  return {
    id: 'cancellation-1',
    actorId: PASSENGER.id,
    rideRequestId: 'req-1',
    tripId: null,
    reason: REASON,
    cancelledAt: NOW.toISOString(),
    isAutomatic: false,
    isLate: false,
    ...overrides,
  };
}

describe('CancellationService', () => {
  let service: CancellationService;
  let httpMock: HttpTestingController;
  // Sessão simulada: só o que o serviço lê do AuthService.
  const currentUser = signal<User | null>(null);
  const isSignedIn = signal(false);

  beforeEach(() => {
    currentUser.set(PASSENGER);
    isSignedIn.set(true);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { currentUser, isSignedIn } },
        { provide: RIDE_CLOCK, useValue: () => new Date(NOW) },
      ],
    });

    service = TestBed.inject(CancellationService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  /** Cancela o pedido e devolve o que chegou: o resultado ou o erro. */
  function cancel(
    requestId: string,
    reason: string,
  ): { result: CancellationResult | null; error: unknown } {
    const outcome: { result: CancellationResult | null; error: unknown } = {
      result: null,
      error: null,
    };
    service.cancelRequest(requestId, reason).subscribe({
      next: (result) => (outcome.result = result),
      error: (error: unknown) => (outcome.error = error),
    });
    return outcome;
  }

  /** Responde às leituras do pedido, da viagem e do cancelamento já gravado para o pedido. */
  function flushReads(
    request: RideRequest,
    trip: Record<string, unknown> = tripRecord(),
    cancellations: Cancellation[] = [],
  ): void {
    httpMock.expectOne(`${API}/rideRequests/${request.id}`).flush(request);
    httpMock.expectOne(`${API}/trips/${request.tripId}`).flush(trip);
    httpMock.expectOne(`${API}/cancellations?rideRequestId=${request.id}`).flush(cancellations);
  }

  describe('cancelRequest', () => {
    it('should record the cancellation of a pending request and then cancel it, without an infraction (CA1)', () => {
      const outcome = cancel('req-1', REASON);

      flushReads(rideRequest());
      const post = httpMock.expectOne(`${API}/cancellations`);
      expect(post.request.method).toBe('POST');
      expect(post.request.body).toEqual({
        actorId: PASSENGER.id,
        rideRequestId: 'req-1',
        tripId: null,
        reason: REASON,
        cancelledAt: NOW.toISOString(),
        isAutomatic: false,
        isLate: false,
      });
      // O pedido só muda depois que o cancelamento está gravado (plano, ordem das gravações).
      httpMock.expectNone(`${API}/rideRequests/req-1`);
      post.flush(savedCancellation());

      const patch = httpMock.expectOne(`${API}/rideRequests/req-1`);
      expect(patch.request.method).toBe('PATCH');
      expect(patch.request.body).toEqual({
        status: 'cancelled',
        decidedAt: NOW.toISOString(),
      });
      patch.flush(rideRequest({ status: 'cancelled', decidedAt: NOW.toISOString() }));

      expect(outcome.result).toEqual({ infractionRecorded: false } satisfies CancellationResult);
      expect(outcome.error).toBeNull();
      // Pedido pendente não gera infração nem mexe no contador (CA1, CA7).
      httpMock.expectNone((req) => req.url.includes('/infractions'));
      httpMock.expectNone((req) => req.url.includes('/users'));
    });

    it('should save the reason without the surrounding spaces (RN14)', () => {
      cancel('req-1', `   ${REASON}  `);

      flushReads(rideRequest());
      const post = httpMock.expectOne(`${API}/cancellations`);
      expect((post.request.body as Cancellation).reason).toBe(REASON);
      post.flush(savedCancellation());
      httpMock.expectOne(`${API}/rideRequests/req-1`).flush(rideRequest({ status: 'cancelled' }));
    });

    it.each(['', '   ', 'não vou', 'não  vou '])(
      'should refuse the reason "%s" with INVALID_REASON, without contacting the server (CA6)',
      (reason) => {
        const outcome = cancel('req-1', reason);

        httpMock.expectNone(() => true);
        expect(outcome.error).toEqual({
          code: 'INVALID_REASON',
          message: INVALID_REASON_MESSAGE,
        } satisfies CancellationServiceError);
        expect(INVALID_REASON_MESSAGE).toBe('Informe um motivo com pelo menos três palavras.');
      },
    );

    it('should refuse an already cancelled request with ALREADY_CANCELLED, without writing anything (CA11)', () => {
      const outcome = cancel('req-1', REASON);

      flushReads(rideRequest({ status: 'cancelled' }), tripRecord(), [savedCancellation()]);

      httpMock.expectNone((req) => req.method !== 'GET');
      expect(outcome.error).toEqual({
        code: 'ALREADY_CANCELLED',
        message: ALREADY_CANCELLED_MESSAGE,
      } satisfies CancellationServiceError);
      expect(ALREADY_CANCELLED_MESSAGE).toBe('Este compromisso já foi cancelado.');
    });

    it('should refuse an automatically cancelled request with ALREADY_CANCELLED, without writing anything (CA11)', () => {
      const outcome = cancel('req-1', REASON);

      flushReads(rideRequest({ status: 'auto-cancelled' }), tripRecord(), [
        savedCancellation({ actorId: null, reason: null, isAutomatic: true }),
      ]);

      httpMock.expectNone((req) => req.method !== 'GET');
      expect(outcome.error).toEqual({
        code: 'ALREADY_CANCELLED',
        message: ALREADY_CANCELLED_MESSAGE,
      } satisfies CancellationServiceError);
    });

    it.each([NOW.toISOString(), '2099-01-15T08:59:00.000Z'])(
      'should refuse with TRIP_DEPARTED when the departure (%s) is not in the future, without writing anything (CA11)',
      (departureAt) => {
        const outcome = cancel('req-1', REASON);

        flushReads(rideRequest(), tripRecord({ departureAt }));

        httpMock.expectNone((req) => req.method !== 'GET');
        expect(outcome.error).toEqual({
          code: 'TRIP_DEPARTED',
          message: TRIP_DEPARTED_MESSAGE,
        } satisfies CancellationServiceError);
      },
    );

    it("should treat cancelling someone else's request as a defect, without writing anything", () => {
      const outcome = cancel('req-1', REASON);

      flushReads(rideRequest({ passengerId: 'user-other-9' }));

      httpMock.expectNone((req) => req.method !== 'GET');
      expect(outcome.error).toBeInstanceOf(Error);
      expect(isCancellationServiceError(outcome.error)).toBe(false);
    });

    it('should treat cancelling without a session as a defect, without contacting the server', () => {
      isSignedIn.set(false);
      currentUser.set(null);

      const outcome = cancel('req-1', REASON);

      httpMock.expectNone(() => true);
      expect(outcome.error).toBeInstanceOf(Error);
      expect(isCancellationServiceError(outcome.error)).toBe(false);
    });

    it.each([
      { step: 'reading the request', status: 0 },
      { step: 'reading the request', status: 500 },
    ])('should turn a failure while $step (HTTP $status) into RIDE_FAILED (CA10)', ({ status }) => {
      const outcome = cancel('req-1', REASON);

      httpMock
        .expectOne(`${API}/rideRequests/req-1`)
        .flush(null, { status, statusText: status === 0 ? 'Unknown Error' : 'Server Error' });

      expect(outcome.error).toEqual({
        code: 'RIDE_FAILED',
        message: RIDE_FAILED_MESSAGE,
      } satisfies CancellationServiceError);
    });

    it('should turn a failure while recording the cancellation into RIDE_FAILED and leave the request as it was (CA10)', () => {
      const outcome = cancel('req-1', REASON);

      flushReads(rideRequest());
      httpMock
        .expectOne(`${API}/cancellations`)
        .flush(null, { status: 0, statusText: 'Unknown Error' });

      httpMock.expectNone(`${API}/rideRequests/req-1`);
      expect(outcome.error).toEqual({
        code: 'RIDE_FAILED',
        message: RIDE_FAILED_MESSAGE,
      } satisfies CancellationServiceError);
    });

    it('should reuse the cancellation already recorded when retrying after the request step failed (CA10)', () => {
      const first = cancel('req-1', REASON);
      flushReads(rideRequest());
      httpMock.expectOne(`${API}/cancellations`).flush(savedCancellation());
      httpMock
        .expectOne(`${API}/rideRequests/req-1`)
        .flush(null, { status: 500, statusText: 'Server Error' });
      expect((first.error as CancellationServiceError).code).toBe('RIDE_FAILED');

      const retry = cancel('req-1', REASON);
      flushReads(rideRequest(), tripRecord(), [savedCancellation()]);

      // Nenhum cancelamento repetido: só falta mudar o pedido.
      httpMock.expectNone(`${API}/cancellations`);
      const patch = httpMock.expectOne(`${API}/rideRequests/req-1`);
      expect(patch.request.method).toBe('PATCH');
      expect(patch.request.body).toEqual({ status: 'cancelled', decidedAt: NOW.toISOString() });
      patch.flush(rideRequest({ status: 'cancelled' }));

      expect(retry.result).toEqual({ infractionRecorded: false });
      expect(retry.error).toBeNull();
    });
  });

  describe('cancelRequest on a confirmed reservation', () => {
    /** Saída a 14 minutos de `NOW`: cancelamento tardio (RN15). */
    const LATE_DEPARTURE = '2099-01-15T09:14:00.000Z';
    /** Saída a exatamente 15 minutos de `NOW`: ainda não é tardio. */
    const LIMIT_DEPARTURE = '2099-01-15T09:15:00.000Z';

    function reservation(overrides: Partial<Reservation> = {}): Reservation {
      return {
        id: 'res-1',
        rideRequestId: 'req-1',
        tripId: 'trip-a',
        passengerId: PASSENGER.id,
        confirmedAt: '2099-01-14T10:00:00.000Z',
        status: 'confirmed',
        attendanceConfirmedAt: null,
        participated: null,
        ...overrides,
      };
    }

    function infraction(overrides: Record<string, unknown> = {}): Record<string, unknown> {
      return {
        id: 'infraction-1',
        userId: PASSENGER.id,
        cancellationId: 'cancellation-1',
        createdAt: NOW.toISOString(),
        ...overrides,
      };
    }

    /** Leituras do pedido aceito: as de sempre e a reserva confirmada dele. */
    function flushAcceptedReads(
      trip: Record<string, unknown>,
      cancellations: Cancellation[] = [],
      reservations: Reservation[] = [reservation()],
    ): void {
      flushReads(rideRequest({ status: 'accepted' }), trip, cancellations);
      httpMock
        .expectOne(`${API}/reservations?rideRequestId=req-1&status=confirmed`)
        .flush(reservations);
    }

    /** Passo (3): a reserva deixa de ser confirmada e a vaga volta (CA2). */
    function expectReservationCancelled(): void {
      httpMock.expectNone(`${API}/rideRequests/req-1`);
      const patch = httpMock.expectOne(`${API}/reservations/res-1`);
      expect(patch.request.method).toBe('PATCH');
      expect(patch.request.body).toEqual({ status: 'cancelled' });
      patch.flush(reservation({ status: 'cancelled' }));
    }

    /** Passo (4), o último: o pedido passa a `cancelled`. */
    function expectRequestCancelled(): void {
      const patch = httpMock.expectOne(`${API}/rideRequests/req-1`);
      expect(patch.request.method).toBe('PATCH');
      expect(patch.request.body).toEqual({ status: 'cancelled', decidedAt: NOW.toISOString() });
      patch.flush(rideRequest({ status: 'cancelled', decidedAt: NOW.toISOString() }));
    }

    /** Passo (2): procura a infração do cancelamento e recalcula o contador pela contagem. */
    function expectInfractionCounted(
      existing: Record<string, unknown>[],
      allOfPassenger: Record<string, unknown>[],
    ): void {
      httpMock.expectOne(`${API}/infractions?cancellationId=cancellation-1`).flush(existing);
      if (existing.length === 0) {
        const post = httpMock.expectOne(
          (req) => req.method === 'POST' && req.url === `${API}/infractions`,
        );
        expect(post.request.body).toEqual({
          userId: PASSENGER.id,
          cancellationId: 'cancellation-1',
          createdAt: NOW.toISOString(),
        });
        post.flush(infraction());
      } else {
        httpMock.expectNone((req) => req.method === 'POST' && req.url === `${API}/infractions`);
      }
      httpMock.expectOne(`${API}/infractions?userId=${PASSENGER.id}`).flush(allOfPassenger);
      const patch = httpMock.expectOne(`${API}/users/${PASSENGER.id}`);
      expect(patch.request.method).toBe('PATCH');
      expect(patch.request.body).toEqual({ infractionCount: allOfPassenger.length });
      patch.flush({ ...PASSENGER, infractionCount: allOfPassenger.length });
    }

    it('should cancel the reservation and then the request, freeing the seat, without an infraction when 15 minutes or more remain (CA2, CA7)', () => {
      const outcome = cancel('req-1', REASON);

      flushAcceptedReads(tripRecord());
      const post = httpMock.expectOne(`${API}/cancellations`);
      expect((post.request.body as Cancellation).isLate).toBe(false);
      expect((post.request.body as Cancellation).rideRequestId).toBe('req-1');
      post.flush(savedCancellation());

      expectReservationCancelled();
      expectRequestCancelled();

      expect(outcome.result).toEqual({ infractionRecorded: false } satisfies CancellationResult);
      expect(outcome.error).toBeNull();
      httpMock.expectNone((req) => req.url.includes('/infractions'));
      httpMock.expectNone((req) => req.url.includes('/users'));
    });

    it('should not record an infraction with exactly 15 minutes left (CA7)', () => {
      const outcome = cancel('req-1', REASON);

      flushAcceptedReads(tripRecord({ departureAt: LIMIT_DEPARTURE }));
      const post = httpMock.expectOne(`${API}/cancellations`);
      expect((post.request.body as Cancellation).isLate).toBe(false);
      post.flush(savedCancellation());
      httpMock.expectNone((req) => req.url.includes('/infractions'));
      expectReservationCancelled();
      expectRequestCancelled();

      expect(outcome.result).toEqual({ infractionRecorded: false });
    });

    it('should record a late cancellation, its infraction and the recounted infractionCount before cancelling the reservation (CA7)', () => {
      const outcome = cancel('req-1', REASON);

      flushAcceptedReads(tripRecord({ departureAt: LATE_DEPARTURE }));
      const post = httpMock.expectOne(`${API}/cancellations`);
      expect(post.request.body).toEqual({
        actorId: PASSENGER.id,
        rideRequestId: 'req-1',
        tripId: null,
        reason: REASON,
        cancelledAt: NOW.toISOString(),
        isAutomatic: false,
        isLate: true,
      });
      httpMock.expectNone(`${API}/reservations/res-1`);
      post.flush(savedCancellation({ isLate: true }));

      // Duas infrações antigas e a nova: o contador é a contagem, não o valor da sessão + 1.
      httpMock.expectNone(`${API}/reservations/res-1`);
      expectInfractionCounted(
        [],
        [infraction({ id: 'old-1' }), infraction({ id: 'old-2' }), infraction()],
      );
      expectReservationCancelled();
      expectRequestCancelled();

      expect(outcome.result).toEqual({ infractionRecorded: true } satisfies CancellationResult);
      expect(outcome.error).toBeNull();
    });

    it('should not record an infraction for a pending request, even late (CA7)', () => {
      const outcome = cancel('req-1', REASON);

      flushReads(rideRequest(), tripRecord({ departureAt: LATE_DEPARTURE }));
      const post = httpMock.expectOne(`${API}/cancellations`);
      expect((post.request.body as Cancellation).isLate).toBe(false);
      post.flush(savedCancellation());
      expectRequestCancelled();

      expect(outcome.result).toEqual({ infractionRecorded: false });
      httpMock.expectNone((req) => req.url.includes('/infractions'));
      httpMock.expectNone((req) => req.url.includes('/reservations'));
    });

    it('should turn a failure while cancelling the reservation into RIDE_FAILED and leave the request as it was (CA10)', () => {
      const outcome = cancel('req-1', REASON);

      flushAcceptedReads(tripRecord());
      httpMock.expectOne(`${API}/cancellations`).flush(savedCancellation());
      httpMock
        .expectOne(`${API}/reservations/res-1`)
        .flush(null, { status: 0, statusText: 'Unknown Error' });

      httpMock.expectNone(`${API}/rideRequests/req-1`);
      expect(outcome.error).toEqual({
        code: 'RIDE_FAILED',
        message: RIDE_FAILED_MESSAGE,
      } satisfies CancellationServiceError);
    });

    it('should not duplicate the infraction nor count it twice when retrying after the counter step failed (CA10)', () => {
      const first = cancel('req-1', REASON);
      flushAcceptedReads(tripRecord({ departureAt: LATE_DEPARTURE }));
      httpMock.expectOne(`${API}/cancellations`).flush(savedCancellation({ isLate: true }));
      httpMock.expectOne(`${API}/infractions?cancellationId=cancellation-1`).flush([]);
      httpMock
        .expectOne((req) => req.method === 'POST' && req.url === `${API}/infractions`)
        .flush(infraction());
      httpMock.expectOne(`${API}/infractions?userId=${PASSENGER.id}`).flush([infraction()]);
      httpMock
        .expectOne(`${API}/users/${PASSENGER.id}`)
        .flush(null, { status: 500, statusText: 'Server Error' });
      httpMock.expectNone(`${API}/reservations/res-1`);
      expect((first.error as CancellationServiceError).code).toBe('RIDE_FAILED');

      const retry = cancel('req-1', REASON);
      flushAcceptedReads(tripRecord({ departureAt: LATE_DEPARTURE }), [
        savedCancellation({ isLate: true }),
      ]);
      httpMock.expectNone(`${API}/cancellations`);
      expectInfractionCounted([infraction()], [infraction()]);
      expectReservationCancelled();
      expectRequestCancelled();

      expect(retry.result).toEqual({ infractionRecorded: true });
      expect(retry.error).toBeNull();
    });

    it('should only finish the request when retrying after the reservation was already cancelled, reusing the infraction (CA10)', () => {
      const retry = cancel('req-1', REASON);

      // A reserva já foi cancelada na tentativa anterior: a consulta de confirmadas não a traz.
      flushAcceptedReads(
        tripRecord({ departureAt: LATE_DEPARTURE }),
        [savedCancellation({ isLate: true })],
        [],
      );
      expectInfractionCounted([infraction()], [infraction()]);
      httpMock.expectNone(`${API}/reservations/res-1`);
      expectRequestCancelled();

      expect(retry.result).toEqual({ infractionRecorded: true });
    });

    it('should keep the lateness decided on the first attempt when retrying (CA10)', () => {
      const retry = cancel('req-1', REASON);

      // A primeira tentativa foi com folga; a nova, já dentro dos 15 minutos, não pune.
      flushAcceptedReads(tripRecord({ departureAt: LATE_DEPARTURE }), [
        savedCancellation({ isLate: false }),
      ]);
      httpMock.expectNone((req) => req.url.includes('/infractions'));
      expectReservationCancelled();
      expectRequestCancelled();

      expect(retry.result).toEqual({ infractionRecorded: false });
    });
  });

  describe('isCancellationServiceError', () => {
    it.each(['INVALID_REASON', 'ALREADY_CANCELLED', 'TRIP_DEPARTED', 'RIDE_FAILED'])(
      'should recognize the %s error',
      (code) => {
        expect(isCancellationServiceError({ code, message: 'texto' })).toBe(true);
      },
    );

    it.each([
      null,
      'RIDE_FAILED',
      new Error('x'),
      { code: 'OTHER', message: 'x' },
      { code: 'RIDE_FAILED' },
    ])('should not recognize %s', (value) => {
      expect(isCancellationServiceError(value)).toBe(false);
    });
  });
});
