import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { catchError, forkJoin, map, Observable, throwError } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { Place, TripDirection } from './trip.model';

export const ROUTE_FAILED_MESSAGE =
  'Não foi possível calcular a rota. Confira o ponto escolhido e tente novamente.';

/** O campus é o place `place-utfpr` do `db.json`: as coordenadas vêm de lá, não daqui. */
export const CAMPUS_PLACE_ID = 'place-utfpr';

/** Quantos trechos a linha de exemplo tem entre o ponto e o campus. */
const EXAMPLE_ROUTE_SEGMENTS = 4;

/** Erro normalizado do cálculo de rota (architecture §2.1). */
export interface RouteServiceError {
  code: 'ROUTE_FAILED';
  message: string;
}

const ROUTE_FAILED_ERROR: RouteServiceError = {
  code: 'ROUTE_FAILED',
  message: ROUTE_FAILED_MESSAGE,
};

export function isRouteServiceError(error: unknown): error is RouteServiceError {
  return error === ROUTE_FAILED_ERROR;
}

/** Linha reta de `start` a `end`, com pontos intermediários igualmente espaçados. */
function exampleLine(start: Place, end: Place): [number, number][] {
  return Array.from({ length: EXAMPLE_ROUTE_SEGMENTS + 1 }, (_, i) => {
    const t = i / EXAMPLE_ROUTE_SEGMENTS;
    return [start.lat + t * (end.lat - start.lat), start.lng + t * (end.lng - start.lng)];
  });
}

@Injectable({
  providedIn: 'root',
})
export class RouteService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  /**
   * Rota de exemplo: na ida, do ponto escolhido ao campus; na volta, do campus ao ponto (RN06).
   * TODO #22: Trocar a linha de exemplo pelo OpenRouteService (via Edge Function) na Entrega 3.
   */
  calculateRoute(placeId: string, direction: TripDirection): Observable<[number, number][]> {
    return forkJoin({
      place: this.getPlace(placeId),
      campus: this.getPlace(CAMPUS_PLACE_ID),
    }).pipe(
      // Só a falha HTTP vira erro normalizado; defeito interno segue sem disfarce (lição da US07).
      catchError((error: unknown) =>
        throwError(() => (error instanceof HttpErrorResponse ? ROUTE_FAILED_ERROR : error)),
      ),
      map(({ place, campus }) =>
        direction === 'to-campus' ? exampleLine(place, campus) : exampleLine(campus, place),
      ),
    );
  }

  private getPlace(id: string): Observable<Place> {
    return this.http.get<Place>(`${this.apiBaseUrl}/places/${encodeURIComponent(id)}`);
  }
}
