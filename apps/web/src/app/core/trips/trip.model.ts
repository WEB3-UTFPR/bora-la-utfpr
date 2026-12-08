import { Weekday } from './recurrence';

export type TripDirection = 'to-campus' | 'from-campus';

export interface Place {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

/** Viagem como pode ser vista por qualquer pessoa: sem veículo, placa ou cor (RN28). */
export interface PublicTrip {
  id: string;
  direction: TripDirection;
  origin: string;
  destination: string;
  departureAt: string;
  availableSeats: number;
  route: [number, number][];
  /**
   * A pessoa da sessão é quem dirige esta viagem (US08 CA11). Calculado no serviço, para a tela
   * não mostrar "Solicitar carona" ao motorista sem expor o id dele; visitante recebe `false`.
   */
  isOwnTrip: boolean;
  /**
   * A viagem é uma ocorrência de programação recorrente (US11 CA4, CA5): o detalhe oferece
   * "Apenas hoje" ao cancelar, sem expor o id da programação.
   */
  isRecurring: boolean;
}

/** Viagem agendada e futura que a pessoa da sessão oferece, em "Viagens que ofereço" (US11). */
export type OfferedTrip = Pick<PublicTrip, 'id' | 'origin' | 'destination' | 'departureAt'>;

export interface TripSearch {
  placeId: string;
  direction: TripDirection;
  /** Dia do calendário no fuso local, no formato YYYY-MM-DD. */
  date: string;
}

/** Resultado da busca: a viagem pública com a distância até o local escolhido (RN26). */
export type TripSearchResult = PublicTrip & {
  /** Distância em linha reta do local até o ponto mais próximo da rota. */
  distanceMeters: number;
  /** Rota passa a até `NEARBY_LIMIT_METERS` do local. */
  isNearby: boolean;
};

/** Endereço de encontro informado pela pessoa motorista (US05). */
export interface MeetingAddress {
  street: string;
  number: string;
  neighborhood: string;
  city: string;
}

/** O que a pessoa preenche para publicar uma viagem avulsa (US05). */
export interface PublishTripInput {
  vehicleId: string;
  direction: TripDirection;
  meetingAddress: MeetingAddress;
  route: [number, number][];
  /** Dia do calendário no fuso local, no formato YYYY-MM-DD. */
  date: string;
  /** Horário de saída no fuso local, no formato HH:mm. */
  time: string;
  offeredSeats: number;
}

/** O que a pessoa preenche para publicar uma programação recorrente (US06). */
export interface PublishScheduleInput extends Omit<PublishTripInput, 'date' | 'time'> {
  /** "Começa em", no formato YYYY-MM-DD. */
  startDate: string;
  /** Horário (HH:mm) de cada dia marcado, como `buildOccurrences` recebe. */
  timesByDay: Partial<Record<Weekday, string>>;
}

/** Programação publicada: todas as ocorrências existem, uma vez cada (CA1, CA8). */
export interface PublishedSchedule {
  /** Id que o servidor deu à programação. */
  scheduleId: string;
  /** Quantas viagens a programação tem. */
  tripCount: number;
  /** Data (YYYY-MM-DD) da primeira ocorrência. */
  firstDate: string;
  /** Data (YYYY-MM-DD) da última ocorrência. */
  endDate: string;
}

/**
 * `NETWORK_ERROR`: a consulta falhou (servidor fora do ar ou sem internet, CA7).
 * `TRIP_UNAVAILABLE`: a viagem foi cancelada, lotou ou já saiu (CA5).
 * `TRIP_NOT_FOUND`: a viagem não existe (404); mesma mensagem de indisponível, mas o resolver do
 * detalhe manda para a página 404 (#36 CA7).
 * `PLACE_UNAVAILABLE`: o local escolhido para a busca não existe mais.
 * `PUBLISH_FAILED`: a viagem não foi salva (servidor fora do ar ou sem internet, US05 CA7).
 * `SCHEDULE_PUBLISH_FAILED`: a programação não foi publicada (US06 CA7); a `message` diz se o que esta
 * tentativa salvou foi desfeito ou se sobraram viagens porque o desfazer também falhou (CA8).
 */
export type TripErrorCode =
  | 'NETWORK_ERROR'
  | 'TRIP_UNAVAILABLE'
  | 'TRIP_NOT_FOUND'
  | 'PLACE_UNAVAILABLE'
  | 'PUBLISH_FAILED'
  | 'SCHEDULE_PUBLISH_FAILED';

/** Erro normalizado da camada de dados de viagens (architecture §2.1). */
export interface TripServiceError {
  code: TripErrorCode;
  message: string;
}

/** Falha da publicação da programação (US06 CA7). */
export interface SchedulePublishError extends TripServiceError {
  code: 'SCHEDULE_PUBLISH_FAILED';
  /**
   * Programação que continua salva depois do desfazer, para a nova tentativa reaproveitar (CA8);
   * `null` quando ela não existe (não chegou a ser criada ou foi apagada no desfazer).
   */
  scheduleId: string | null;
}
