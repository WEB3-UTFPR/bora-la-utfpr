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
import {
  catchError,
  combineLatest,
  map,
  Observable,
  of,
  startWith,
  Subject,
  switchMap,
} from 'rxjs';
import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import { PublicTrip, TripServiceError } from '../../../core/trips/trip.model';
import { TripService } from '../../../core/trips/trip.service';
import { TripSearchStore } from '../../../core/trips/trip-search.store';
import { TripRouteMap } from '../trip-route-map/trip-route-map';
import { AuthService } from '../../../core/auth/auth';
import {
  ConfirmedVehicle,
  isRideServiceError,
  RIDE_FAILED_MESSAGE,
  RideService,
  TRIP_FULL_MESSAGE,
} from '../../../core/rides/ride.service';
import { LicensePlatePipe } from '../../../shared/pipes/license-plate.pipe';
import { CancellationResult } from '../../../core/rides/cancellation.model';
import {
  CancellationService,
  isCancellationServiceError,
} from '../../../core/rides/cancellation.service';
import {
  CancelReasonDialog,
  CancelReasonDialogResult,
} from '../../../shared/components/cancel-reason-dialog/cancel-reason-dialog';

export const PUBLISHED_MESSAGE = 'Viagem publicada!';

/** Texto da spec da US08 ("Mensagens exibidas"). */
export const RIDE_REQUESTED_MESSAGE = 'Pedido enviado. Acompanhe a resposta em Minhas viagens.';

export const UNEXPECTED_RIDE_REQUEST_ERROR_MESSAGE =
  'Algo deu errado ao solicitar a carona. Toque em "Solicitar carona" de novo.';

/** Textos da spec da US11 ("Mensagens exibidas"). */
export const TRIP_CANCELLED_MESSAGE = 'Viagem cancelada. Os passageiros foram avisados.';
export const INFRACTION_RECORDED_MESSAGE =
  'Como faltavam menos de 15 minutos para a saída, foi registrada uma infração.';

export const UNEXPECTED_TRIP_CANCEL_ERROR_MESSAGE =
  'Algo deu errado ao cancelar a viagem. Toque em "Cancelar viagem" de novo.';

/** Andamento do pedido de carona feito nesta tela (US08). */
type RideRequestState =
  | { status: 'idle' }
  | { status: 'sending' }
  | { status: 'sent' }
  | { status: 'failed'; message: string };

/** Andamento do cancelamento da viagem feito nesta tela pelo motorista (US11). */
type TripCancelState =
  | { status: 'idle' }
  | { status: 'sending' }
  | { status: 'cancelled'; message: string }
  | { status: 'failed'; message: string };

/** Mensagem do cancelamento concluído, com o aviso da infração quando houver (CA7). */
function tripCancelledMessage(result: CancellationResult): string {
  return result.infractionRecorded
    ? `${TRIP_CANCELLED_MESSAGE} ${INFRACTION_RECORDED_MESSAGE}`
    : TRIP_CANCELLED_MESSAGE;
}

/** Como o botão "Solicitar carona" aparece; `null` quando não aparece (a viagem é da pessoa). */
interface RequestButton {
  disabled: boolean;
  /** Motivo do botão desligado, mostrado junto dele (CA11, RN03). */
  reason: string | null;
}

/** Consulta de placa e cor (CA10): `failed` só quando a fonte de dados falhou (`RIDE_FAILED`). */
type VehicleState =
  | { status: 'none' }
  | { status: 'loaded'; vehicle: ConfirmedVehicle }
  | { status: 'failed' };

type TripDetailState =
  | { status: 'loading' }
  | { status: 'loaded'; trip: PublicTrip }
  | { status: 'unavailable'; error: TripServiceError }
  | { status: 'failed'; error: TripServiceError };

@Component({
  selector: 'app-trip-detail-page',
  imports: [
    DatePipe,
    I18nPluralPipe,
    LicensePlatePipe,
    RouterLink,
    Button,
    Message,
    TripRouteMap,
    CancelReasonDialog,
  ],
  templateUrl: './trip-detail-page.html',
})
export class TripDetailPage {
  private readonly tripService = inject(TripService);
  private readonly rideService = inject(RideService);
  private readonly cancellationService = inject(CancellationService);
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

  /**
   * Viagem buscada pelo `tripResolver` antes de a tela aparecer (#36 CA6). `null` quando a busca
   * falhou ou a viagem está indisponível: a tela consulta de novo e mostra o aviso de hoje.
   */
  readonly resolvedTrip = input<PublicTrip | null>(null);

  private readonly retry = new Subject<void>();

