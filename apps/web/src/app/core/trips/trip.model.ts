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
