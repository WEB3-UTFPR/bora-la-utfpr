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
import { AuthService } from '../auth/auth';
import { distanceToRouteMeters, NEARBY_LIMIT_METERS } from './geo';
import { toLocalDateKey } from './local-date';
import { buildOccurrences, Weekday } from './recurrence';
import { Reservation } from '../rides/ride.model';
import {
  Place,
  MeetingAddress,
  OfferedTrip,
  PublicTrip,
  PublishedSchedule,
  PublishScheduleInput,
  PublishTripInput,
  SchedulePublishError,
  TripDirection,
  TripErrorCode,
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

export const OFFERED_TRIPS_FAILED_MESSAGE =
  'Não foi possível carregar as suas viagens agora. Verifique sua conexão e tente novamente.';

export const SCHEDULE_PUBLISH_FAILED_MESSAGE =
  'Não foi possível publicar a programação. Nenhuma viagem foi criada. Verifique sua conexão e toque em "Publicar" de novo.';

/** O desfazer também falhou e sobraram viagens desta tentativa (CA7, CA8). */
export const SCHEDULE_PUBLISH_LEFTOVER_MESSAGE =
  'Não foi possível publicar a programação, e algumas viagens ficaram salvas. Não saia desta tela: verifique sua conexão e toque em "Publicar" de novo para concluir sem duplicar.';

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

/** Viagem que não existe: mesma mensagem, código próprio para o resolver ir à 404 (#36 CA7). */
const NOT_FOUND_ERROR: TripServiceError = {
  code: 'TRIP_NOT_FOUND',
  message: TRIP_UNAVAILABLE_MESSAGE,
};

const OFFERED_TRIPS_FAILED_ERROR: TripServiceError = {
  code: 'NETWORK_ERROR',
  message: OFFERED_TRIPS_FAILED_MESSAGE,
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

/**
 * Falha da publicação da programação, com a programação que ficou salva (CA7, CA8). Mesmo código
 * nos dois casos, porque a tela age igual (mostra a mensagem e guarda o id); o texto muda quando
 * o desfazer falhou e sobraram viagens desta tentativa.
 */
function schedulePublishFailed(
  scheduleId: string | null,
  tripsLeft: boolean,
): SchedulePublishError {
  return {
    code: 'SCHEDULE_PUBLISH_FAILED',
    message: tripsLeft ? SCHEDULE_PUBLISH_LEFTOVER_MESSAGE : SCHEDULE_PUBLISH_FAILED_MESSAGE,
    scheduleId,
  };
}

const COMMON_FIELD_KEYS: (keyof TripCommonFields)[] = [
  'driverId',
  'vehicleId',
  'direction',
  'origin',
  'destination',
  'meetingAddress',
  'route',
  'offeredSeats',
];

/** A viagem salva é a ocorrência desejada: mesma saída e mesmos campos comuns (CA8). */
function sameTrip(saved: TripRecord, wanted: Omit<TripRecord, 'id'>): boolean {
  return (
    new Date(saved.departureAt).getTime() === new Date(wanted.departureAt).getTime() &&
    COMMON_FIELD_KEYS.every((key) => JSON.stringify(saved[key]) === JSON.stringify(wanted[key]))
  );
}

/**
 * Compara as viagens que sobraram de uma tentativa com as ocorrências atuais: as que batem ficam
 * (uma por ocorrência), as demais saem, e só as ocorrências sem viagem são criadas (CA8).
 */
function reconcile(
  saved: TripRecord[],
  wanted: Omit<TripRecord, 'id'>[],
): { staleIds: string[]; missing: Omit<TripRecord, 'id'>[] } {
  const missing = [...wanted];
  const staleIds: string[] = [];
  for (const trip of saved) {
    const index = missing.findIndex((record) => sameTrip(trip, record));
    if (index === -1) {
      staleIds.push(trip.id);
    } else {
      missing.splice(index, 1);
    }
  }
  return { staleIds, missing };
}

const TRIP_ERROR_CODES: readonly string[] = [
  'NETWORK_ERROR',
  'TRIP_UNAVAILABLE',
  'TRIP_NOT_FOUND',
  'PLACE_UNAVAILABLE',
  'PUBLISH_FAILED',
  'SCHEDULE_PUBLISH_FAILED',
] satisfies TripErrorCode[];

/** Erro normalizado deste serviço; qualquer outro erro é defeito interno. */
export function isTripServiceError(error: unknown): error is TripServiceError {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const { code, message } = error as { code?: unknown; message?: unknown };
  return typeof code === 'string' && TRIP_ERROR_CODES.includes(code) && typeof message === 'string';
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

/** Ids sem repetição, na ordem em que aparecem, prontos para o filtro `campo:in=` do json-server. */
function idsFilter(ids: readonly string[]): string {
  return [...new Set(ids)].map((id) => encodeURIComponent(id)).join(',');
}

/** Reservas confirmadas por viagem; pedidos pendentes não ocupam vaga (RN08). */
function countByTrip(reservations: readonly Pick<Reservation, 'tripId'>[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const reservation of reservations) {
    counts.set(reservation.tripId, (counts.get(reservation.tripId) ?? 0) + 1);
  }
  return counts;
}

/**
 * Vagas disponíveis = oferecidas − reservas confirmadas (CA3, RN27). `isOwnTrip` compara o
 * motorista com o perfil da sessão (`null` para visitante), sem levar o `driverId` para fora (US08 CA11).
 * `isRecurring` diz se a viagem veio de uma programação, sem levar o id dela para fora (US11).
 */
function toPublicTrip(
  record: TripRecord,
  sessionUserId: string | null,
  confirmedReservations = 0,
): PublicTrip {
  return {
    id: record.id,
    direction: record.direction,
    origin: record.origin,
    destination: record.destination,
    departureAt: record.departureAt,
    availableSeats: Math.max(record.offeredSeats - confirmedReservations, 0),
    route: record.route,
    isOwnTrip: sessionUserId !== null && record.driverId === sessionUserId,
    isRecurring: record.recurringScheduleId != null,
  };
}

@Injectable({
  providedIn: 'root',
})
export class TripService {
  private readonly http = inject(HttpClient);
  // TODO #22: Trocar o json-server pelas tabelas/projeções públicas do Supabase na Entrega 3.
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly authService = inject(AuthService);

  /** Perfil da sessão, ou `null` para visitante: só diz se a viagem é da própria pessoa. */
  private sessionUserId(): string | null {
    return this.authService.isSignedIn() ? (this.authService.currentUser()?.id ?? null) : null;
  }

  /**
   * Perfil de quem entrou, motorista das viagens publicadas (US02 CA1). Sem sessão não há
   * motorista: as telas de oferta exigem login (signedInGuard), então publicar sem ela é defeito.
   */
  private driverId(): string {
    const user = this.authService.isSignedIn() ? this.authService.currentUser() : null;
    if (!user) {
      throw new Error('Publicação de viagem sem pessoa conectada.');
    }
    return user.id;
  }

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
      switchMap(({ place, records }) => {
        const now = Date.now();
        const candidates = records.filter(
          (record) =>
            record.direction === search.direction &&
            isAvailable(record, now) &&
            toLocalDateKey(new Date(record.departureAt)) === search.date,
        );
        if (candidates.length === 0) {
          return of([]);
        }
        return this.confirmedReservations(
          `tripId:in=${idsFilter(candidates.map((record) => record.id))}`,
        ).pipe(
          map((reservations) => {
            const taken = countByTrip(reservations);
            const sessionUserId = this.sessionUserId();
            return (
              candidates
                .map((record) => toPublicTrip(record, sessionUserId, taken.get(record.id)))
                // Viagem lotada não aparece como opção (RN27).
                .filter((trip) => trip.availableSeats > 0)
                .map((trip) => toSearchResult(trip, place))
                // Ordem crescente de distância: as que passam perto (até 100 m) ficam no topo (CA3).
                .sort((a, b) => a.distanceMeters - b.distanceMeters)
            );
          }),
        );
      }),
    );
  }

  /**
   * Reservas confirmadas das viagens do filtro, numa consulta só (`tripId` fica gravado na
   * reserva para isso). A falha é tratada como falha da busca (CA7 da US07).
   */
  private confirmedReservations(tripFilter: string): Observable<Reservation[]> {
    return this.http
      .get<Reservation[]>(`${this.apiBaseUrl}/reservations?${tripFilter}&status=confirmed`)
      .pipe(catchError(translateHttpError(() => SEARCH_FAILED_ERROR)));
  }

  getPublicTrip(id: string): Observable<PublicTrip> {
    return this.http.get<TripRecord>(`${this.apiBaseUrl}/trips/${encodeURIComponent(id)}`).pipe(
      // No detalhe, 404 é viagem inexistente (#36 CA7), não falha de consulta.
      catchError(translateHttpError(notFoundOr(NOT_FOUND_ERROR, SEARCH_FAILED_ERROR))),
      switchMap((record) =>
        isAvailable(record, Date.now())
          ? this.confirmedReservations(`tripId=${encodeURIComponent(record.id)}`).pipe(
              // Lotada continua abrindo, com 0 vagas: o passageiro confirmado precisa do
              // detalhe (CA10). Só a busca tira a viagem lotada (RN27).
              map((reservations) =>
                toPublicTrip(record, this.sessionUserId(), reservations.length),
              ),
            )
          : throwError(() => UNAVAILABLE_ERROR),
      ),
    );
  }

  /**
   * "Viagens que ofereço" (US11): as viagens agendadas e com saída futura da pessoa da sessão, da
   * mais próxima para a mais distante, para ela chegar ao detalhe e cancelar. Sem sessão é defeito
   * (a tela exige login).
   */
  listMyOfferedTrips(): Observable<OfferedTrip[]> {
    return defer(() => {
      const driverId = this.driverId();
      return this.http
        .get<
          TripRecord[]
        >(`${this.apiBaseUrl}/trips?driverId=${encodeURIComponent(driverId)}&status=scheduled`)
        .pipe(
          catchError(translateHttpError(() => OFFERED_TRIPS_FAILED_ERROR)),
          map((records) => {
            const now = Date.now();
            return records
              .filter(
                (record) =>
                  record.driverId === driverId &&
                  record.status === 'scheduled' &&
                  new Date(record.departureAt).getTime() > now,
              )
              .sort((a, b) => new Date(a.departureAt).getTime() - new Date(b.departureAt).getTime())
              .map(
                (record): OfferedTrip => ({
                  id: record.id,
                  origin: record.origin,
                  destination: record.destination,
                  departureAt: record.departureAt,
                }),
              );
          }),
        );
    });
  }

  /**
   * Publica uma viagem avulsa (US05, CA4). Só a falha HTTP vira `PUBLISH_FAILED` (CA7).
   * TODO #22: Trocar o `POST /trips` do json-server pela tabela de viagens do Supabase na Entrega 3.
   */
  publishTrip(input: PublishTripInput): Observable<PublicTrip> {
    return defer(() =>
      this.http.post<TripRecord>(`${this.apiBaseUrl}/trips`, toNewRecord(input, this.driverId())),
    ).pipe(
      catchError(translateHttpError(() => PUBLISH_FAILED_ERROR)),
      map((created) => toPublicTrip(created, this.sessionUserId())),
    );
  }

  /**
   * Publica uma programação recorrente, tudo ou nada (US06, CA1, CA5, CA7, CA8).
   *
   * Sem `scheduleId`, cria a programação e usa o id que o servidor devolve (o json-server
   * descarta o id enviado). Com `scheduleId` (nova tentativa), acerta a programação salva com o
   * formulário atual (CA8), nesta ordem: busca as viagens já ligadas a ela; regrava a programação
   * (`PUT`) com os dados e a janela de seis meses desta tentativa; apaga as viagens que não batem
   * mais (saída fora da lista nova ou campos comuns diferentes, e repetidas); cria só as que
   * faltam. Cada passo só começa depois do anterior: uma falha deixa sobras que a próxima
   * tentativa, com o mesmo id, termina de acertar; nada do que já foi acertado precisa voltar
   * atrás, e basta desfazer as viagens criadas nesta tentativa.
   *
   * As viagens são enviadas em sequência, não em paralelo: na falha, nada depois dela é enviado,
   * o que sobra para desfazer é só o que já foi confirmado, e o json-server (que regrava o
   * `db.json` a cada escrita) não recebe dezenas de escritas simultâneas.
   *
   * Em qualquer falha, desfaz o que esta tentativa criou: as viagens primeiro e a programação por
   * último, se nasceu nesta tentativa (o json-server anula o vínculo das viagens ao apagar a
   * programação). As viagens que não batiam e já foram apagadas não voltam. Só erro HTTP vira
   * `SCHEDULE_PUBLISH_FAILED`, com outra mensagem se o desfazer falhou e sobraram viagens desta
   * tentativa; defeito interno segue adiante.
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
      const driverId = this.driverId();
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

      const target$: Observable<{ id: string; missing: Omit<TripRecord, 'id'>[] }> = scheduleId
        ? this.reconcileSchedule(scheduleId, schedule, records).pipe(
            map((missing) => ({ id: scheduleId, missing })),
          )
        : this.http
            .post<RecurringScheduleRecord>(`${this.apiBaseUrl}/recurringSchedules`, schedule)
            .pipe(
              tap((created) => (createdScheduleId = created.id)),
              map((created) => ({ id: created.id, missing: records })),
            );

      return target$.pipe(
        switchMap(({ id, missing }) =>
          from(missing).pipe(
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
            switchMap(({ tripsLeft, scheduleLeft }) => {
              // A programação continua salva se veio de antes ou se não deu para apagá-la.
              const kept =
                createdScheduleId === null ? scheduleId : scheduleLeft ? createdScheduleId : null;
              return throwError(() =>
                error instanceof HttpErrorResponse ? schedulePublishFailed(kept, tripsLeft) : error,
              );
            }),
          ),
        ),
      );
    });
  }

  /**
   * Nova tentativa (CA8): busca as viagens que sobraram, regrava a programação com os dados
   * atuais, apaga em sequência as que não batem mais e devolve as ocorrências que faltam criar.
   */
  private reconcileSchedule(
    scheduleId: string,
    schedule: Omit<RecurringScheduleRecord, 'id'>,
    records: Omit<TripRecord, 'id'>[],
  ): Observable<Omit<TripRecord, 'id'>[]> {
    const id = encodeURIComponent(scheduleId);
    return this.http.get<TripRecord[]>(`${this.apiBaseUrl}/trips?recurringScheduleId=${id}`).pipe(
      map((saved) => reconcile(saved, records)),
      switchMap(({ staleIds, missing }) =>
        concat(
          this.http.put(`${this.apiBaseUrl}/recurringSchedules/${id}`, schedule),
          ...staleIds.map((staleId) =>
            this.http.delete(`${this.apiBaseUrl}/trips/${encodeURIComponent(staleId)}`),
          ),
        ).pipe(
          toArray(),
          map(() => missing),
        ),
      ),
    );
  }

  /**
   * Apaga, em sequência, as viagens criadas e depois a programação criada (se houver). Para na
   * primeira falha: sem apagar a programação, o que sobrou continua ligado a ela e a nova
   * tentativa encontra (CA8). Diz se sobraram viagens e se a programação criada ficou.
   */
  private undo(
    tripIds: string[],
    scheduleId: string | null,
  ): Observable<{ tripsLeft: boolean; scheduleLeft: boolean }> {
    const urls = [
      ...tripIds.map((id) => `${this.apiBaseUrl}/trips/${encodeURIComponent(id)}`),
      ...(scheduleId === null
        ? []
        : [`${this.apiBaseUrl}/recurringSchedules/${encodeURIComponent(scheduleId)}`]),
    ];
    let deleted = 0;
    const outcome = () => ({
      tripsLeft: deleted < tripIds.length,
      scheduleLeft: scheduleId !== null && deleted < urls.length,
    });
    return concat(...urls.map((url) => this.http.delete(url))).pipe(
      tap(() => deleted++),
      toArray(),
      map(outcome),
      // A falha do desfazer não é engolida: ela muda a mensagem devolvida à tela.
      catchError(() => of(outcome())),
    );
  }
}
