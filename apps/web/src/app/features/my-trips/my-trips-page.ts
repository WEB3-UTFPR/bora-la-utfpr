import {
  Component,
  computed,
  DestroyRef,
  ErrorHandler,
  inject,
  signal,
  WritableSignal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, Observable, of, startWith, switchMap } from 'rxjs';
import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import { RouterLink } from '@angular/router';
import { OfferedTrip } from '../../core/trips/trip.model';
import { isTripServiceError, TripService } from '../../core/trips/trip.service';
import { RideRequestSituation, RideRequestSummary } from '../../core/rides/ride.model';
import { isRideServiceError, RideService } from '../../core/rides/ride.service';
import { CancellationResult } from '../../core/rides/cancellation.model';
import {
  CancellationService,
  isCancellationServiceError,
} from '../../core/rides/cancellation.service';
import {
  CancelReasonDialog,
  CancelReasonDialogResult,
} from '../../shared/components/cancel-reason-dialog/cancel-reason-dialog';

/** Texto da spec da US08 ("Mensagens exibidas"). */
export const EMPTY_RECEIVED_MESSAGE = 'Nenhum pedido recebido nas suas viagens.';
export const EMPTY_MY_REQUESTS_MESSAGE = 'Você ainda não pediu nenhuma carona.';

export const EMPTY_OFFERED_TRIPS_MESSAGE = 'Você não tem viagens agendadas.';

export const UNEXPECTED_RECEIVED_LOAD_ERROR_MESSAGE =
  'Algo deu errado ao carregar os pedidos recebidos. Toque em "Tentar novamente".';

export const UNEXPECTED_OFFERED_TRIPS_LOAD_ERROR_MESSAGE =
  'Algo deu errado ao carregar as viagens que você oferece. Toque em "Tentar novamente".';

export const UNEXPECTED_DECISION_ERROR_MESSAGE =
  'Algo deu errado ao responder o pedido. Toque em "Aceitar" ou "Recusar" de novo.';

export const UNEXPECTED_MY_REQUESTS_LOAD_ERROR_MESSAGE =
  'Algo deu errado ao carregar os seus pedidos. Toque em "Tentar novamente".';

export const UNEXPECTED_ANSWER_ERROR_MESSAGE =
  'Algo deu errado ao responder a confirmação. Toque em "Confirmar" ou "Recusar" de novo.';

export const UNEXPECTED_CANCEL_ERROR_MESSAGE =
  'Algo deu errado ao cancelar. Toque em "Cancelar" de novo.';

/** Textos da spec da US11 ("Mensagens exibidas"). */
export const REQUEST_CANCELLED_MESSAGE = 'Pedido cancelado.';
export const RESERVATION_CANCELLED_MESSAGE = 'Reserva cancelada. O motorista foi avisado.';
export const INFRACTION_RECORDED_MESSAGE =
  'Como faltavam menos de 15 minutos para a saída, foi registrada uma infração.';

type CancelledSituation = 'cancelled-by-passenger' | 'cancelled-by-driver';

/** Situação de cada pedido que não depende de quem olha (tabela "Situações de um pedido", US08). */
const SITUATION_LABELS: Record<Exclude<RideRequestSituation, CancelledSituation>, string> = {
  pending: 'Pendente',
  'awaiting-confirmation': 'Aguardando sua confirmação',
  confirmed: 'Confirmado',
  declined: 'Recusado',
  'auto-cancelled': 'Cancelado automaticamente',
  expired: 'Encerrado: a viagem já saiu',
};

/** Quem olha o pedido: o motorista em "Pedidos recebidos", o passageiro em "Meus pedidos". */
type Viewer = 'driver' | 'passenger';

/**
 * Rótulo da situação para quem olha (tabela "Situações novas de um pedido", US11): quem cancelou
 * vê "Cancelado por você"; a outra pessoa vê quem cancelou e o motivo.
 */
