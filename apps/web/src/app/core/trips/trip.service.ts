import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  catchError,
  concat,
  concatMap,
  defer,
  forkJoin,
  from,
  map,
  Observable,
  of,
  switchMap,
  tap,
  throwError,
  toArray,
} from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { ACTIVE_DEMO_USER_ID } from '../vehicles/vehicle.service';
import { distanceToRouteMeters, NEARBY_LIMIT_METERS } from './geo';
import { toLocalDateKey } from './local-date';
import { buildOccurrences, Weekday } from './recurrence';
import {
  Place,
  MeetingAddress,
  PublicTrip,
  PublishedSchedule,
  PublishScheduleInput,
  PublishTripInput,
  SchedulePublishError,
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

export const SCHEDULE_PUBLISH_FAILED_MESSAGE =
  'Não foi possível publicar a programação. Nenhuma viagem foi criada. Verifique sua conexão e toque em "Publicar" de novo.';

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
  /** Programação que gerou a viagem (US06); viagens avulsas não têm. */
  recurringScheduleId?: string | null;
}

/** Campos comuns à viagem e à programação, como o json-server os grava. */
type TripCommonFields = Pick<
  TripRecord,
  | 'driverId'
  | 'vehicleId'
  | 'direction'
  | 'origin'
  | 'destination'
  | 'meetingAddress'
  | 'route'
  | 'offeredSeats'
>;

/** Formato bruto da programação recorrente no json-server (glossário §5.1); não sai deste arquivo. */
interface RecurringScheduleRecord extends TripCommonFields {
  id: string;
  /** Data (YYYY-MM-DD) da primeira ocorrência. */
  startDate: string;
  /** Data (YYYY-MM-DD) da última ocorrência (RN11). */
  endDate: string;
  /** Dias da semana marcados (1 a 6) e o horário (HH:mm) de cada um. */
  weeklyDepartureTimes: Partial<Record<Weekday, string>>;
}

/** Reexportada para os imports atuais; a regra mora em `local-date.ts`. */
export { toLocalDateKey };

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

/** Campus fixo conforme o sentido (RN06) e o endereço de encontro em texto. */
function toCommonFields(
  input: Omit<PublishTripInput, 'date' | 'time'>,
  driverId: string,
): TripCommonFields {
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
    offeredSeats: input.offeredSeats,
  };
}

/** Registro novo: campus fixo conforme o sentido (RN06), saída local em ISO, sempre `scheduled`. */
function toNewRecord(input: PublishTripInput, driverId: string): Omit<TripRecord, 'id'> {
  return {
    ...toCommonFields(input, driverId),
    departureAt: new Date(`${input.date}T${input.time}`).toISOString(),
    status: 'scheduled',
  };
}

/** Falha da publicação da programação, com a programação que ficou salva (CA7, CA8). */
function schedulePublishFailed(scheduleId: string | null): SchedulePublishError {
  return { code: 'SCHEDULE_PUBLISH_FAILED', message: SCHEDULE_PUBLISH_FAILED_MESSAGE, scheduleId };
}

