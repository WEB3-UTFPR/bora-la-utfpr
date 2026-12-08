import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, defer, forkJoin, map, Observable, of, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { AuthService } from '../auth/auth';
import { hasValidReason } from './cancellation-reason';
import {
  Cancellation,
  CancellationErrorCode,
  CancellationResult,
  CancellationServiceError,
} from './cancellation.model';
import { RideRequest } from './ride.model';
import { hasDeparted, RIDE_CLOCK, TRIP_DEPARTED_MESSAGE, toRideFailed } from './ride.service';

export const INVALID_REASON_MESSAGE = 'Informe um motivo com pelo menos três palavras.';
export const ALREADY_CANCELLED_MESSAGE = 'Este compromisso já foi cancelado.';

/** Só o que o cancelamento lê da viagem gravada no json-server; não sai deste arquivo. */
interface TripRecord {
  id: string;
  departureAt: string;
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
   * O passageiro cancela o próprio pedido pendente (CA1). Confere o motivo antes de tudo (CA6),
   * relê o pedido, a viagem e o cancelamento já gravado para o pedido, e barra pedido já cancelado
   * ou viagem que já saiu (CA11). Grava (1) o cancelamento, com alvo = pedido, e por último (2) o
   * pedido `cancelled`. Pedido pendente não gera infração (CA7). Só erro HTTP vira `RIDE_FAILED`.
   *
   * TODO #22: Sem transação no json-server: se o passo (2) falhar, o cancelamento fica gravado e a
   * nova tentativa o reaproveita, sem repetir o registro (CA10). Na E3 tudo vira uma função do
   * banco chamada por RPC.
   */
  cancelRequest(requestId: string, reason: string): Observable<CancellationResult> {
    return defer(() => {
      const passengerId = this.sessionUserId();
      if (!hasValidReason(reason)) {
        return throwError(() => cancellationError('INVALID_REASON', INVALID_REASON_MESSAGE));
      }

      return this.loadRequest(requestId).pipe(
        switchMap(({ request, trip, cancellations }) => {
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
          if (request.status !== 'pending') {
            throw new Error(`Cancelamento do pedido ${request.id}, que está ${request.status}.`);
          }

          const newCancellation: Omit<Cancellation, 'id'> = {
            actorId: passengerId,
            rideRequestId: request.id,
            tripId: null,
            reason: reason.trim(),
            cancelledAt: now.toISOString(),
            isAutomatic: false,
            isLate: false,
          };
          const saveCancellation: Observable<unknown> =
            cancellations.length > 0
              ? of(null)
              : this.http
                  .post<Cancellation>(`${this.apiBaseUrl}/cancellations`, newCancellation)
                  .pipe(catchError(toRideFailed));

          return saveCancellation.pipe(
            switchMap(() => this.cancelRequestStatus(request.id, now)),
            map((): CancellationResult => ({ infractionRecorded: false })),
          );
        }),
      );
    });
  }

  /**
   * Relê o pedido, a sua viagem e o cancelamento já gravado para ele: a decisão vale para o que
   * está gravado agora, não para o que a tela mostrava.
   */
  private loadRequest(
    requestId: string,
  ): Observable<{ request: RideRequest; trip: TripRecord; cancellations: Cancellation[] }> {
    const id = encodeURIComponent(requestId);
    return this.http.get<RideRequest>(`${this.apiBaseUrl}/rideRequests/${id}`).pipe(
      switchMap((request) =>
        forkJoin({
          request: of(request),
          trip: this.http.get<TripRecord>(
            `${this.apiBaseUrl}/trips/${encodeURIComponent(request.tripId)}`,
          ),
          cancellations: this.http.get<Cancellation[]>(
            `${this.apiBaseUrl}/cancellations?rideRequestId=${id}`,
          ),
        }),
      ),
      catchError(toRideFailed),
    );
  }

  /** Último passo: o pedido passa a `cancelled`, com o horário da decisão. */
  private cancelRequestStatus(requestId: string, now: Date): Observable<RideRequest> {
    return this.http
      .patch<RideRequest>(`${this.apiBaseUrl}/rideRequests/${encodeURIComponent(requestId)}`, {
        status: 'cancelled',
        decidedAt: now.toISOString(),
      })
      .pipe(catchError(toRideFailed));
  }
}
