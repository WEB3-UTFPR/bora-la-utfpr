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
import { RideRequest, RideRequestSituation, RideRequestSummary } from '../../core/rides/ride.model';
import { isRideServiceError, RideService } from '../../core/rides/ride.service';

/** Texto da spec da US08 ("Mensagens exibidas"). */
export const EMPTY_RECEIVED_MESSAGE = 'Nenhum pedido recebido nas suas viagens.';
export const EMPTY_MY_REQUESTS_MESSAGE = 'Você ainda não pediu nenhuma carona.';

export const UNEXPECTED_RECEIVED_LOAD_ERROR_MESSAGE =
  'Algo deu errado ao carregar os pedidos recebidos. Toque em "Tentar novamente".';

export const UNEXPECTED_DECISION_ERROR_MESSAGE =
  'Algo deu errado ao responder o pedido. Toque em "Aceitar" ou "Recusar" de novo.';

export const UNEXPECTED_MY_REQUESTS_LOAD_ERROR_MESSAGE =
  'Algo deu errado ao carregar os seus pedidos. Toque em "Tentar novamente".';

export const UNEXPECTED_ANSWER_ERROR_MESSAGE =
  'Algo deu errado ao responder a confirmação. Toque em "Confirmar" ou "Recusar" de novo.';

/** Situação de cada pedido (tabela "Situações de um pedido" da spec). */
const SITUATION_LABELS: Record<RideRequestSituation, string> = {
  pending: 'Pendente',
  'awaiting-confirmation': 'Aguardando sua confirmação',
  confirmed: 'Confirmado',
  declined: 'Recusado',
  'auto-cancelled': 'Cancelado automaticamente',
  // Provisórios: a tarefa 4 da #7 escreve "Cancelado por você" e o motivo para a outra pessoa.
  'cancelled-by-passenger': 'Cancelado pelo passageiro',
  'cancelled-by-driver': 'Viagem cancelada pelo motorista',
  expired: 'Encerrado: a viagem já saiu',
};

type RequestsState =
  | { status: 'loading' }
  | { status: 'loaded'; requests: RideRequestSummary[] }
  | { status: 'failed'; message: string };

/** Andamento da última ação sobre um pedido ("Aceitar"/"Recusar" ou "Confirmar"/"Recusar"). */
type ActionState =
  | { status: 'idle' }
  | { status: 'saving'; requestId: string }
  | { status: 'failed'; requestId: string; message: string };

/**
 * "Minhas viagens" (US08): a pessoa que entrou vê aqui os pedidos recebidos nas suas viagens e
 * decide cada um, e acompanha os pedidos que ela fez, respondendo à confirmação de última hora.
 */
@Component({
  selector: 'app-my-trips-page',
  imports: [DatePipe, Button, Message],
  templateUrl: './my-trips-page.html',
})
export class MyTripsPage {
  private readonly rideService = inject(RideService);
  private readonly errorHandler = inject(ErrorHandler);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly emptyReceivedMessage = EMPTY_RECEIVED_MESSAGE;
  protected readonly emptyMyRequestsMessage = EMPTY_MY_REQUESTS_MESSAGE;
  protected readonly situationLabels = SITUATION_LABELS;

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

  /** Uma resposta por vez: durante o envio, os botões ficam desabilitados (CA12). */
  protected readonly answering = computed<boolean>(() => this.answer().status === 'saving');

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

  /** Mensagem da última decisão que falhou neste pedido; some ao tentar de novo. */
  protected decisionError(requestId: string): string | null {
    return actionError(this.decision(), requestId);
  }

  /** Mensagem da última resposta que falhou neste pedido; some ao tentar de novo. */
  protected answerError(requestId: string): string | null {
    return actionError(this.answer(), requestId);
  }

  private decide(requestId: string, save: (id: string) => Observable<RideRequest>): void {
    this.run(this.decision, requestId, save, UNEXPECTED_DECISION_ERROR_MESSAGE, () =>
      this.onRetryReceived(),
    );
  }

  private respond(requestId: string, save: (id: string) => Observable<RideRequest>): void {
    this.run(this.answer, requestId, save, UNEXPECTED_ANSWER_ERROR_MESSAGE, () =>
      this.onRetryMyRequests(),
    );
  }

  /**
   * Uma ação por vez em cada lista. Depois dela, ou de uma recusa do serviço (lotada, cancelada,
   * já saiu — CA7, CA8), a lista é recarregada para mostrar a situação atual. Falha de conexão
   * mantém a lista como estava e deixa tentar de novo (CA12). Defeito interno vai para o
   * `ErrorHandler` com uma mensagem genérica.
   */
  private run(
    state: WritableSignal<ActionState>,
    requestId: string,
    save: (id: string) => Observable<RideRequest>,
    unexpectedMessage: string,
    reload: () => void,
  ): void {
    if (state().status === 'saving') {
      return;
    }
    state.set({ status: 'saving', requestId });
    save(requestId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          state.set({ status: 'idle' });
          reload();
        },
        error: (error: unknown) => {
          if (!isRideServiceError(error)) {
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
