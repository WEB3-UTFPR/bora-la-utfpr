import { inject, Injectable, InjectionToken } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { catchError, defer, forkJoin, map, Observable, of, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { AuthService } from '../auth/auth';
import {
  Reservation,
  RideRequest,
  RideRequestSituation,
  RideRequestStatus,
  RideRequestSummary,
  RideServiceError,
} from './ride.model';

export const ALREADY_REQUESTED_MESSAGE = 'Você já tem um pedido ou reserva nesta viagem.';
export const OWN_TRIP_MESSAGE = 'Esta viagem é sua.';
export const TRIP_CANCELLED_MESSAGE = 'Esta viagem foi cancelada.';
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
  origin: string;
  destination: string;
  departureAt: string;
  status: 'scheduled' | 'active' | 'completed' | 'cancelled';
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

/**
 * Só a falha da fonte de dados (`HttpErrorResponse`) vira `RIDE_FAILED` (architecture §2.1).
 * Qualquer outro erro é defeito interno e segue adiante sem disfarce.
 */
function toRideFailed(error: unknown): Observable<never> {
  return throwError(() => (error instanceof HttpErrorResponse ? RIDE_FAILED_ERROR : error));
}

/** Ids sem repetição, na ordem em que aparecem, prontos para o filtro `campo:in=` do json-server. */
function idsFilter(ids: readonly string[]): string {
  return [...new Set(ids)].map((id) => encodeURIComponent(id)).join(',');
}

/**
 * Situação de tela (plano, "Situação mostrada"): `accepted` aparece como `confirmed`, e pedido
 * ainda pendente ou aguardando com a saída já passada aparece como `expired`, sem gravar (CA8).
 */
function situationOf(
  status: RideRequestStatus,
  departureAt: string,
  now: Date,
): RideRequestSituation {
  if (ACTIVE_STATUSES.includes(status) && new Date(departureAt).getTime() <= now.getTime()) {
    return 'expired';
  }
  return status === 'accepted' ? 'confirmed' : status;
}

/** A viagem aceita pedidos desta pessoa? `null` quando sim. "Cancelada" é qualquer status além de `scheduled`. */
function tripRefusal(trip: TripRecord, passengerId: string, now: Date): RideServiceError | null {
  if (trip.driverId === passengerId) {
    return rideError('OWN_TRIP', OWN_TRIP_MESSAGE);
  }
  if (trip.status !== 'scheduled') {
    return rideError('TRIP_CANCELLED', TRIP_CANCELLED_MESSAGE);
  }
  if (new Date(trip.departureAt).getTime() <= now.getTime()) {
    return rideError('TRIP_DEPARTED', TRIP_DEPARTED_MESSAGE);
  }
  return null;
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
            reservations: this.http.get<Reservation[]>(
              `${this.apiBaseUrl}/reservations?${ownedBy}`,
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
   * Junta cada pedido à sua viagem e ao primeiro nome da outra pessoa, que `otherPersonId` aponta.
   * O json-server não junta coleções, então os perfis são lidos de uma vez aqui. Pedido sem viagem
   * ou sem perfil é dado inconsistente: defeito, não falha de conexão. Saída mais próxima primeiro.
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

    return this.http.get<ProfileRecord[]>(`${this.apiBaseUrl}/users?id:in=${personIds}`).pipe(
      map((profiles) => {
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
              situation: situationOf(request.status, trip.departureAt, now),
            };
          })
          .sort(
            (a, b) =>
              new Date(a.trip.departureAt).getTime() - new Date(b.trip.departureAt).getTime(),
          );
      }),
    );
  }
}
