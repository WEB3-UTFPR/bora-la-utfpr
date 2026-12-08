import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  catchError,
  concat,
  defer,
  forkJoin,
  map,
  Observable,
  of,
  switchMap,
  throwError,
  toArray,
} from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { AuthService } from '../auth/auth';
import { hasValidReason } from './cancellation-reason';
import {
  Cancellation,
  CancellationErrorCode,
  CancellationResult,
  CancellationServiceError,
} from './cancellation.model';
import { Reservation, RideRequest, RideRequestStatus } from './ride.model';
import { hasDeparted, RIDE_CLOCK, TRIP_DEPARTED_MESSAGE, toRideFailed } from './ride.service';

export const INVALID_REASON_MESSAGE = 'Informe um motivo com pelo menos três palavras.';
export const ALREADY_CANCELLED_MESSAGE = 'Este compromisso já foi cancelado.';

/** Só o que o cancelamento lê da viagem gravada no json-server; não sai deste arquivo. */
interface TripRecord {
  id: string;
  driverId: string;
  departureAt: string;
  status: 'scheduled' | 'active' | 'completed' | 'cancelled';
  /** Programação que gerou a viagem (US06); viagens avulsas não têm. */
  recurringScheduleId?: string | null;
}

/** O que a viagem cancelada leva junto: o cancelamento já gravado para ela, reservas e pedidos. */
interface TripCommitments {
  cancellations: Cancellation[];
  reservations: Reservation[];
  requests: RideRequest[];
}

/** Só o que o cancelamento grava e lê da coleção `infractions`; não sai deste arquivo. */
interface InfractionRecord {
  id: string;
  userId: string;
  cancellationId: string;
  /** Data e hora (ISO) da infração. */
  createdAt: string;
}

/** Pedidos que a viagem cancelada leva junto (CA3); os já encerrados não são tocados. */
const TRIP_ACTIVE_REQUEST_STATUSES: readonly RideRequestStatus[] = [
  'pending',
  'awaiting-confirmation',
  'accepted',
];

/** Cancelamento tardio: menos de 15 minutos entre o cancelamento e a saída (RN15). */
const LATE_CANCELLATION_MS = 15 * 60 * 1000;

function isLateFor(trip: TripRecord, now: Date): boolean {
  return new Date(trip.departureAt).getTime() - now.getTime() < LATE_CANCELLATION_MS;
}

function cancellationError(code: CancellationErrorCode, message: string): CancellationServiceError {
  return { code, message };
}

/** Todos os códigos de `CancellationErrorCode`: o `Record` faz o compilador cobrar um código novo. */
const CANCELLATION_ERROR_CODES: Record<CancellationErrorCode, true> = {
  INVALID_REASON: true,
  ALREADY_CANCELLED: true,
  TRIP_DEPARTED: true,
  RIDE_FAILED: true,
};

/** Erro normalizado do `CancellationService`; qualquer outro é defeito interno. */
export function isCancellationServiceError(error: unknown): error is CancellationServiceError {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const { code, message } = error as { code?: unknown; message?: unknown };
  return (
    typeof code === 'string' &&
    Object.hasOwn(CANCELLATION_ERROR_CODES, code) &&
    typeof message === 'string'
  );
}

/**
 * Cancelamento de pedidos, reservas e viagens (US11).
 *
 * TODO #22: Trocar as coleções `cancellations` e `infractions` do json-server pelas tabelas do
 * Supabase na Entrega 3; as gravações em sequência feitas aqui viram uma única transação no banco.
 */
