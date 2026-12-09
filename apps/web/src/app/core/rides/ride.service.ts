import { inject, Injectable, InjectionToken } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { catchError, defer, forkJoin, map, Observable, of, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { AuthService } from '../auth/auth';
import { SUPABASE_CLIENT } from '../auth/supabase-client';
import { Cancellation } from './cancellation.model';
import {
  Reservation,
  RideRequest,
  RideRequestSituation,
  RideRequestStatus,
  RideErrorCode,
  RideRequestSummary,
  RideServiceError,
} from './ride.model';

export const ALREADY_REQUESTED_MESSAGE = 'Você já tem um pedido ou reserva nesta viagem.';
export const OWN_TRIP_MESSAGE = 'Esta viagem é sua.';
export const TRIP_CANCELLED_MESSAGE = 'Esta viagem foi cancelada.';
export const TRIP_FULL_MESSAGE = 'Não há mais vagas nesta viagem.';
export const TRIP_DEPARTED_MESSAGE = 'Encerrado: a viagem já saiu.';
export const RIDE_FAILED_MESSAGE =
  'Não foi possível concluir agora. Verifique sua conexão e tente de novo.';

/** Relógio dos pedidos: saída já passada (CA8) e horário do pedido. Injetável nos testes. */
export const RIDE_CLOCK = new InjectionToken<() => Date>('RIDE_CLOCK', {
  providedIn: 'root',
  factory: () => () => new Date(),
});

/** Só o que o pedido lê da viagem gravada no json-server; não sai deste arquivo. */
interface TripRecord {
  id: string;
  driverId: string;
  vehicleId: string;
  origin: string;
  destination: string;
  departureAt: string;
  offeredSeats: number;
  status: 'scheduled' | 'active' | 'completed' | 'cancelled';
}

/** Só o que o passageiro confirmado vê do veículo (tabela `vehicles` do Supabase, #36). */
interface VehicleRow {
  license_plate: string;
  color: string;
}

/** Placa completa e cor, só para o passageiro com reserva confirmada (CA10, RN28). */
export interface ConfirmedVehicle {
  licensePlate: string;
  color: string;
}

/** Só o que as listas leem do perfil (`/users`); o sobrenome e o resto nunca saem daqui. */
interface ProfileRecord {
  id: string;
  firstName: string;
}

/** Pedido ainda à espera de decisão: impede outro na mesma viagem (CA9). */
const ACTIVE_STATUSES: readonly RideRequestStatus[] = ['pending', 'awaiting-confirmation'];

function rideError(code: RideServiceError['code'], message: string): RideServiceError {
  return { code, message };
}

const RIDE_FAILED_ERROR = rideError('RIDE_FAILED', RIDE_FAILED_MESSAGE);

/** Todos os códigos de `RideErrorCode`: o `Record` faz o compilador cobrar um código novo. */
const RIDE_ERROR_CODES: Record<RideErrorCode, true> = {
  RIDE_FAILED: true,
  TRIP_FULL: true,
  TRIP_CANCELLED: true,
  TRIP_DEPARTED: true,
  ALREADY_REQUESTED: true,
  OWN_TRIP: true,
};

/** Erro normalizado do `RideService`; qualquer outro é defeito interno. */
export function isRideServiceError(error: unknown): error is RideServiceError {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const { code, message } = error as { code?: unknown; message?: unknown };
  return (
    typeof code === 'string' && Object.hasOwn(RIDE_ERROR_CODES, code) && typeof message === 'string'
  );
}

/**
 * Só a falha da fonte de dados (`HttpErrorResponse`) vira `RIDE_FAILED` (architecture §2.1).
 * Qualquer outro erro é defeito interno e segue adiante sem disfarce. Regra única, usada também
 * pelo `CancellationService`.
 */
export function toRideFailed(error: unknown): Observable<never> {
  return throwError(() => (error instanceof HttpErrorResponse ? RIDE_FAILED_ERROR : error));
}

/** Ids sem repetição, na ordem em que aparecem, prontos para o filtro `campo:in=` do json-server. */
function idsFilter(ids: readonly string[]): string {
  return [...new Set(ids)].map((id) => encodeURIComponent(id)).join(',');
}

/**
 * Situação de tela (plano, "Situação mostrada"): `accepted` aparece como `confirmed`, e pedido
 * ainda pendente ou aguardando com a saída já passada aparece como `expired`, sem gravar (CA8).
 * O `cancelled` não passa por aqui: depende do cancelamento gravado (`shownCancellation`).
 *
 * TODO #22: Na E3, o encerramento pela hora da saída passa a ser gravado no banco.
 */
function situationOf(
  status: Exclude<RideRequestStatus, 'cancelled'>,
  departureAt: string,
  now: Date,
): RideRequestSituation {
  if (ACTIVE_STATUSES.includes(status) && new Date(departureAt).getTime() <= now.getTime()) {
    return 'expired';
  }
  return status === 'accepted' ? 'confirmed' : status;
}

/**
 * Quem cancelou o pedido e o motivo (US11, CA1 a CA3), pelo alvo do cancelamento gravado: o
 * próprio pedido foi cancelado pelo passageiro; a viagem, pelo motorista. O cancelamento do pedido
 * vale antes do da viagem, porque a viagem cancelada depois não mexe em pedido já cancelado. Um
 * registro automático do pedido (sobra de um cancelamento automático interrompido) não conta.
 * Pedido `cancelled` sem cancelamento gravado é dado inconsistente: defeito, não falha de conexão.
 */
function shownCancellation(
  request: RideRequest,
  cancellations: readonly Cancellation[],
): Pick<RideRequestSummary, 'situation' | 'cancellationReason'> {
  const ofRequest = cancellations.find(
    (saved) => saved.rideRequestId === request.id && !saved.isAutomatic,
  );
  if (ofRequest) {
    return { situation: 'cancelled-by-passenger', cancellationReason: ofRequest.reason };
  }
  const ofTrip = cancellations.find((saved) => saved.tripId === request.tripId);
  if (ofTrip) {
    return { situation: 'cancelled-by-driver', cancellationReason: ofTrip.reason };
  }
  throw new Error(`Pedido ${request.id} cancelado sem cancelamento gravado.`);
}

/** Até 15 minutos antes da saída, o aceite depende da confirmação do passageiro (RN10). */
const LAST_MINUTE_MS = 15 * 60 * 1000;

/** A viagem já saiu: a saída não está no futuro (CA8 da US08, CA11 da US11). Regra única. */
export function hasDeparted(trip: { departureAt: string }, now: Date): boolean {
  return new Date(trip.departureAt).getTime() <= now.getTime();
}

/**
 * A viagem ainda está aberta? `null` quando sim. Cancelada (`cancelled`, US11) dá `TRIP_CANCELLED`;
 * em andamento ou concluída (`active`, `completed`), ou com a saída já passada, já saiu (CA8).
 */
function closedTripRefusal(trip: TripRecord, now: Date): RideServiceError | null {
  if (trip.status === 'cancelled') {
    return rideError('TRIP_CANCELLED', TRIP_CANCELLED_MESSAGE);
  }
  if (trip.status !== 'scheduled' || hasDeparted(trip, now)) {
    return rideError('TRIP_DEPARTED', TRIP_DEPARTED_MESSAGE);
  }
  return null;
}

/**
 * A viagem ainda comporta a reserva deste pedido? `null` quando sim (CA7, CA8). A reserva que uma
 * tentativa anterior do mesmo pedido já gravou não conta como vaga de outra pessoa.
 */
function seatRefusal(
  trip: TripRecord,
  reservations: readonly Reservation[],
  requestId: string,
  now: Date,
): RideServiceError | null {
  const closed = closedTripRefusal(trip, now);
  if (closed) {
    return closed;
  }
  const taken = reservations.filter((saved) => saved.rideRequestId !== requestId).length;
  if (taken >= trip.offeredSeats) {
    return rideError('TRIP_FULL', TRIP_FULL_MESSAGE);
  }
  return null;
}

/** A viagem aceita pedidos desta pessoa? `null` quando sim. */
function tripRefusal(trip: TripRecord, passengerId: string, now: Date): RideServiceError | null {
  if (trip.driverId === passengerId) {
    return rideError('OWN_TRIP', OWN_TRIP_MESSAGE);
  }
  return closedTripRefusal(trip, now);
}

/**
 * Pedidos e reservas de carona (US08).
 *
 * TODO #22: Trocar as coleções `rideRequests` e `reservations` do json-server pelas tabelas do
 * Supabase com RLS na Entrega 3; as conferências feitas aqui passam a valer também no banco.
 */
@Injectable({
  providedIn: 'root',
})
export class RideService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly authService = inject(AuthService);
  private readonly supabase = inject(SUPABASE_CLIENT);
  private readonly clock = inject(RIDE_CLOCK);

  /** Perfil da sessão para consultar os pedidos; qualquer conta conectada pode consultar (RN03). */
  private sessionUserId(): string {
    const user = this.authService.isSignedIn() ? this.authService.currentUser() : null;
    if (!user) {
      throw new Error('Pedidos de carona sem pessoa conectada.');
    }
    return user.id;
  }

  /**
   * Perfil de quem pode pedir carona: sessão, e-mail confirmado e sem bloqueio (RN03). As telas
   * mandam o visitante entrar e desligam o botão nos outros casos; chegar aqui sem isso é defeito.
   */
  private passengerId(): string {
    const userId = this.sessionUserId();
    if (!this.authService.permissions().requestRide.allowed) {
      throw new Error('Pedido de carona de conta sem permissão para solicitar.');
    }
    return userId;
  }

  /**
   * Pede uma vaga na viagem (CA1). Confere a viagem (é de outra pessoa, está agendada e ainda não
   * saiu) e se o passageiro já tem pedido ativo ou reserva nela (CA9); só então grava o pedido
   * `pending`. Não cria reserva nem mexe nas vagas (RN08). Pedidos em outras viagens, mesmo no
   * mesmo horário, não impedem (CA2). Só erro HTTP vira `RIDE_FAILED`.
   *
   * TODO #22: Sem transação no json-server, dois pedidos simultâneos podem passar pela conferência;
   * na E3 a unicidade é garantida no banco.
   */
  requestRide(tripId: string): Observable<RideRequest> {
    return defer(() => {
      const passengerId = this.passengerId();
      const trip = encodeURIComponent(tripId);
      const passenger = encodeURIComponent(passengerId);
      const ownedBy = `tripId=${trip}&passengerId=${passenger}`;

      return this.http.get<TripRecord>(`${this.apiBaseUrl}/trips/${trip}`).pipe(
        catchError(toRideFailed),
        switchMap((record) => {
          const refusal = tripRefusal(record, passengerId, this.clock());
          if (refusal) {
            return throwError(() => refusal);
          }
          return forkJoin({
            requests: this.http.get<RideRequest[]>(`${this.apiBaseUrl}/rideRequests?${ownedBy}`),
            // Só a reserva confirmada impede o novo pedido; a cancelada (US11) não conta.
            reservations: this.http.get<Reservation[]>(
              `${this.apiBaseUrl}/reservations?${ownedBy}&status=confirmed`,
            ),
          }).pipe(catchError(toRideFailed));
        }),
        switchMap(({ requests, reservations }) => {
          const active = requests.some((request) => ACTIVE_STATUSES.includes(request.status));
          if (active || reservations.length > 0) {
            return throwError(() => rideError('ALREADY_REQUESTED', ALREADY_REQUESTED_MESSAGE));
          }
          const newRequest: Omit<RideRequest, 'id'> = {
            tripId,
            passengerId,
            status: 'pending',
            requestedAt: this.clock().toISOString(),
            decidedAt: null,
          };
          return this.http
            .post<RideRequest>(`${this.apiBaseUrl}/rideRequests`, newRequest)
            .pipe(catchError(toRideFailed));
        }),
      );
    });
  }

  /**
   * O motorista aceita um pedido pendente (CA3, CA4). Relê o pedido, a viagem e as reservas
   * confirmadas e barra viagem não agendada, já saída ou lotada (CA7, CA8). Faltando mais de
   * 15 minutos, confirma a reserva (CA3, CA5); faltando 15 minutos ou menos, só deixa o pedido
   * aguardando a confirmação do passageiro, sem ocupar vaga (CA4, RN10). Só erro HTTP vira
   * `RIDE_FAILED`.
   *
   * TODO #22: Sem transação no json-server: a conferência de vagas e as gravações são passos
   * separados. Na E3 viram uma função do banco chamada por RPC.
   */
  accept(requestId: string): Observable<RideRequest> {
    return defer(() => {
      const driverId = this.sessionUserId();
      return this.loadForDecision(requestId, true).pipe(
        switchMap(({ request, trip, reservations }) => {
          const now = this.clock();
          this.assertOwnTrip(request, trip, driverId);
          // Reserva já gravada para este pedido = a decisão foi tomada com mais de 15 minutos e
          // ficou pela metade: a nova tentativa só completa o aceite, mesmo já na última hora.
          const reserved = reservations.some((saved) => saved.rideRequestId === request.id);
          const acceptable =
            request.status === 'pending' || (reserved && request.status === 'accepted');
          if (!acceptable) {
            throw new Error(`Decisão sobre o pedido ${request.id}, que está ${request.status}.`);
          }
          const refusal = seatRefusal(trip, reservations, request.id, now);
          if (refusal) {
            return throwError(() => refusal);
          }
          const timeLeft = new Date(trip.departureAt).getTime() - now.getTime();
          if (!reserved && timeLeft <= LAST_MINUTE_MS) {
            return this.updateRequest(request.id, 'awaiting-confirmation', now);
          }
          return this.confirmReservation(request, trip, reservations, now, null);
        }),
      );
    });
  }

  /**
   * O motorista recusa um pedido pendente (CA6). Depois da saída, o pedido está encerrado e não
   * aceita mais decisão (CA8). Só erro HTTP vira `RIDE_FAILED`.
   */
  decline(requestId: string): Observable<RideRequest> {
    return defer(() => {
      const driverId = this.sessionUserId();
      return this.loadForDecision(requestId, false).pipe(
        switchMap(({ request, trip }) => {
          const now = this.clock();
          this.assertPendingOnOwnTrip(request, trip, driverId);
          if (hasDeparted(trip, now)) {
            return throwError(() => rideError('TRIP_DEPARTED', TRIP_DEPARTED_MESSAGE));
          }
          return this.updateRequest(request.id, 'declined', now);
        }),
      );
    });
  }

  /**
   * O passageiro confirma o pedido que o motorista aceitou na última hora (CA4). Relê o pedido, a
   * viagem e as reservas confirmadas e barra viagem não agendada, já saída ou lotada (CA7, CA8).
   * Havendo vaga, confirma a reserva já com a confirmação final de presença (`attendanceConfirmedAt`,
   * RN10) e cancela automaticamente os outros pedidos do mesmo horário (CA5). Só erro HTTP vira
   * `RIDE_FAILED`.
   *
   * TODO #22: Sem transação no json-server: a conferência de vagas e as gravações são passos
   * separados. Na E3 viram uma função do banco chamada por RPC.
   */
  confirm(requestId: string): Observable<RideRequest> {
    return defer(() => {
      const passengerId = this.sessionUserId();
      return this.loadForDecision(requestId, true).pipe(
        switchMap(({ request, trip, reservations }) => {
          const now = this.clock();
          this.assertOwnRequest(request, passengerId);
          // Reserva já gravada para este pedido = a confirmação ficou pela metade: a nova
          // tentativa só completa o que falta.
          const reserved = reservations.some((saved) => saved.rideRequestId === request.id);
          const confirmable =
            request.status === 'awaiting-confirmation' ||
            (reserved && request.status === 'accepted');
          if (!confirmable) {
            throw new Error(`Confirmação do pedido ${request.id}, que está ${request.status}.`);
          }
          const refusal = seatRefusal(trip, reservations, request.id, now);
          if (refusal) {
            return throwError(() => refusal);
          }
          return this.confirmReservation(request, trip, reservations, now, now.toISOString());
        }),
      );
    });
  }

  /**
   * O passageiro recusa o pedido que o motorista aceitou na última hora (CA6). Depois da saída, o
   * pedido está encerrado e não aceita mais resposta (CA8). Só erro HTTP vira `RIDE_FAILED`.
   */
  refuse(requestId: string): Observable<RideRequest> {
    return defer(() => {
      const passengerId = this.sessionUserId();
      return this.loadForDecision(requestId, false).pipe(
        switchMap(({ request, trip }) => {
          const now = this.clock();
          this.assertOwnRequest(request, passengerId);
          if (request.status !== 'awaiting-confirmation') {
            throw new Error(`Recusa do pedido ${request.id}, que está ${request.status}.`);
          }
          if (hasDeparted(trip, now)) {
            return throwError(() => rideError('TRIP_DEPARTED', TRIP_DEPARTED_MESSAGE));
          }
          return this.updateRequest(request.id, 'declined', now);
        }),
      );
    });
  }

  /**
   * Relê o pedido e a sua viagem e, se pedido, as reservas confirmadas da viagem: a decisão vale
   * para o que está gravado agora, não para o que a tela mostrava.
   */
  private loadForDecision(
    requestId: string,
    withReservations: boolean,
  ): Observable<{ request: RideRequest; trip: TripRecord; reservations: Reservation[] }> {
    return this.http
      .get<RideRequest>(`${this.apiBaseUrl}/rideRequests/${encodeURIComponent(requestId)}`)
      .pipe(
        switchMap((request) => {
          const tripId = encodeURIComponent(request.tripId);
          return forkJoin({
            request: of(request),
            trip: this.http.get<TripRecord>(`${this.apiBaseUrl}/trips/${tripId}`),
            reservations: withReservations
              ? this.http.get<Reservation[]>(
                  `${this.apiBaseUrl}/reservations?tripId=${tripId}&status=confirmed`,
                )
              : of([]),
          });
        }),
        catchError(toRideFailed),
      );
  }

  /**
   * Só o motorista da viagem decide. A tela só oferece a ação a ele; chegar aqui de outro jeito é
   * defeito, não falha de conexão.
   */
  private assertOwnTrip(request: RideRequest, trip: TripRecord, driverId: string): void {
    if (trip.driverId !== driverId) {
      throw new Error(`Decisão sobre o pedido ${request.id} por quem não é o motorista.`);
    }
  }

  /**
   * Só o passageiro dono do pedido responde à confirmação de última hora. A tela só oferece a ação
   * a ele; chegar aqui de outro jeito é defeito, não falha de conexão.
   */
  private assertOwnRequest(request: RideRequest, passengerId: string): void {
    if (request.passengerId !== passengerId) {
      throw new Error(`Resposta ao pedido ${request.id} por quem não é o passageiro.`);
    }
  }

  /** Só o motorista da viagem decide, e só pedido pendente; o resto é defeito. */
  private assertPendingOnOwnTrip(request: RideRequest, trip: TripRecord, driverId: string): void {
    this.assertOwnTrip(request, trip, driverId);
    if (request.status !== 'pending') {
      throw new Error(`Decisão sobre o pedido ${request.id}, que está ${request.status}.`);
    }
  }

  /**
   * Confirma a reserva de um pedido (CA3, e a confirmação de última hora do CA4): (1) grava a
   * reserva; (2) aceita o pedido; (3) cancela automaticamente os outros pedidos ativos do
   * passageiro no mesmo horário (CA5, RN09). `reservations` são as reservas confirmadas da viagem,
   * lidas logo antes. Uma nova tentativa pula o que já está gravado (reserva deste pedido, pedido
   * já `accepted`) e sempre refaz o passo (3), que só mexe no que ainda está ativo.
   *
   * TODO #22: Sem transação: se um passo falhar, os anteriores ficam gravados e a nova tentativa
   * completa os que faltam; na E3 tudo acontece numa única transação no banco.
   */
  private confirmReservation(
    request: RideRequest,
    trip: TripRecord,
    reservations: readonly Reservation[],
    now: Date,
    attendanceConfirmedAt: string | null,
  ): Observable<RideRequest> {
    const alreadySaved = reservations.some((saved) => saved.rideRequestId === request.id);
    const newReservation: Omit<Reservation, 'id'> = {
      rideRequestId: request.id,
      tripId: request.tripId,
      passengerId: request.passengerId,
      confirmedAt: now.toISOString(),
      status: 'confirmed',
      attendanceConfirmedAt,
      participated: null,
    };
    const saveReservation: Observable<unknown> = alreadySaved
      ? of(null)
      : this.http
          .post<Reservation>(`${this.apiBaseUrl}/reservations`, newReservation)
          .pipe(catchError(toRideFailed));

    return saveReservation.pipe(
      switchMap(() =>
        request.status === 'accepted'
          ? of(request)
          : this.updateRequest(request.id, 'accepted', now),
      ),
      switchMap((accepted) =>
        this.cancelOthersAtSameTime(request, trip, now).pipe(map(() => accepted)),
      ),
    );
  }

  /**
   * Cancela automaticamente, sem punição, os outros pedidos ativos do passageiro com a mesma saída
   * (CA5 da US08). Cada um ganha antes um cancelamento automático, sem autor, sem motivo e nunca
   * tardio, mesmo faltando menos de 15 minutos: não nasce infração (CA9, RN19). A nova tentativa
   * reaproveita o cancelamento já gravado e só muda o pedido que ainda está ativo.
   *
   * TODO #22: Sem transação: na E3, o registro e a mudança do pedido são uma única transação.
   */
  private cancelOthersAtSameTime(
    request: RideRequest,
    trip: TripRecord,
    now: Date,
  ): Observable<unknown> {
    const passenger = encodeURIComponent(request.passengerId);
    const departure = new Date(trip.departureAt).getTime();

    return this.http
      .get<
        RideRequest[]
      >(`${this.apiBaseUrl}/rideRequests?passengerId=${passenger}&status:in=${idsFilter(ACTIVE_STATUSES)}`)
      .pipe(
        switchMap((active) => {
          const others = active.filter((other) => other.id !== request.id);
          if (others.length === 0) {
            return of([]);
          }
          const tripIds = idsFilter(others.map((other) => other.tripId));
          return this.http.get<TripRecord[]>(`${this.apiBaseUrl}/trips?id:in=${tripIds}`).pipe(
            switchMap((trips) => {
              const sameTime = new Set(
                trips
                  .filter((other) => new Date(other.departureAt).getTime() === departure)
                  .map((other) => other.id),
              );
              const toCancel = others.filter((other) => sameTime.has(other.tripId));
              if (toCancel.length === 0) {
                return of([]);
              }
              return this.saveAutomaticCancellations(toCancel, now).pipe(
                switchMap(() =>
                  forkJoin(
                    toCancel.map((other) => this.updateRequest(other.id, 'auto-cancelled', now)),
                  ),
                ),
              );
            }),
          );
        }),
        catchError(toRideFailed),
      );
  }

  /**
   * Grava o cancelamento automático de cada pedido que ainda não tem um (CA9, CA10). Só reaproveita
   * o registro automático: um manual interrompido é de outra operação.
   */
  private saveAutomaticCancellations(
    requests: readonly RideRequest[],
    now: Date,
  ): Observable<unknown> {
    const requestIds = idsFilter(requests.map((request) => request.id));
    return this.http
      .get<Cancellation[]>(`${this.apiBaseUrl}/cancellations?rideRequestId:in=${requestIds}`)
      .pipe(
        switchMap((saved) => {
          const missing = requests.filter(
            (request) =>
              !saved.some(
                (cancellation) =>
                  cancellation.rideRequestId === request.id && cancellation.isAutomatic,
              ),
          );
          if (missing.length === 0) {
            return of([]);
          }
          return forkJoin(
            missing.map((request) => {
              const automatic: Omit<Cancellation, 'id'> = {
                actorId: null,
                rideRequestId: request.id,
                tripId: null,
                reason: null,
                cancelledAt: now.toISOString(),
                isAutomatic: true,
                isLate: false,
              };
              return this.http.post<Cancellation>(`${this.apiBaseUrl}/cancellations`, automatic);
            }),
          );
        }),
      );
  }

  /** Grava a nova situação do pedido com o horário da decisão. */
  private updateRequest(
    requestId: string,
    status: RideRequestStatus,
    now: Date,
  ): Observable<RideRequest> {
    return this.http
      .patch<RideRequest>(`${this.apiBaseUrl}/rideRequests/${encodeURIComponent(requestId)}`, {
        status,
        decidedAt: now.toISOString(),
      })
      .pipe(catchError(toRideFailed));
  }

  /**
   * Placa e cor do veículo da viagem para a pessoa da sessão (CA10, RN28): só com reserva
   * confirmada nela e antes da saída; nos outros casos devolve `null`, que não é erro. A viagem
   * pública (`PublicTrip`) nunca leva esses campos. Só falha da fonte de dados (HTTP ou Supabase)
   * vira `RIDE_FAILED`.
   *
   * TODO #22: Reservas e viagens continuam no json-server; o veículo já vem do Supabase (#36), mas
   * a tabela libera a leitura a qualquer conta conectada. Quando as reservas forem para o Supabase,
   * o RLS passa a liberar os campos só ao passageiro confirmado; aqui a conferência é só do app.
   *
   * TODO #12: Placa e cor valem até a saída; o encerramento da viagem (US13) passa a definir esse
   * limite.
   */
  confirmedVehicle(tripId: string): Observable<ConfirmedVehicle | null> {
    return defer(() => {
      const passenger = encodeURIComponent(this.sessionUserId());
      const trip = encodeURIComponent(tripId);

      return this.http
        .get<
          Reservation[]
        >(`${this.apiBaseUrl}/reservations?tripId=${trip}&passengerId=${passenger}&status=confirmed`)
        .pipe(
          switchMap((reservations) =>
            reservations.length === 0
              ? of(null)
              : this.http.get<TripRecord>(`${this.apiBaseUrl}/trips/${trip}`),
          ),
          switchMap((record) =>
            !record || hasDeparted(record, this.clock())
              ? of(null)
              : this.vehicleOf(record.vehicleId),
          ),
          catchError(toRideFailed),
        );
    });
  }

  /**
   * Placa e cor lidas da tabela `vehicles` do Supabase (#36, CA4). Veículo ausente, `error`
   * preenchido ou promessa rejeitada (rede caída) viram `RIDE_FAILED`.
   */
  private vehicleOf(vehicleId: string): Observable<ConfirmedVehicle> {
    return defer(() =>
      this.supabase.from('vehicles').select('license_plate,color').eq('id', vehicleId),
    ).pipe(
      map(({ data, error }) => {
        if (error) {
          throw error;
        }
        const [row] = (data ?? []) as VehicleRow[];
        if (!row) {
          throw RIDE_FAILED_ERROR;
        }
        return { licensePlate: row.license_plate, color: row.color };
      }),
      catchError(() => throwError(() => RIDE_FAILED_ERROR)),
    );
  }

  /** Pedidos feitos pela pessoa da sessão ("Meus pedidos"), com o primeiro nome do motorista. */
  listMyRequests(): Observable<RideRequestSummary[]> {
    return defer(() => {
      const passenger = encodeURIComponent(this.sessionUserId());

      return this.http
        .get<RideRequest[]>(`${this.apiBaseUrl}/rideRequests?passengerId=${passenger}`)
        .pipe(
          switchMap((requests) => {
            if (requests.length === 0) {
              return of([]);
            }
            const tripIds = idsFilter(requests.map((request) => request.tripId));
            return this.http
              .get<TripRecord[]>(`${this.apiBaseUrl}/trips?id:in=${tripIds}`)
              .pipe(
                switchMap((trips) =>
                  this.summarize(requests, trips, (_request, trip) => trip.driverId),
                ),
              );
          }),
          catchError(toRideFailed),
        );
    });
  }

  /** Pedidos recebidos nas viagens da pessoa da sessão, com o primeiro nome do passageiro. */
  listReceivedRequests(): Observable<RideRequestSummary[]> {
    return defer(() => {
      const driver = encodeURIComponent(this.sessionUserId());

      return this.http.get<TripRecord[]>(`${this.apiBaseUrl}/trips?driverId=${driver}`).pipe(
        switchMap((trips) => {
          if (trips.length === 0) {
            return of([]);
          }
          const tripIds = idsFilter(trips.map((trip) => trip.id));
          return this.http
            .get<RideRequest[]>(`${this.apiBaseUrl}/rideRequests?tripId:in=${tripIds}`)
            .pipe(
              switchMap((requests) =>
                this.summarize(requests, trips, (request) => request.passengerId),
              ),
            );
        }),
        catchError(toRideFailed),
      );
    });
  }

  /**
   * Junta cada pedido à sua viagem e ao primeiro nome da outra pessoa, que `otherPersonId` aponta,
   * e o pedido cancelado a quem o cancelou e ao motivo (US11). O json-server não junta coleções,
   * então os perfis e os cancelamentos são lidos de uma vez aqui. Pedido sem viagem ou sem perfil é
   * dado inconsistente: defeito, não falha de conexão. Saída mais próxima primeiro.
   *
   * TODO #22: Na E3, uma consulta do Supabase com RLS traz a junção e só expõe o primeiro nome.
   */
  private summarize(
    requests: readonly RideRequest[],
    trips: readonly TripRecord[],
    otherPersonId: (request: RideRequest, trip: TripRecord) => string,
  ): Observable<RideRequestSummary[]> {
    if (requests.length === 0) {
      return of([]);
    }
    const tripsById = new Map(trips.map((trip) => [trip.id, trip]));
    const pairs = requests.map((request) => {
      const trip = tripsById.get(request.tripId);
      if (!trip) {
        throw new Error(`Pedido ${request.id} sem a viagem ${request.tripId}.`);
      }
      return { request, trip, personId: otherPersonId(request, trip) };
    });
    const personIds = idsFilter(pairs.map((pair) => pair.personId));

    return forkJoin({
      profiles: this.http.get<ProfileRecord[]>(`${this.apiBaseUrl}/users?id:in=${personIds}`),
      cancellations: this.cancellationsOf(requests),
    }).pipe(
      map(({ profiles, cancellations }) => {
        const firstNames = new Map(profiles.map((profile) => [profile.id, profile.firstName]));
        const now = this.clock();
        return pairs
          .map(({ request, trip, personId }): RideRequestSummary => {
            const firstName = firstNames.get(personId);
            if (firstName === undefined) {
              throw new Error(`Pedido ${request.id} sem o perfil ${personId}.`);
            }
            return {
              id: request.id,
              trip: {
                id: trip.id,
                origin: trip.origin,
                destination: trip.destination,
                departureAt: trip.departureAt,
              },
              otherPersonFirstName: firstName,
              ...(request.status === 'cancelled'
                ? shownCancellation(request, cancellations)
                : {
                    situation: situationOf(request.status, trip.departureAt, now),
                    cancellationReason: null,
                  }),
            };
          })
          .sort(
            (a, b) =>
              new Date(a.trip.departureAt).getTime() - new Date(b.trip.departureAt).getTime(),
          );
      }),
    );
  }

  /**
   * Cancelamentos gravados que podem explicar os pedidos `cancelled`: os que têm o pedido como alvo
   * e os que têm a viagem dele como alvo (o json-server não filtra "um ou outro" numa só leitura).
   * Sem pedido cancelado, não lê nada.
   *
   * TODO #22: Na E3, a consulta do Supabase traz o cancelamento junto do pedido.
   */
  private cancellationsOf(requests: readonly RideRequest[]): Observable<Cancellation[]> {
    const cancelled = requests.filter((request) => request.status === 'cancelled');
    if (cancelled.length === 0) {
      return of([]);
    }
    const requestIds = idsFilter(cancelled.map((request) => request.id));
    const tripIds = idsFilter(cancelled.map((request) => request.tripId));
    return forkJoin([
      this.http.get<Cancellation[]>(
        `${this.apiBaseUrl}/cancellations?rideRequestId:in=${requestIds}`,
      ),
      this.http.get<Cancellation[]>(`${this.apiBaseUrl}/cancellations?tripId:in=${tripIds}`),
    ]).pipe(map(([ofRequests, ofTrips]) => [...ofRequests, ...ofTrips]));
  }
}
