import {
  Component,
  computed,
  DestroyRef,
  ErrorHandler,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { DatePipe, I18nPluralPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, map, Observable, of, startWith, switchMap } from 'rxjs';
import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import { PublicTrip, TripServiceError } from '../../../core/trips/trip.model';
import { TripService } from '../../../core/trips/trip.service';
import { TripSearchStore } from '../../../core/trips/trip-search.store';
import { TripRouteMap } from '../trip-route-map/trip-route-map';
import { AuthService } from '../../../core/auth/auth';
import { RideErrorCode, RideServiceError } from '../../../core/rides/ride.model';
import { RideService, TRIP_FULL_MESSAGE } from '../../../core/rides/ride.service';

export const PUBLISHED_MESSAGE = 'Viagem publicada!';

/** Texto da spec da US08 ("Mensagens exibidas"). */
export const RIDE_REQUESTED_MESSAGE = 'Pedido enviado. Acompanhe a resposta em Minhas viagens.';

export const UNEXPECTED_RIDE_REQUEST_ERROR_MESSAGE =
  'Algo deu errado ao solicitar a carona. Toque em "Solicitar carona" de novo.';

const RIDE_ERROR_CODES: readonly RideErrorCode[] = [
  'RIDE_FAILED',
  'TRIP_FULL',
  'TRIP_CANCELLED',
  'TRIP_DEPARTED',
  'ALREADY_REQUESTED',
  'OWN_TRIP',
];

/** Erro normalizado do `RideService`; qualquer outro é defeito interno. */
function isRideServiceError(error: unknown): error is RideServiceError {
  return (
    typeof error === 'object' &&
    error !== null &&
    RIDE_ERROR_CODES.includes((error as { code?: unknown }).code as RideErrorCode) &&
    typeof (error as { message?: unknown }).message === 'string'
  );
}

/** Andamento do pedido de carona feito nesta tela (US08). */
type RideRequestState =
  | { status: 'idle' }
  | { status: 'sending' }
  | { status: 'sent' }
  | { status: 'failed'; message: string };

/** Como o botão "Solicitar carona" aparece; `null` quando não aparece (a viagem é da pessoa). */
interface RequestButton {
  disabled: boolean;
  /** Motivo do botão desligado, mostrado junto dele (CA11, RN03). */
  reason: string | null;
}

type TripDetailState =
  | { status: 'loading' }
  | { status: 'loaded'; trip: PublicTrip }
  | { status: 'unavailable'; error: TripServiceError }
  | { status: 'failed'; error: TripServiceError };

@Component({
  selector: 'app-trip-detail-page',
  imports: [DatePipe, I18nPluralPipe, RouterLink, Button, Message, TripRouteMap],
  templateUrl: './trip-detail-page.html',
})
export class TripDetailPage {
  private readonly tripService = inject(TripService);
  private readonly rideService = inject(RideService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly errorHandler = inject(ErrorHandler);
  private readonly destroyRef = inject(DestroyRef);
  /** Mesmo store da busca: as duas telas, sem relação pai/filho, conversam por ele (ID15). */
  private readonly tripSearchStore = inject(TripSearchStore);

  /**
   * Quem acabou de publicar a viagem (US05) chega com `state.published` na navegação e vê
   * "Viagem publicada!". Quem abre pela busca não vê.
   */
  protected readonly published =
    this.router.currentNavigation()?.extras.state?.['published'] === true;
  protected readonly publishedMessage = PUBLISHED_MESSAGE;

  /** Vem do parâmetro `:tripId` da URL (withComponentInputBinding). */
  readonly tripId = input.required<string>();

  private readonly reload = signal<number>(0);

  /** Trocar de `tripId` ou tentar de novo descarta a consulta anterior (switchMap). */
  protected readonly state = toSignal(
    combineLatest([toObservable(this.tripId), toObservable(this.reload)]).pipe(
      switchMap(([tripId]) => this.loadTrip(tripId)),
    ),
    { initialValue: { status: 'loading' } as TripDetailState },
  );

  protected readonly trip = computed<PublicTrip | null>(() => {
    const state = this.state();
    return state.status === 'loaded' ? state.trip : null;
  });
  /** Viagem inexistente, cancelada, lotada ou que já saiu (CA5). */
  protected readonly unavailable = computed<TripServiceError | null>(() => {
    const state = this.state();
    return state.status === 'unavailable' ? state.error : null;
  });
  /** Falha na consulta: mensagem com "Tentar novamente" (CA7). */
  protected readonly failure = computed<TripServiceError | null>(() => {
    const state = this.state();
    return state.status === 'failed' ? state.error : null;
  });

  /** Pedido feito nesta viagem; abrir outra viagem na mesma tela recomeça do zero. */
  protected readonly rideRequest = linkedSignal<string, RideRequestState>({
    source: this.tripId,
    computation: () => ({ status: 'idle' }),
  });
  protected readonly rideRequestedMessage = RIDE_REQUESTED_MESSAGE;
  /** Mensagem da última tentativa que falhou (CA9, CA12); some ao tentar de novo. */
  protected readonly rideRequestError = computed<string | null>(() => {
    const request = this.rideRequest();
    return request.status === 'failed' ? request.message : null;
  });

  /**
   * "Solicitar carona" (CA11): some na viagem da própria pessoa; desligado, com o motivo, sem vaga
   * ou para conta pendente ou bloqueada (RN03); desligado durante o envio (CA12) e depois do
   * pedido enviado. Visitante vê o botão ligado e é levado à entrada.
   */
  protected readonly requestButton = computed<RequestButton | null>(() => {
    const trip = this.trip();
    if (!trip || trip.isOwnTrip) {
      return null;
    }
    if (trip.availableSeats === 0) {
      return { disabled: true, reason: TRIP_FULL_MESSAGE };
    }
    if (this.authService.isSignedIn()) {
      const permission = this.authService.permissions().requestRide;
      if (!permission.allowed) {
        return { disabled: true, reason: permission.reason };
      }
    }
    const status = this.rideRequest().status;
    return { disabled: status === 'sending' || status === 'sent', reason: null };
  });

  /** "Voltar para a busca em <local>" quando há busca lembrada com o nome do local. */
  protected readonly backLabel = computed<string>(() => {
    const placeName = this.tripSearchStore.lastSearch()?.placeName;
    return placeName ? `Voltar para a busca em ${placeName}` : 'Voltar para a busca';
  });

  protected readonly seatsLabel: Record<string, string> = {
    '=1': '1 vaga disponível',
    other: '# vagas disponíveis',
  };

  onRetry(): void {
    this.reload.update((count) => count + 1);
  }

  /** Visitante vai para a entrada e volta para esta viagem (CA11); quem entrou faz o pedido (CA1). */
  onRequestRide(): void {
    if (this.requestButton()?.disabled !== false) {
      return;
    }
    if (!this.authService.isSignedIn()) {
      void this.router.navigate(['/auth/sign-in'], {
        queryParams: { returnUrl: this.router.url },
      });
      return;
    }
    this.rideRequest.set({ status: 'sending' });
    this.rideService
      .requestRide(this.tripId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.rideRequest.set({ status: 'sent' }),
        error: (error: unknown) =>
          this.rideRequest.set({ status: 'failed', message: this.toRideMessage(error) }),
      });
  }

  /**
   * Erro normalizado do `RideService` mostra a própria mensagem (CA9, CA12). Defeito interno vai
   * para o `ErrorHandler` e a tela mostra uma mensagem genérica, sem fingir falha de conexão.
   */
  private toRideMessage(error: unknown): string {
    if (isRideServiceError(error)) {
      return error.message;
    }
    this.errorHandler.handleError(error);
    return UNEXPECTED_RIDE_REQUEST_ERROR_MESSAGE;
  }

  private loadTrip(tripId: string): Observable<TripDetailState> {
    return this.tripService.getPublicTrip(tripId).pipe(
      map((trip): TripDetailState => ({ status: 'loaded', trip })),
      catchError((error: TripServiceError) =>
        of<TripDetailState>(
          error.code === 'TRIP_UNAVAILABLE'
            ? { status: 'unavailable', error }
            : { status: 'failed', error },
        ),
      ),
      startWith<TripDetailState>({ status: 'loading' }),
    );
  }
}
