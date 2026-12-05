import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { catchError, forkJoin, map, Observable, of, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { distanceToRouteMeters, NEARBY_LIMIT_METERS } from './geo';
import {
  Place,
  PublicTrip,
  TripDirection,
  TripSearch,
  TripSearchResult,
  TripServiceError,
} from './trip.model';

export const SEARCH_FAILED_MESSAGE =
  'Não foi possível buscar as caronas agora. Verifique sua conexão e tente novamente.';

export const TRIP_UNAVAILABLE_MESSAGE = 'Esta carona não está mais disponível.';

/** Formato bruto da viagem no json-server; não sai deste arquivo. */
interface TripRecord {
  id: string;
  direction: TripDirection;
  origin: string;
  destination: string;
  departureAt: string;
  offeredSeats: number;
  status: 'scheduled' | 'active' | 'completed' | 'cancelled';
  route: [number, number][];
}

/** Dia do calendário no fuso local do navegador, no formato YYYY-MM-DD. */
export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Na ida o local é onde a pessoa embarca; na volta, onde ela desce (CA2). Nos dois
 * casos a distância é do local até o ponto mais próximo da rota.
 */
function toSearchResult(trip: PublicTrip, place: Place): TripSearchResult {
  const distanceMeters = distanceToRouteMeters(place, trip.route);
  return { ...trip, distanceMeters, isNearby: distanceMeters <= NEARBY_LIMIT_METERS };
}

/** Servidor fora do ar, sem internet ou resposta de erro: a tela só recebe o erro normalizado (CA7). */
function toNetworkError(): Observable<never> {
  const error: TripServiceError = { code: 'NETWORK_ERROR', message: SEARCH_FAILED_MESSAGE };
  return throwError(() => error);
}

const UNAVAILABLE_ERROR: TripServiceError = {
  code: 'TRIP_UNAVAILABLE',
  message: TRIP_UNAVAILABLE_MESSAGE,
};

/**
 * No detalhe, só erro HTTP é traduzido: 404 é viagem inexistente (indisponível, CA5) e os
 * demais são falha de consulta (CA7). Qualquer outro erro segue adiante sem disfarce.
 */
function toTripDetailError(error: unknown): Observable<never> {
  if (!(error instanceof HttpErrorResponse)) {
    return throwError(() => error);
  }
  if (error.status === 404) {
    return throwError(() => UNAVAILABLE_ERROR);
  }
  return toNetworkError();
}

/** Disponível = agendada, com vaga e saída ainda por vir (CA5). */
function isAvailable(record: TripRecord, now: number): boolean {
  return (
    record.status === 'scheduled' &&
    record.offeredSeats > 0 &&
    new Date(record.departureAt).getTime() > now
  );
}

function toPublicTrip(record: TripRecord): PublicTrip {
  return {
    id: record.id,
    direction: record.direction,
    origin: record.origin,
    destination: record.destination,
    departureAt: record.departureAt,
    // TODO #4: Descontar as reservas confirmadas quando a US08 criar as reservas.
    availableSeats: record.offeredSeats,
    route: record.route,
  };
}

@Injectable({
  providedIn: 'root',
})
export class TripService {
  private readonly http = inject(HttpClient);
  // TODO #22: Trocar o json-server pelas tabelas/projeções públicas do Supabase na Entrega 3.
  private readonly apiBaseUrl = inject(API_BASE_URL);

  getPlaces(): Observable<Place[]> {
    return this.http.get<Place[]>(`${this.apiBaseUrl}/places`).pipe(catchError(toNetworkError));
  }

  search(search: TripSearch): Observable<TripSearchResult[]> {
    return forkJoin({
      place: this.http.get<Place>(
        `${this.apiBaseUrl}/places/${encodeURIComponent(search.placeId)}`,
      ),
      records: this.http.get<TripRecord[]>(
        `${this.apiBaseUrl}/trips?direction=${encodeURIComponent(search.direction)}`,
      ),
    }).pipe(
      map(({ place, records }) => {
        const now = Date.now();
        return (
          records
            .filter(
              (record) =>
                record.direction === search.direction &&
                isAvailable(record, now) &&
                toLocalDateKey(new Date(record.departureAt)) === search.date,
            )
            .map((record) => toSearchResult(toPublicTrip(record), place))
            // Ordem crescente de distância: as que passam perto (até 100 m) ficam no topo (CA3).
            .sort((a, b) => a.distanceMeters - b.distanceMeters)
        );
      }),
      catchError(toNetworkError),
    );
  }

  getPublicTrip(id: string): Observable<PublicTrip> {
    return this.http.get<TripRecord>(`${this.apiBaseUrl}/trips/${encodeURIComponent(id)}`).pipe(
      catchError(toTripDetailError),
      switchMap((record) =>
        isAvailable(record, Date.now())
          ? of(toPublicTrip(record))
          : throwError(() => UNAVAILABLE_ERROR),
      ),
    );
  }
}
