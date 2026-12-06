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
}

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

/**
 * `NETWORK_ERROR`: a consulta falhou (servidor fora do ar ou sem internet, CA7).
 * `TRIP_UNAVAILABLE`: a viagem não existe, foi cancelada, lotou ou já saiu (CA5).
 * `PLACE_UNAVAILABLE`: o local escolhido para a busca não existe mais.
 * `PUBLISH_FAILED`: a viagem não foi salva (servidor fora do ar ou sem internet, US05 CA7).
 */
export type TripErrorCode =
  | 'NETWORK_ERROR'
  | 'TRIP_UNAVAILABLE'
  | 'PLACE_UNAVAILABLE'
  | 'PUBLISH_FAILED';

/** Erro normalizado da camada de dados de viagens (architecture §2.1). */
export interface TripServiceError {
  code: TripErrorCode;
  message: string;
}