function situationLabel(request: RideRequestSummary, viewer: Viewer): string {
  const reason = request.cancellationReason ?? '';
  switch (request.situation) {
    case 'cancelled-by-passenger':
      return viewer === 'passenger' ? 'Cancelado por você' : `Cancelado pelo passageiro: ${reason}`;
    case 'cancelled-by-driver':
      return viewer === 'driver'
        ? 'Cancelado por você'
        : `Viagem cancelada pelo motorista: ${reason}`;
    default:
      return SITUATION_LABELS[request.situation];
  }
}

/** Mensagem do cancelamento concluído, com o aviso da infração quando houver (CA7). */
function cancelledMessage(situation: RideRequestSituation, result: CancellationResult): string {
  const message =
    situation === 'confirmed' ? RESERVATION_CANCELLED_MESSAGE : REQUEST_CANCELLED_MESSAGE;
  return result.infractionRecorded ? `${message} ${INFRACTION_RECORDED_MESSAGE}` : message;
}

type OfferedTripsState =
  | { status: 'loading' }
  | { status: 'loaded'; trips: OfferedTrip[] }
  | { status: 'failed'; message: string };

type RequestsState =
  | { status: 'loading' }
  | { status: 'loaded'; requests: RideRequestSummary[] }
  | { status: 'failed'; message: string };

/**
 * Andamento da última ação sobre um pedido ("Aceitar"/"Recusar", "Confirmar"/"Recusar" ou
 * "Cancelar"). `succeeded` guarda a mensagem de sucesso que a ação quis mostrar no pedido.
 */
type ActionState =
  | { status: 'idle' }
  | { status: 'saving'; requestId: string }
  | { status: 'succeeded'; requestId: string; message: string }
  | { status: 'failed'; requestId: string; message: string };

/** Erro normalizado de um dos serviços; qualquer outro é defeito interno. */
function isServiceError(error: unknown): error is { code: string; message: string } {
  return isRideServiceError(error) || isCancellationServiceError(error);
}

/**
 * "Minhas viagens" (US08): a pessoa que entrou vê aqui os pedidos recebidos nas suas viagens e
 * decide cada um, e acompanha os pedidos que ela fez, respondendo à confirmação de última hora.
 * Na US11 ganha "Viagens que ofereço", com link para o detalhe de cada viagem.
 */
@Component({
  selector: 'app-my-trips-page',
  imports: [DatePipe, RouterLink, Button, Message, CancelReasonDialog],
  templateUrl: './my-trips-page.html',
})
export class MyTripsPage {
  private readonly rideService = inject(RideService);
  private readonly tripService = inject(TripService);
  private readonly cancellationService = inject(CancellationService);
  private readonly errorHandler = inject(ErrorHandler);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly emptyReceivedMessage = EMPTY_RECEIVED_MESSAGE;
  protected readonly emptyMyRequestsMessage = EMPTY_MY_REQUESTS_MESSAGE;
  protected readonly emptyOfferedTripsMessage = EMPTY_OFFERED_TRIPS_MESSAGE;
  protected readonly situationLabel = situationLabel;

  // Viagens que ofereço (motorista, US11): o caminho até o detalhe, onde ele cancela.

  private readonly offeredTripsReload = signal<number>(0);

