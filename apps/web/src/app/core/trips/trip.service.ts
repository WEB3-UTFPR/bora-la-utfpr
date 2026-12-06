import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { catchError, forkJoin, map, Observable, of, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { ACTIVE_DEMO_USER_ID } from '../vehicles/vehicle.service';
import { distanceToRouteMeters, NEARBY_LIMIT_METERS } from './geo';
import {
  Place,
  MeetingAddress,
  PublicTrip,
  PublishTripInput,
  TripDirection,
  TripSearch,
  TripSearchResult,
  TripServiceError,
} from './trip.model';

export const SEARCH_FAILED_MESSAGE =
  'Não foi possível buscar as caronas agora. Verifique sua conexão e tente novamente.';

export const PLACES_FAILED_MESSAGE =
  'Não foi possível carregar os locais agora. Verifique sua conexão e tente novamente.';

export const PLACE_UNAVAILABLE_MESSAGE =
  'O local escolhido não está mais disponível. Escolha outro local.';

export const TRIP_UNAVAILABLE_MESSAGE = 'Esta carona não está mais disponível.';

export const PUBLISH_FAILED_MESSAGE =
  'Não foi possível publicar a viagem. Verifique sua conexão e tente novamente.';

/** Campus fixo das viagens (RN06): destino na ida, origem na volta. Mesmo nome do place `place-utfpr`. */
export const CAMPUS_NAME = 'UTFPR Campus Guarapuava';

/** Formato bruto da viagem no json-server; não sai deste arquivo. */
interface TripRecord {
  id: string;
  driverId: string;
  vehicleId: string;
  /** Endereço de encontro em texto (US05); as viagens mais antigas do `db.json` não têm. */
  meetingAddress?: string;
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

const SEARCH_FAILED_ERROR: TripServiceError = {
  code: 'NETWORK_ERROR',
  message: SEARCH_FAILED_MESSAGE,
};

const PLACES_FAILED_ERROR: TripServiceError = {
  code: 'NETWORK_ERROR',
  message: PLACES_FAILED_MESSAGE,
};

const PLACE_UNAVAILABLE_ERROR: TripServiceError = {
  code: 'PLACE_UNAVAILABLE',
  message: PLACE_UNAVAILABLE_MESSAGE,
};

const UNAVAILABLE_ERROR: TripServiceError = {
  code: 'TRIP_UNAVAILABLE',
  message: TRIP_UNAVAILABLE_MESSAGE,
};

const PUBLISH_FAILED_ERROR: TripServiceError = {
  code: 'PUBLISH_FAILED',
  message: PUBLISH_FAILED_MESSAGE,
};

/** Falha normalizada da publicação (CA7); qualquer outro erro é defeito interno. */
export function isPublishFailedError(error: unknown): error is TripServiceError {
  return error === PUBLISH_FAILED_ERROR;
}

/** Ponta da viagem definida pela pessoa, como as viagens aparecem na busca ("Centro, Guarapuava"). */
function meetingPointName(address: MeetingAddress): string {
  return `${address.neighborhood.trim()}, ${address.city.trim()}`;
}

function meetingAddressText(address: MeetingAddress): string {
  return `${address.street.trim()}, ${address.number.trim()} - ${meetingPointName(address)}`;
}

/** Registro novo: campus fixo conforme o sentido (RN06), saída local em ISO, sempre `scheduled`. */
function toNewRecord(input: PublishTripInput, driverId: string): Omit<TripRecord, 'id'> {
  const meetingPoint = meetingPointName(input.meetingAddress);
  const toCampus = input.direction === 'to-campus';
  return {
    driverId,
    vehicleId: input.vehicleId,
    direction: input.direction,
    origin: toCampus ? meetingPoint : CAMPUS_NAME,
    destination: toCampus ? CAMPUS_NAME : meetingPoint,
    meetingAddress: meetingAddressText(input.meetingAddress),
    route: input.route,
    departureAt: new Date(`${input.date}T${input.time}`).toISOString(),
    offeredSeats: input.offeredSeats,
    status: 'scheduled',
  };
}

/**
 * Só a falha da fonte de dados (`HttpErrorResponse`) vira erro normalizado (architecture §2.1).
 * Qualquer outro erro é defeito interno e segue adiante sem disfarce.
 */
function translateHttpError(
  translate: (error: HttpErrorResponse) => TripServiceError,
): (error: unknown) => Observable<never> {
  return (error) =>
    throwError(() => (error instanceof HttpErrorResponse ? translate(error) : error));
}

/** 404 é recurso inexistente; os demais erros HTTP são falha de consulta (CA7). */
function notFoundOr(
  notFound: TripServiceError,
  otherwise: TripServiceError,
): (error: HttpErrorResponse) => TripServiceError {
  return (error) => (error.status === 404 ? notFound : otherwise);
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
    return this.http
      .get<Place[]>(`${this.apiBaseUrl}/places`)
      .pipe(catchError(translateHttpError(() => PLACES_FAILED_ERROR)));
  }

  search(search: TripSearch): Observable<TripSearchResult[]> {
    return forkJoin({
      // Local removido depois de escolhido: mensagem própria, não "verifique sua conexão".
      place: this.http
        .get<Place>(`${this.apiBaseUrl}/places/${encodeURIComponent(search.placeId)}`)
        .pipe(
          catchError(translateHttpError(notFoundOr(PLACE_UNAVAILABLE_ERROR, SEARCH_FAILED_ERROR))),
        ),
      records: this.http
        .get<
          TripRecord[]
        >(`${this.apiBaseUrl}/trips?direction=${encodeURIComponent(search.direction)}`)
        .pipe(catchError(translateHttpError(() => SEARCH_FAILED_ERROR))),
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
    );
  }

  getPublicTrip(id: string): Observable<PublicTrip> {
    return this.http.get<TripRecord>(`${this.apiBaseUrl}/trips/${encodeURIComponent(id)}`).pipe(
      // No detalhe, 404 é viagem inexistente: indisponível (CA5), não falha de consulta.
      catchError(translateHttpError(notFoundOr(UNAVAILABLE_ERROR, SEARCH_FAILED_ERROR))),
      switchMap((record) =>
        isAvailable(record, Date.now())
          ? of(toPublicTrip(record))
          : throwError(() => UNAVAILABLE_ERROR),
      ),
    );
  }

  /**
   * Publica uma viagem avulsa (US05, CA4). Só a falha HTTP vira `PUBLISH_FAILED` (CA7).
   * TODO #22: Trocar o `POST /trips` do json-server pela tabela de viagens do Supabase na Entrega 3.
   */
  publishTrip(input: PublishTripInput): Observable<PublicTrip> {
    // TODO #11: Usar a pessoa da sessão (AuthService) no lugar da pessoa de demonstração.
    const record = toNewRecord(input, ACTIVE_DEMO_USER_ID);
    return this.http.post<TripRecord>(`${this.apiBaseUrl}/trips`, record).pipe(
      catchError(translateHttpError(() => PUBLISH_FAILED_ERROR)),
      map((created) => toPublicTrip(created)),
    );
  }
}
