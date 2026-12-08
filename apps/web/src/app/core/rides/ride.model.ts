// TODO #22: Contrato dos pedidos e reservas no json-server (E2). Na E3 viram tabelas do Supabase
// com RLS, e a conferência de vagas passa a ser uma operação atômica no banco.

/** Situação do pedido como fica gravada (glossário §5.1, `RideRequest.status`). */
export type RideRequestStatus =
  | 'pending'
  | 'awaiting-confirmation'
  | 'accepted'
  | 'declined'
  | 'auto-cancelled'
  | 'cancelled';

/** Pedido de carona (`RideRequest`), como gravado na coleção `rideRequests`. */
export interface RideRequest {
  id: string;
  tripId: string;
  passengerId: string;
  status: RideRequestStatus;
  /** Data e hora (ISO) do pedido. */
  requestedAt: string;
  /** Data e hora (ISO) da última decisão sobre o pedido; `null` enquanto ninguém decidiu. */
  decidedAt: string | null;
}

/** Situação da reserva como fica gravada (glossário §5.1, `Reservation.status`). */
export type ReservationStatus = 'confirmed' | 'cancelled';

/**
 * Reserva confirmada (`Reservation`), como gravada na coleção `reservations`. `tripId` e
 * `passengerId` repetem os dados do pedido porque o json-server não junta coleções.
 */
export interface Reservation {
  id: string;
  rideRequestId: string;
  tripId: string;
  passengerId: string;
  /** Data e hora (ISO) em que a reserva foi confirmada. */
  confirmedAt: string;
  /** Só a reserva `confirmed` ocupa vaga; a `cancelled` foi desfeita pelo passageiro (US11). */
  status: ReservationStatus;
  /** Confirmação final de presença; só preenchida na confirmação de última hora (CA4, RN10). */
  attendanceConfirmedAt: string | null;
  /** Participação apurada na conclusão da viagem (US13). */
  participated: boolean | null;
}

/**
 * Situação do pedido mostrada na tela. `'confirmed'` corresponde ao `accepted` gravado;
 * `'expired'` não é gravada: é calculada quando a saída passou com o pedido ainda pendente
 * ou aguardando confirmação (CA8). O `cancelled` gravado aparece conforme o alvo do cancelamento
 * (US11): `'cancelled-by-passenger'` quando é o pedido, `'cancelled-by-driver'` quando é a viagem.
 *
 * TODO #22: Na E3, o encerramento pela hora da saída passa a ser gravado no banco; aqui é só calculado na tela.
 */
export type RideRequestSituation =
  | 'pending'
  | 'awaiting-confirmation'
  | 'confirmed'
  | 'declined'
  | 'auto-cancelled'
  | 'cancelled-by-passenger'
  | 'cancelled-by-driver'
  | 'expired';

/** A viagem de um pedido, só com o que as listas de "Minhas viagens" mostram. */
export interface RideRequestTrip {
  id: string;
  origin: string;
  destination: string;
  /** Data e hora (ISO) da saída. */
  departureAt: string;
}

/**
 * Pedido como aparece em "Pedidos recebidos" ou "Meus pedidos": a viagem, a situação de tela e
 * só o primeiro nome da outra pessoa (o motorista para quem pediu, o passageiro para quem recebeu).
 */
export interface RideRequestSummary {
  id: string;
  trip: RideRequestTrip;
  otherPersonFirstName: string;
  situation: RideRequestSituation;
  /** Motivo escrito por quem cancelou (US11); `null` nas situações que não são cancelamento. */
  cancellationReason: string | null;
}

export type RideErrorCode =
  | 'RIDE_FAILED'
  | 'TRIP_FULL'
  | 'TRIP_CANCELLED'
  | 'TRIP_DEPARTED'
  | 'ALREADY_REQUESTED'
  | 'OWN_TRIP';

/** Erro normalizado do `RideService` (architecture §2.1). */
export interface RideServiceError {
  code: RideErrorCode;
  message: string;
}
