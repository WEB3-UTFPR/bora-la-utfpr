import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { Place, PublicTrip, TripDirection, TripSearch } from './trip.model';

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
    return this.http.get<Place[]>(`${this.apiBaseUrl}/places`);
  }

  search(search: TripSearch): Observable<PublicTrip[]> {
    return this.http
      .get<
        TripRecord[]
      >(`${this.apiBaseUrl}/trips?direction=${encodeURIComponent(search.direction)}`)
      .pipe(
        map((records) => {
          const now = Date.now();
          return records
            .filter(
              (record) =>
                record.direction === search.direction &&
                record.status === 'scheduled' &&
                record.offeredSeats > 0 &&
                new Date(record.departureAt).getTime() > now &&
                toLocalDateKey(new Date(record.departureAt)) === search.date,
            )
            .map(toPublicTrip);
        }),
      );
  }
}