/** Falha normalizada da publicação da programação (CA7); qualquer outro erro é defeito interno. */
export function isSchedulePublishFailedError(error: unknown): error is SchedulePublishError {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'SCHEDULE_PUBLISH_FAILED'
  );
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

  /**
   * Publica uma programação recorrente, tudo ou nada (US06, CA1, CA5, CA7, CA8).
   *
   * Sem `scheduleId`, cria a programação e usa o id que o servidor devolve (o json-server
   * descarta o id enviado). Com `scheduleId` (nova tentativa), busca as viagens já ligadas a ela
   * e só cria as ocorrências cujo `departureAt` ainda não existe: a identidade de cada ocorrência
   * é a programação mais a data e hora de saída (CA8).
   *
   * As viagens são enviadas em sequência, não em paralelo: na falha, nada depois dela é enviado,
   * o que sobra para desfazer é só o que já foi confirmado, e o json-server (que regrava o
   * `db.json` a cada escrita) não recebe dezenas de escritas simultâneas.
   *
   * Em qualquer falha, desfaz o que esta tentativa criou: as viagens primeiro e a programação por
   * último, se nasceu nesta tentativa (o json-server anula o vínculo das viagens ao apagar a
   * programação). Só erro HTTP vira `SCHEDULE_PUBLISH_FAILED`; defeito interno segue adiante.
   *
   * TODO #22: Trocar o desfazer feito pelo app por uma única chamada atômica (RPC) no Supabase na
   * Entrega 3.
   */
  publishSchedule(
    input: PublishScheduleInput,
    scheduleId: string | null = null,
  ): Observable<PublishedSchedule> {
    return defer(() => {
      // "Agora" é a hora do envio: uma ocorrência que passou com a tela aberta não é criada.
      const occurrences = buildOccurrences(
        // Os ids das ocorrências não são gravados: o json-server os trocaria (spec, terceiro ajuste).
        { scheduleId: '', startDate: input.startDate, timesByDay: input.timesByDay },
        new Date(),
      );
      const first = occurrences.at(0);
      const last = occurrences.at(-1);
      if (!first || !last) {
        // A tela só publica uma programação válida, que sempre tem ocorrência: isto é defeito.
        return throwError(() => new Error('Programação sem nenhuma ocorrência.'));
      }
      // TODO #11: Usar a pessoa da sessão (AuthService) no lugar da pessoa de demonstração.
      const driverId = ACTIVE_DEMO_USER_ID;
      const records = occurrences.map((occurrence) =>
        toNewRecord({ ...input, date: occurrence.date, time: occurrence.time }, driverId),
      );
      const schedule: Omit<RecurringScheduleRecord, 'id'> = {
        ...toCommonFields(input, driverId),
        startDate: first.date,
        endDate: last.date,
        weeklyDepartureTimes: input.timesByDay,
      };

      // O que esta tentativa criou, para desfazer na falha.
      let createdScheduleId: string | null = null;
      const createdTripIds: string[] = [];

      const target$: Observable<{ id: string; existing: Set<number> }> = scheduleId
        ? this.existingDepartures(scheduleId).pipe(
            map((existing) => ({ id: scheduleId, existing })),
          )
        : this.http
            .post<RecurringScheduleRecord>(`${this.apiBaseUrl}/recurringSchedules`, schedule)
            .pipe(
              tap((created) => (createdScheduleId = created.id)),
              map((created) => ({ id: created.id, existing: new Set<number>() })),
            );

      return target$.pipe(
        switchMap(({ id, existing }) =>
          from(
            records.filter((record) => !existing.has(new Date(record.departureAt).getTime())),
          ).pipe(
            concatMap((record) =>
              this.http.post<TripRecord>(`${this.apiBaseUrl}/trips`, {
                ...record,
                recurringScheduleId: id,
              }),
            ),
            tap((created) => createdTripIds.push(created.id)),
            toArray(),
            map(
              (): PublishedSchedule => ({
                scheduleId: id,
                tripCount: occurrences.length,
                firstDate: first.date,
                endDate: last.date,
              }),
            ),
          ),
        ),
        catchError((error: unknown) =>
          this.undo(createdTripIds, createdScheduleId).pipe(
            switchMap((undone) => {
              // A programação continua salva se veio de antes ou se não deu para apagá-la.
              const kept =
                createdScheduleId === null ? scheduleId : undone ? null : createdScheduleId;
              return throwError(() =>
                error instanceof HttpErrorResponse ? schedulePublishFailed(kept) : error,
              );
            }),
          ),
        ),
      );
    });
  }

  /** Saídas (em milissegundos) das viagens já ligadas à programação: sobra de uma tentativa (CA8). */
  private existingDepartures(scheduleId: string): Observable<Set<number>> {
    return this.http
      .get<
        TripRecord[]
      >(`${this.apiBaseUrl}/trips?recurringScheduleId=${encodeURIComponent(scheduleId)}`)
      .pipe(
        map((records) => new Set(records.map((record) => new Date(record.departureAt).getTime()))),
      );
  }

  /**
   * Apaga, em sequência, as viagens criadas e depois a programação criada (se houver). Para na
   * primeira falha: sem apagar a programação, o que sobrou continua ligado a ela e a nova
   * tentativa encontra (CA8). Devolve `true` só se tudo foi apagado.
   */
  private undo(tripIds: string[], scheduleId: string | null): Observable<boolean> {
    const urls = [
      ...tripIds.map((id) => `${this.apiBaseUrl}/trips/${encodeURIComponent(id)}`),
      ...(scheduleId === null
        ? []
        : [`${this.apiBaseUrl}/recurringSchedules/${encodeURIComponent(scheduleId)}`]),
    ];
    return concat(...urls.map((url) => this.http.delete(url))).pipe(
      toArray(),
      map(() => true),
      catchError(() => of(false)),
    );
  }
}