  /**
   * A primeira carga usa a viagem resolvida, sem buscar de novo; "Tentar novamente" sempre busca.
   * Trocar de viagem ou tentar de novo descarta a consulta anterior (switchMap).
   */
  protected readonly state = toSignal(
    toObservable(computed(() => ({ tripId: this.tripId(), resolved: this.resolvedTrip() }))).pipe(
      switchMap(({ tripId, resolved }) =>
        this.retry.pipe(
          startWith(undefined),
          switchMap((_, attempt) =>
            attempt === 0 && resolved
              ? of<TripDetailState>({ status: 'loaded', trip: resolved })
              : this.loadTrip(tripId),
          ),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as TripDetailState },
  );

  protected readonly trip = computed<PublicTrip | null>(() => {
    const state = this.state();
    return state.status === 'loaded' ? state.trip : null;
  });
  /** Viagem inexistente (sumiu depois de aberta), cancelada, lotada ou que já saiu (CA5). */
  protected readonly unavailable = computed<TripServiceError | null>(() => {
    const state = this.state();
    return state.status === 'unavailable' ? state.error : null;
  });
  /** Falha na consulta: mensagem com "Tentar novamente" (CA7). */
  protected readonly failure = computed<TripServiceError | null>(() => {
    const state = this.state();
    return state.status === 'failed' ? state.error : null;
  });

  private readonly vehicleReload = signal<number>(0);

  /**
   * Placa e cor do veículo, só para o passageiro com reserva confirmada antes da saída (CA10). O
   * visitante e o motorista da viagem não consultam. Sem reserva confirmada, nada aparece. Falha
   * da fonte de dados mostra a mensagem com "Tentar novamente", que refaz só esta consulta;
   * defeito interno vai para o `ErrorHandler` e nada aparece.
   */
  private readonly vehicleState = toSignal(
    combineLatest([toObservable(this.trip), toObservable(this.vehicleReload)]).pipe(
      switchMap(([trip]) =>
        trip && !trip.isOwnTrip && this.authService.isSignedIn()
          ? this.rideService.confirmedVehicle(trip.id).pipe(
              map(
                (vehicle): VehicleState =>
                  vehicle ? { status: 'loaded', vehicle } : { status: 'none' },
              ),
              catchError((error: unknown) => {
                if (isRideServiceError(error)) {
                  return of<VehicleState>({ status: 'failed' });
                }
                this.errorHandler.handleError(error);
                return of<VehicleState>({ status: 'none' });
              }),
            )
          : of<VehicleState>({ status: 'none' }),
      ),
    ),
    { initialValue: { status: 'none' } as VehicleState },
  );

  protected readonly vehicle = computed<ConfirmedVehicle | null>(() => {
    const state = this.vehicleState();
    return state.status === 'loaded' ? state.vehicle : null;
  });
  protected readonly vehicleFailed = computed<boolean>(
    () => this.vehicleState().status === 'failed',
  );
  protected readonly vehicleFailedMessage = RIDE_FAILED_MESSAGE;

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

  /** Cancelamento feito nesta viagem; abrir outra viagem na mesma tela recomeça do zero. */
  protected readonly tripCancel = linkedSignal<string, TripCancelState>({
    source: this.tripId,
    computation: () => ({ status: 'idle' }),
  });
  protected readonly cancelDialogVisible = signal<boolean>(false);
  protected readonly tripCancelledMessage = computed<string | null>(() => {
    const cancel = this.tripCancel();
    return cancel.status === 'cancelled' ? cancel.message : null;
  });
  /** Mensagem da última tentativa que falhou (CA10, CA11); some ao tentar de novo. */
  protected readonly tripCancelError = computed<string | null>(() => {
    const cancel = this.tripCancel();
    return cancel.status === 'failed' ? cancel.message : null;
  });

  /**
   * "Cancelar viagem" (US11): só para o motorista da viagem; desligado durante o envio (CA10).
   * Depois do cancelamento a viagem é recarregada e, cancelada, deixa de aparecer com o botão.
   */
  protected readonly cancelButton = computed<{ disabled: boolean } | null>(() => {
    const trip = this.trip();
    if (!trip?.isOwnTrip) {
      return null;
    }
    return { disabled: this.tripCancel().status === 'sending' };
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
    this.retry.next();
  }

  /** Refaz só a consulta de placa e cor; a viagem continua na tela. */
  onRetryVehicle(): void {
    this.vehicleReload.update((count) => count + 1);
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

  /** Abre a caixa do motivo; nada é gravado até o motorista confirmar (US11). */
  onCancelTrip(): void {
    if (this.cancelButton()?.disabled !== false) {
      return;
    }
    this.cancelDialogVisible.set(true);
  }

  /**
   * Cancela a viagem com o motivo da caixa e, na programação, a escolha de "Apenas hoje" (CA3 a
   * CA5). Concluído, ou barrado porque a viagem já saiu ou já foi cancelada (CA11), a viagem é
   * recarregada para mostrar a situação atual. Falha de conexão mantém a tela como estava e deixa
   * tentar de novo (CA10). Defeito interno vai para o `ErrorHandler` com uma mensagem genérica.
   */
  onConfirmCancelTrip({ reason, onlyToday }: CancelReasonDialogResult): void {
    if (this.tripCancel().status === 'sending') {
      return;
    }
    this.tripCancel.set({ status: 'sending' });
    this.cancellationService
      .cancelTrip(this.tripId(), reason, onlyToday)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.tripCancel.set({ status: 'cancelled', message: tripCancelledMessage(result) });
          this.onRetry();
        },
        error: (error: unknown) => {
          if (!isCancellationServiceError(error)) {
            this.errorHandler.handleError(error);
            this.tripCancel.set({
              status: 'failed',
              message: UNEXPECTED_TRIP_CANCEL_ERROR_MESSAGE,
            });
            return;
          }
          this.tripCancel.set({ status: 'failed', message: error.message });
          if (error.code !== 'RIDE_FAILED') {
            this.onRetry();
          }
        },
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
          error.code === 'TRIP_UNAVAILABLE' || error.code === 'TRIP_NOT_FOUND'
            ? { status: 'unavailable', error }
            : { status: 'failed', error },
        ),
      ),
      startWith<TripDetailState>({ status: 'loading' }),
    );
  }
}
