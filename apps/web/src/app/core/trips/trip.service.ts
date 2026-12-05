import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, forkJoin, map, Observable, throwError } from 'rxjs';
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
  private readonly apiBaseUrl = 'http://localhost:3000';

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
                record.status === 'scheduled' &&
                record.offeredSeats > 0 &&
                new Date(record.departureAt).getTime() > now &&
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
}