  /**
   * Recarregar descarta a consulta anterior (switchMap). Erro normalizado mostra a própria
   * mensagem; defeito interno vai para o `ErrorHandler` com uma mensagem genérica.
   */
  protected readonly offered = toSignal(
    toObservable(this.offeredTripsReload).pipe(
      switchMap(() =>
        this.tripService.listMyOfferedTrips().pipe(
          map((trips): OfferedTripsState => ({ status: 'loaded', trips })),
          catchError((error: unknown) => {
            if (isTripServiceError(error)) {
              return of<OfferedTripsState>({ status: 'failed', message: error.message });
            }
            this.errorHandler.handleError(error);
            return of<OfferedTripsState>({
              status: 'failed',
              message: UNEXPECTED_OFFERED_TRIPS_LOAD_ERROR_MESSAGE,
            });
          }),
          startWith<OfferedTripsState>({ status: 'loading' }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as OfferedTripsState },
  );

  protected readonly offeredTrips = computed(() => {
    const state = this.offered();
    return state.status === 'loaded' ? state.trips : null;
  });
  protected readonly offeredTripsFailure = computed(() => {
    const state = this.offered();
    return state.status === 'failed' ? state.message : null;
  });

  // Pedidos recebidos (motorista)

  private readonly receivedReload = signal<number>(0);

  /** Recarregar descarta a consulta anterior (switchMap). */
  protected readonly received = toSignal(
    toObservable(this.receivedReload).pipe(
      switchMap(() =>
        this.loadRequests(
          this.rideService.listReceivedRequests(),
          UNEXPECTED_RECEIVED_LOAD_ERROR_MESSAGE,
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as RequestsState },
  );

  protected readonly receivedRequests = computed(() => loadedRequests(this.received()));
  /** Falha ao carregar: mensagem com "Tentar novamente" (CA12). */
  protected readonly receivedFailure = computed(() => loadFailure(this.received()));

  protected readonly decision = signal<ActionState>({ status: 'idle' });

  /** Uma decisão por vez: durante o envio, os botões ficam desabilitados (CA12). */
  protected readonly deciding = computed<boolean>(() => this.decision().status === 'saving');

  // Meus pedidos (passageiro)

  private readonly myRequestsReload = signal<number>(0);

  /** Recarregar descarta a consulta anterior (switchMap). */
  protected readonly mine = toSignal(
    toObservable(this.myRequestsReload).pipe(
      switchMap(() =>
        this.loadRequests(
          this.rideService.listMyRequests(),
          UNEXPECTED_MY_REQUESTS_LOAD_ERROR_MESSAGE,
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as RequestsState },
  );

  protected readonly myRequests = computed(() => loadedRequests(this.mine()));
  /** Falha ao carregar: mensagem com "Tentar novamente" (CA12). */
  protected readonly myRequestsFailure = computed(() => loadFailure(this.mine()));

  protected readonly answer = signal<ActionState>({ status: 'idle' });

  /**
   * Uma ação por vez em "Meus pedidos" (responder ou cancelar): durante o envio, os botões ficam
   * desabilitados (CA12 da US08, CA10 da US11).
   */
  protected readonly answering = computed<boolean>(() => this.answer().status === 'saving');

  /** O pedido cuja caixa do motivo está aberta (US11). */
  protected readonly cancelTarget = signal<RideRequestSummary | null>(null);
  protected readonly cancelDialogVisible = signal<boolean>(false);
  protected readonly cancelDialogHeader = computed<string>(() =>
    this.cancelTarget()?.situation === 'confirmed' ? 'Cancelar reserva' : 'Cancelar pedido',
  );

  onRetryOfferedTrips(): void {
    this.offeredTripsReload.update((count) => count + 1);
  }

  onRetryReceived(): void {
    this.receivedReload.update((count) => count + 1);
  }

  onAccept(requestId: string): void {
    this.decide(requestId, (id) => this.rideService.accept(id));
  }

  onDecline(requestId: string): void {
    this.decide(requestId, (id) => this.rideService.decline(id));
  }

  onRetryMyRequests(): void {
    this.myRequestsReload.update((count) => count + 1);
  }

  onConfirm(requestId: string): void {
    this.respond(requestId, (id) => this.rideService.confirm(id));
  }

  onRefuse(requestId: string): void {
    this.respond(requestId, (id) => this.rideService.refuse(id));
  }

  /** Abre a caixa do motivo; nada é gravado até a pessoa confirmar (US11). */
  onCancel(request: RideRequestSummary): void {
    if (this.answering()) {
      return;
    }
    this.cancelTarget.set(request);
    this.cancelDialogVisible.set(true);
  }

  /** Cancela o pedido com o motivo da caixa (CA1, CA2) e mostra o resultado no pedido (CA7). */
  onConfirmCancel({ reason }: CancelReasonDialogResult): void {
    const target = this.cancelTarget();
    if (!target) {
      return;
    }
    this.run(
      this.answer,
      target.id,
      (id) => this.cancellationService.cancelRequest(id, reason),
      UNEXPECTED_CANCEL_ERROR_MESSAGE,
      () => this.onRetryMyRequests(),
      (result) => cancelledMessage(target.situation, result),
    );
  }

  /** Mensagem da última decisão que falhou neste pedido; some ao tentar de novo. */
  protected decisionError(requestId: string): string | null {
    return actionError(this.decision(), requestId);
  }

  /** Mensagem da última resposta que falhou neste pedido; some ao tentar de novo. */
  protected answerError(requestId: string): string | null {
    return actionError(this.answer(), requestId);
  }

  /** Mensagem de sucesso da última ação neste pedido (cancelamento, US11). */
  protected answerSuccess(requestId: string): string | null {
    const state = this.answer();
    return state.status === 'succeeded' && state.requestId === requestId ? state.message : null;
  }

  private decide(requestId: string, save: (id: string) => Observable<unknown>): void {
    this.run(this.decision, requestId, save, UNEXPECTED_DECISION_ERROR_MESSAGE, () =>
      this.onRetryReceived(),
    );
  }

  private respond(requestId: string, save: (id: string) => Observable<unknown>): void {
    this.run(this.answer, requestId, save, UNEXPECTED_ANSWER_ERROR_MESSAGE, () =>
      this.onRetryMyRequests(),
    );
  }

  /**
   * Uma ação por vez em cada lista. Depois dela, ou de uma recusa do serviço (lotada, cancelada,
   * já saiu — CA7, CA8), a lista é recarregada para mostrar a situação atual. Falha de conexão
   * mantém a lista como estava e deixa tentar de novo (CA12). Defeito interno vai para o
   * `ErrorHandler` com uma mensagem genérica. `successMessage`, quando dado, escreve no pedido a
   * mensagem de sucesso da ação.
   */
  private run<T>(
    state: WritableSignal<ActionState>,
    requestId: string,
    save: (id: string) => Observable<T>,
    unexpectedMessage: string,
    reload: () => void,
    successMessage?: (result: T) => string,
  ): void {
    if (state().status === 'saving') {
      return;
    }
    state.set({ status: 'saving', requestId });
    save(requestId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          state.set(
            successMessage
              ? { status: 'succeeded', requestId, message: successMessage(result) }
              : { status: 'idle' },
          );
          reload();
        },
        error: (error: unknown) => {
          if (!isServiceError(error)) {
            this.errorHandler.handleError(error);
            state.set({ status: 'failed', requestId, message: unexpectedMessage });
            return;
          }
          state.set({ status: 'failed', requestId, message: error.message });
          if (error.code !== 'RIDE_FAILED') {
            reload();
          }
        },
      });
  }

  /**
   * Erro normalizado do `RideService` mostra a própria mensagem (CA12). Defeito interno vai para o
   * `ErrorHandler` e a tela mostra uma mensagem genérica, sem fingir falha de conexão.
   */
  private loadRequests(
    source: Observable<RideRequestSummary[]>,
    unexpectedMessage: string,
  ): Observable<RequestsState> {
    return source.pipe(
      map((requests): RequestsState => ({ status: 'loaded', requests })),
      catchError((error: unknown) => {
        if (isRideServiceError(error)) {
          return of<RequestsState>({ status: 'failed', message: error.message });
        }
        this.errorHandler.handleError(error);
        return of<RequestsState>({ status: 'failed', message: unexpectedMessage });
      }),
      startWith<RequestsState>({ status: 'loading' }),
    );
  }
}

function loadedRequests(state: RequestsState): RideRequestSummary[] | null {
  return state.status === 'loaded' ? state.requests : null;
}

function loadFailure(state: RequestsState): string | null {
  return state.status === 'failed' ? state.message : null;
}

function actionError(state: ActionState, requestId: string): string | null {
  return state.status === 'failed' && state.requestId === requestId ? state.message : null;
}