@Injectable({
  providedIn: 'root',
})
export class CancellationService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly authService = inject(AuthService);
  private readonly clock = inject(RIDE_CLOCK);

  /** Perfil da sessão; a tela só oferece o cancelamento a quem está conectado. */
  private sessionUserId(): string {
    const user = this.authService.isSignedIn() ? this.authService.currentUser() : null;
    if (!user) {
      throw new Error('Cancelamento sem pessoa conectada.');
    }
    return user.id;
  }

  /**
   * O passageiro cancela o próprio pedido pendente (CA1) ou a sua reserva confirmada (CA2).
   * Confere o motivo antes de tudo (CA6), relê o pedido, a viagem, o cancelamento já gravado para
   * o pedido e, se aceito, a reserva confirmada, e barra pedido já cancelado ou viagem que já saiu
   * (CA11). Grava (1) o cancelamento, com alvo = pedido; (2) se tardio, a infração e o
   * `infractionCount` recontado (CA7); (3) a reserva `cancelled`, liberando a vaga; e por último
   * (4) o pedido `cancelled`. Só a reserva confirmada torna o cancelamento tardio, decidido na
   * primeira tentativa. Só erro HTTP vira `RIDE_FAILED`.
   *
   * TODO #22: Sem transação no json-server: se um passo falhar, os anteriores ficam gravados e a
   * nova tentativa reaproveita o cancelamento e a infração, sem repetir registro nem contagem
   * (CA10). Na E3 tudo vira uma função do banco chamada por RPC.
   */
  cancelRequest(requestId: string, reason: string): Observable<CancellationResult> {
    return defer(() => {
      const passengerId = this.sessionUserId();
      if (!hasValidReason(reason)) {
        return throwError(() => cancellationError('INVALID_REASON', INVALID_REASON_MESSAGE));
      }

      return this.loadRequest(requestId).pipe(
        switchMap(({ request, trip, cancellations, reservations }) => {
          const now = this.clock();
          if (request.passengerId !== passengerId) {
            throw new Error(`Cancelamento do pedido ${request.id} por quem não é o passageiro.`);
          }
          if (request.status === 'cancelled' || request.status === 'auto-cancelled') {
            return throwError(() =>
              cancellationError('ALREADY_CANCELLED', ALREADY_CANCELLED_MESSAGE),
            );
          }
          if (hasDeparted(trip, now)) {
            return throwError(() => cancellationError('TRIP_DEPARTED', TRIP_DEPARTED_MESSAGE));
          }
          if (request.status !== 'pending' && request.status !== 'accepted') {
            throw new Error(`Cancelamento do pedido ${request.id}, que está ${request.status}.`);
          }

          const newCancellation: Omit<Cancellation, 'id'> = {
            actorId: passengerId,
            rideRequestId: request.id,
            tripId: null,
            reason: reason.trim(),
            cancelledAt: now.toISOString(),
            isAutomatic: false,
            isLate: reservations.length > 0 && isLateFor(trip, now),
          };
          return this.carryOut(passengerId, cancellations, newCancellation, reservations, now, () =>
            this.cancelRequestStatuses([request.id], now),
          );
        }),
      );
    });
  }

  /**
   * O motorista cancela a própria viagem (CA3). Confere o motivo antes de tudo (CA6), relê a
   * viagem, o cancelamento já gravado para ela, as reservas ainda confirmadas e os pedidos ainda
   * pendentes, aguardando ou aceitos, e barra viagem já cancelada ou que já saiu (CA11). Grava (1) o
   * cancelamento, com alvo = viagem; (2) se tardio, uma única infração para o motorista e o
   * `infractionCount` recontado (CA7, CA8); (3) as reservas `cancelled`; (4) os pedidos
   * `cancelled`; e por último a viagem `cancelled`. Só a viagem com ao menos uma reserva confirmada
   * torna o cancelamento tardio, decidido na primeira tentativa. Só erro HTTP vira `RIDE_FAILED`.
   *
   * Numa ocorrência de programação sem `onlyToday` (CA5, RN12), repete o mesmo cancelamento, com o
   * mesmo motivo, em cada ocorrência seguinte ainda agendada da mesma programação, e só depois na
   * escolhida; as anteriores e a `RecurringSchedule` não mudam. Com `onlyToday` (CA4), ou na viagem
   * avulsa, só a escolhida é cancelada. Cada viagem tem o seu cancelamento e, se tardio, a sua
   * infração (CA8); o resultado diz se alguma delas gerou infração.
   *
   * TODO #22: Sem transação no json-server: se um passo falhar, os anteriores ficam gravados e a
   * nova tentativa reaproveita o cancelamento e a infração e completa só o que falta (CA10). Como a
   * escolhida é a última, ela continua agendada até tudo terminar, e a nova tentativa volta a
   * achar as seguintes que faltaram. Na E3 tudo vira uma função do banco chamada por RPC.
   */
  cancelTrip(tripId: string, reason: string, onlyToday: boolean): Observable<CancellationResult> {
    return defer(() => {
      const driverId = this.sessionUserId();
      if (!hasValidReason(reason)) {
        return throwError(() => cancellationError('INVALID_REASON', INVALID_REASON_MESSAGE));
      }

      return this.loadTrip(tripId).pipe(
        switchMap(({ trip, ...commitments }) => {
          const now = this.clock();
          if (trip.driverId !== driverId) {
            throw new Error(`Cancelamento da viagem ${trip.id} por quem não é o motorista.`);
          }
          if (trip.status === 'cancelled') {
            return throwError(() =>
              cancellationError('ALREADY_CANCELLED', ALREADY_CANCELLED_MESSAGE),
            );
          }
          if (trip.status !== 'scheduled' || hasDeparted(trip, now)) {
            return throwError(() => cancellationError('TRIP_DEPARTED', TRIP_DEPARTED_MESSAGE));
          }

          const cancelChosen = this.cancelOneTrip(driverId, trip, reason, commitments, now);
          const scheduleId = trip.recurringScheduleId;
          if (onlyToday || !scheduleId) {
            return cancelChosen;
          }
          return this.followingOccurrences(trip, scheduleId).pipe(
            switchMap((following) =>
              concat(
                ...following.map((occurrence) =>
                  this.loadTripCommitments(occurrence.id).pipe(
                    switchMap((loaded) =>
                      this.cancelOneTrip(driverId, occurrence, reason, loaded, now),
                    ),
                  ),
                ),
                cancelChosen,
              ),
            ),
            toArray(),
            map(
              (results): CancellationResult => ({
                infractionRecorded: results.some((result) => result.infractionRecorded),
              }),
            ),
          );
        }),
      );
    });
  }

  /**
   * Cancelamento de uma viagem já conferida: grava o cancelamento com alvo = viagem, a infração se
   * tardio, as reservas e os pedidos `cancelled` e, por último, a viagem `cancelled`.
   */
  private cancelOneTrip(
    driverId: string,
    trip: TripRecord,
    reason: string,
    { cancellations, reservations, requests }: TripCommitments,
    now: Date,
  ): Observable<CancellationResult> {
    const newCancellation: Omit<Cancellation, 'id'> = {
      actorId: driverId,
      rideRequestId: null,
      tripId: trip.id,
      reason: reason.trim(),
      cancelledAt: now.toISOString(),
      isAutomatic: false,
      isLate: reservations.length > 0 && isLateFor(trip, now),
    };
    return this.carryOut(driverId, cancellations, newCancellation, reservations, now, () =>
      this.cancelRequestStatuses(
        requests.map((request) => request.id),
        now,
      ).pipe(switchMap(() => this.cancelTripStatus(trip.id))),
    );
  }

  /**
   * Ocorrências da mesma programação ainda agendadas que saem no mesmo horário ou depois da
   * escolhida, sem ela, da mais próxima para a mais distante (CA5). As já canceladas ou que não
   * estão mais agendadas ficam de fora; as anteriores não mudam.
   */
  private followingOccurrences(chosen: TripRecord, scheduleId: string): Observable<TripRecord[]> {
    const chosenAt = new Date(chosen.departureAt).getTime();
    return this.http
      .get<
        TripRecord[]
      >(`${this.apiBaseUrl}/trips?recurringScheduleId=${encodeURIComponent(scheduleId)}&status=scheduled`)
      .pipe(
        map((trips) =>
          trips
            .filter(
              (trip) => trip.id !== chosen.id && new Date(trip.departureAt).getTime() >= chosenAt,
            )
            .sort((a, b) => new Date(a.departureAt).getTime() - new Date(b.departureAt).getTime()),
        ),
        catchError(toRideFailed),
      );
  }

  /**
   * Passos (1) a (3), comuns ao pedido e à viagem, e depois o passo final de quem chamou: reaproveita
   * o cancelamento já gravado para o alvo ou grava o novo, registra a infração se tardio e cancela
   * as reservas confirmadas.
   */
  private carryOut(
    actorId: string,
    existing: readonly Cancellation[],
    newCancellation: Omit<Cancellation, 'id'>,
    reservations: readonly Reservation[],
    now: Date,
    finish: () => Observable<unknown>,
  ): Observable<CancellationResult> {
    const saveCancellation: Observable<Cancellation> =
      existing.length > 0
        ? of(existing[0])
        : this.http
            .post<Cancellation>(`${this.apiBaseUrl}/cancellations`, newCancellation)
            .pipe(catchError(toRideFailed));

    return saveCancellation.pipe(
      switchMap((cancellation) =>
        this.recordInfraction(actorId, cancellation, now).pipe(
          switchMap(() => this.cancelReservations(reservations)),
          switchMap(finish),
          map((): CancellationResult => ({ infractionRecorded: cancellation.isLate })),
        ),
      ),
    );
  }

  /**
   * Relê a viagem, o cancelamento já gravado para ela, as reservas ainda confirmadas e os pedidos
   * que ainda não terminaram: a decisão vale para o que está gravado agora.
   */
  private loadTrip(tripId: string): Observable<{ trip: TripRecord } & TripCommitments> {
    return forkJoin({
      trip: this.http.get<TripRecord>(`${this.apiBaseUrl}/trips/${encodeURIComponent(tripId)}`),
      commitments: this.loadTripCommitments(tripId),
    }).pipe(
      map(({ trip, commitments }) => ({ trip, ...commitments })),
      catchError(toRideFailed),
    );
  }

  /** O cancelamento já gravado para a viagem, as reservas ainda confirmadas e os pedidos ativos. */
  private loadTripCommitments(tripId: string): Observable<TripCommitments> {
    const id = encodeURIComponent(tripId);
    return forkJoin({
      cancellations: this.http.get<Cancellation[]>(`${this.apiBaseUrl}/cancellations?tripId=${id}`),
      reservations: this.http.get<Reservation[]>(
        `${this.apiBaseUrl}/reservations?tripId=${id}&status=confirmed`,
      ),
      requests: this.http.get<RideRequest[]>(
        `${this.apiBaseUrl}/rideRequests?tripId=${id}&status:in=${TRIP_ACTIVE_REQUEST_STATUSES.join(',')}`,
      ),
    }).pipe(catchError(toRideFailed));
  }

  /**
   * Relê o pedido, a sua viagem, o cancelamento manual já gravado para ele e, se o pedido foi
   * aceito, a reserva ainda confirmada: a decisão vale para o que está gravado agora, não para o que
   * a tela mostrava. Um registro automático do pedido é de outra operação e não é reaproveitado.
   */
  private loadRequest(requestId: string): Observable<{
    request: RideRequest;
    trip: TripRecord;
    cancellations: Cancellation[];
    reservations: Reservation[];
  }> {
    const id = encodeURIComponent(requestId);
    return this.http.get<RideRequest>(`${this.apiBaseUrl}/rideRequests/${id}`).pipe(
      switchMap((request) =>
        forkJoin({
          request: of(request),
          trip: this.http.get<TripRecord>(
            `${this.apiBaseUrl}/trips/${encodeURIComponent(request.tripId)}`,
          ),
          cancellations: this.http
            .get<Cancellation[]>(`${this.apiBaseUrl}/cancellations?rideRequestId=${id}`)
            .pipe(map((saved) => saved.filter((cancellation) => !cancellation.isAutomatic))),
          reservations:
            request.status === 'accepted'
              ? this.http.get<Reservation[]>(
                  `${this.apiBaseUrl}/reservations?rideRequestId=${id}&status=confirmed`,
                )
              : of([]),
        }),
      ),
      catchError(toRideFailed),
    );
  }

  /**
   * Passo (2), só no cancelamento tardio (`isLate` gravado na primeira tentativa): grava a infração do cancelamento, se ainda não existe, e
   * recalcula o `infractionCount` pela contagem das infrações da pessoa, para que a nova tentativa
   * não conte duas vezes (CA7, CA10).
   *
   * TODO #14: A infração só é gravada e contada; aviso de quantas faltam, bloqueio e sequência de
   * recuperação (US12) ainda não reagem a ela.
   */
  private recordInfraction(
    userId: string,
    cancellation: Cancellation,
    now: Date,
  ): Observable<unknown> {
    if (!cancellation.isLate) {
      return of(null);
    }
    const user = encodeURIComponent(userId);
    const newInfraction: Omit<InfractionRecord, 'id'> = {
      userId,
      cancellationId: cancellation.id,
      createdAt: now.toISOString(),
    };
    return this.http
      .get<
        InfractionRecord[]
      >(`${this.apiBaseUrl}/infractions?cancellationId=${encodeURIComponent(cancellation.id)}`)
      .pipe(
        switchMap((existing) =>
          existing.length > 0
            ? of(null)
            : this.http.post<InfractionRecord>(`${this.apiBaseUrl}/infractions`, newInfraction),
        ),
        switchMap(() =>
          this.http.get<InfractionRecord[]>(`${this.apiBaseUrl}/infractions?userId=${user}`),
        ),
        switchMap((infractions) =>
          this.http.patch(`${this.apiBaseUrl}/users/${user}`, {
            infractionCount: infractions.length,
          }),
        ),
        catchError(toRideFailed),
      );
  }

  /** Passo (3): a reserva ainda confirmada passa a `cancelled` e deixa de ocupar vaga (CA2). */
  private cancelReservations(reservations: readonly Reservation[]): Observable<unknown> {
    if (reservations.length === 0) {
      return of(null);
    }
    return forkJoin(
      reservations.map((reservation) =>
        this.http.patch<Reservation>(
          `${this.apiBaseUrl}/reservations/${encodeURIComponent(reservation.id)}`,
          { status: 'cancelled' },
        ),
      ),
    ).pipe(catchError(toRideFailed));
  }

  /** Passo (4): os pedidos passam a `cancelled`, com o horário da decisão. */
  private cancelRequestStatuses(requestIds: readonly string[], now: Date): Observable<unknown> {
    if (requestIds.length === 0) {
      return of(null);
    }
    return forkJoin(
      requestIds.map((requestId) =>
        this.http.patch<RideRequest>(
          `${this.apiBaseUrl}/rideRequests/${encodeURIComponent(requestId)}`,
          { status: 'cancelled', decidedAt: now.toISOString() },
        ),
      ),
    ).pipe(catchError(toRideFailed));
  }

  /** Último passo do cancelamento da viagem: ela passa a `cancelled` e some da busca (CA3). */
  private cancelTripStatus(tripId: string): Observable<unknown> {
    return this.http
      .patch(`${this.apiBaseUrl}/trips/${encodeURIComponent(tripId)}`, { status: 'cancelled' })
      .pipe(catchError(toRideFailed));
  }
}
