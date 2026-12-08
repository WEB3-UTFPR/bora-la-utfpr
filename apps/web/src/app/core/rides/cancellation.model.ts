// TODO #22: Contrato dos cancelamentos no json-server (E2). Na E3 vira tabela do Supabase com RLS,
// e o cancelamento inteiro passa a ser uma única transação no banco.

/**
 * Cancelamento (`Cancellation`), como gravado na coleção `cancellations`. Tem um alvo só: o pedido
 * (`rideRequestId` preenchido, `tripId` nulo) ou a viagem (`tripId` preenchido, `rideRequestId`
 * nulo). `actorId` e `reason` ficam nulos no cancelamento automático.
 *
 * TODO #13: O chat do pedido (US09) usará este registro para se encerrar (RN24).
 */
export interface Cancellation {
  id: string;
  actorId: string | null;
  rideRequestId: string | null;
  tripId: string | null;
  reason: string | null;
  /** Data e hora (ISO) do cancelamento. */
  cancelledAt: string;
  isAutomatic: boolean;
  /** Cancelamento tardio (RN15), decidido na primeira tentativa e reaproveitado nas seguintes. */
  isLate: boolean;
}

/** O que a tela precisa saber de um cancelamento concluído: se nasceu uma infração (CA7). */
export interface CancellationResult {
  infractionRecorded: boolean;
}

export type CancellationErrorCode =
  | 'INVALID_REASON'
  | 'ALREADY_CANCELLED'
  | 'TRIP_DEPARTED'
  | 'RIDE_FAILED';

/** Erro normalizado do `CancellationService` (architecture §2.1). */
export interface CancellationServiceError {
  code: CancellationErrorCode;
  message: string;
}
