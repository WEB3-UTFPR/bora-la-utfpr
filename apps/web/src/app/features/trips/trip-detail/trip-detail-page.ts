import { Component, computed, inject, input, signal } from '@angular/core';
import { DatePipe, I18nPluralPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, map, Observable, of, startWith, switchMap } from 'rxjs';
import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import { PublicTrip, TripServiceError } from '../../../core/trips/trip.model';
import { TripService } from '../../../core/trips/trip.service';
import { TripSearchStore } from '../../../core/trips/trip-search.store';
import { TripRouteMap } from '../trip-route-map/trip-route-map';

export const PUBLISHED_MESSAGE = 'Viagem publicada!';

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
  /** Mesmo store da busca: as duas telas, sem relação pai/filho, conversam por ele (ID15). */
  private readonly tripSearchStore = inject(TripSearchStore);

  /**
   * Quem acabou de publicar a viagem (US05) chega com `state.published` na navegação e vê
   * "Viagem publicada!". Quem abre pela busca não vê.
   */
  protected readonly published =
    inject(Router).currentNavigation()?.extras.state?.['published'] === true;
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
