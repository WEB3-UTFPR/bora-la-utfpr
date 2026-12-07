import { Component, computed, DestroyRef, ErrorHandler, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, Observable, of, startWith, switchMap } from 'rxjs';
import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import { RideRequest, RideRequestSituation, RideRequestSummary } from '../../core/rides/ride.model';
import { isRideServiceError, RideService } from '../../core/rides/ride.service';

/** Texto da spec da US08 ("Mensagens exibidas"). */
export const EMPTY_RECEIVED_MESSAGE = 'Nenhum pedido recebido nas suas viagens.';

export const UNEXPECTED_RECEIVED_LOAD_ERROR_MESSAGE =
  'Algo deu errado ao carregar os pedidos recebidos. Toque em "Tentar novamente".';

export const UNEXPECTED_DECISION_ERROR_MESSAGE =
  'Algo deu errado ao responder o pedido. Toque em "Aceitar" ou "Recusar" de novo.';

/** Situação de cada pedido como o motorista a lê (tabela "Situações de um pedido" da spec). */
const RECEIVED_SITUATION_LABELS: Record<RideRequestSituation, string> = {
  pending: 'Pendente',
  'awaiting-confirmation': 'Aguardando sua confirmação',
  confirmed: 'Confirmado',
  declined: 'Recusado',
  'auto-cancelled': 'Cancelado automaticamente',
  expired: 'Encerrado: a viagem já saiu',
};

type ReceivedRequestsState =
  | { status: 'loading' }
  | { status: 'loaded'; requests: RideRequestSummary[] }
  | { status: 'failed'; message: string };

/** Andamento da última decisão do motorista ("Aceitar" ou "Recusar"). */
type DecisionState =
  | { status: 'idle' }
  | { status: 'saving'; requestId: string }
  | { status: 'failed'; requestId: string; message: string };

/**
 * "Minhas viagens" (US08): a pessoa que entrou vê aqui os pedidos recebidos nas suas viagens e
 * decide cada um. "Meus pedidos" (passageiro) entra como outra seção desta mesma página.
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
  protected readonly situationLabels = RECEIVED_SITUATION_LABELS;

  private readonly receivedReload = signal<number>(0);

  /** Recarregar descarta a consulta anterior (switchMap). */
  protected readonly received = toSignal(
    toObservable(this.receivedReload).pipe(switchMap(() => this.loadReceived())),
    { initialValue: { status: 'loading' } as ReceivedRequestsState },
  );

  protected readonly receivedRequests = computed<RideRequestSummary[] | null>(() => {
    const state = this.received();
    return state.status === 'loaded' ? state.requests : null;
  });
  /** Falha ao carregar: mensagem com "Tentar novamente" (CA12). */
  protected readonly receivedFailure = computed<string | null>(() => {
    const state = this.received();
    return state.status === 'failed' ? state.message : null;
  });

  protected readonly decision = signal<DecisionState>({ status: 'idle' });

  /** Uma decisão por vez: durante o envio, os botões ficam desabilitados (CA12). */
  protected readonly deciding = computed<boolean>(() => this.decision().status === 'saving');

  onRetryReceived(): void {
    this.receivedReload.update((count) => count + 1);
  }

  onAccept(requestId: string): void {
    this.decide(requestId, (id) => this.rideService.accept(id));
  }

  onDecline(requestId: string): void {
    this.decide(requestId, (id) => this.rideService.decline(id));
  }

  /** Mensagem da última decisão que falhou neste pedido; some ao tentar de novo. */
  protected decisionError(requestId: string): string | null {
    const decision = this.decision();
    return decision.status === 'failed' && decision.requestId === requestId
      ? decision.message
      : null;
  }

  /**
   * Depois da decisão, ou de uma recusa do serviço (lotada, cancelada, já saiu — CA7, CA8), a
   * lista é recarregada para mostrar a situação atual. Falha de conexão mantém a lista como
   * estava e deixa tentar de novo (CA12).
   */
  private decide(requestId: string, save: (id: string) => Observable<RideRequest>): void {
    if (this.deciding()) {
      return;
    }
    this.decision.set({ status: 'saving', requestId });
    save(requestId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.decision.set({ status: 'idle' });
          this.onRetryReceived();
        },
        error: (error: unknown) => {
          if (!isRideServiceError(error)) {
            this.errorHandler.handleError(error);
            this.decision.set({
              status: 'failed',
              requestId,
              message: UNEXPECTED_DECISION_ERROR_MESSAGE,
            });
            return;
          }
          this.decision.set({ status: 'failed', requestId, message: error.message });
          if (error.code !== 'RIDE_FAILED') {
            this.onRetryReceived();
          }
        },
      });
  }

  /**
   * Erro normalizado do `RideService` mostra a própria mensagem (CA12). Defeito interno vai para o
   * `ErrorHandler` e a tela mostra uma mensagem genérica, sem fingir falha de conexão.
   */
  private loadReceived(): Observable<ReceivedRequestsState> {
    return this.rideService.listReceivedRequests().pipe(
      map((requests): ReceivedRequestsState => ({ status: 'loaded', requests })),
      catchError((error: unknown) => {
        if (isRideServiceError(error)) {
          return of<ReceivedRequestsState>({ status: 'failed', message: error.message });
        }
        this.errorHandler.handleError(error);
        return of<ReceivedRequestsState>({
          status: 'failed',
          message: UNEXPECTED_RECEIVED_LOAD_ERROR_MESSAGE,
        });
      }),
      startWith<ReceivedRequestsState>({ status: 'loading' }),
    );
  }
}
