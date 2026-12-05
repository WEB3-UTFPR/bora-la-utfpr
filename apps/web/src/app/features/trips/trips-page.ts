import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe, I18nPluralPipe } from '@angular/common';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, of, Subscription, switchMap, tap } from 'rxjs';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import { Tag } from 'primeng/tag';
import {
  Place,
  TripDirection,
  TripSearch,
  TripSearchResult,
  TripServiceError,
} from '../../core/trips/trip.model';
import { toLocalDateKey, TripService } from '../../core/trips/trip.service';
import { TripSearchForm } from './trip-search-form/trip-search-form';

export const EMPTY_SEARCH_MESSAGE =
  'Nenhuma carona encontrada para esse local, sentido e data. Tente outra data ou outro local.';

@Component({
  selector: 'app-trips-page',
  imports: [DatePipe, I18nPluralPipe, RouterLink, Button, Message, Tag, TripSearchForm],
  templateUrl: './trips-page.html',
})
export class TripsPage {
  private readonly tripService = inject(TripService);
  private readonly destroyRef = inject(DestroyRef);

  readonly placeId = signal<string>('');
  readonly direction = signal<TripDirection>('to-campus');
  readonly date = signal<string>(toLocalDateKey(new Date()));

  private readonly placesReload = signal<number>(0);
  private readonly placesError = signal<TripServiceError | null>(null);
  protected readonly places = toSignal(
    toObservable(this.placesReload).pipe(
      switchMap(() =>
        this.tripService.getPlaces().pipe(
          tap(() => this.placesError.set(null)),
          catchError((error: TripServiceError) => {
            this.placesError.set(error);
            return of([] as Place[]);
          }),
        ),
      ),
    ),
    { initialValue: [] as Place[] },
  );

  protected readonly results = signal<TripSearchResult[] | null>(null);
  private readonly searchError = signal<TripServiceError | null>(null);
  /** Falha da busca ou da lista de locais: os dois oferecem "Tentar novamente" (CA7). */
  protected readonly error = computed<TripServiceError | null>(
    () => this.searchError() ?? this.placesError(),
  );

  /** A última busca enviada, para "Tentar novamente" refazer exatamente a mesma. */
  private submittedSearch: TripSearch | null = null;
  private searchSubscription: Subscription | null = null;

  protected readonly emptySearchMessage = EMPTY_SEARCH_MESSAGE;
  protected readonly seatsLabel: Record<string, string> = {
    '=1': '1 vaga disponível',
    other: '# vagas disponíveis',
  };

  onSearch(): void {
    this.runSearch({ placeId: this.placeId(), direction: this.direction(), date: this.date() });
  }

  onRetry(): void {
    if (this.placesError()) {
      this.placesReload.update((count) => count + 1);
    }
    if (this.searchError() && this.submittedSearch) {
      this.runSearch(this.submittedSearch);
    }
  }

  private runSearch(search: TripSearch): void {
    this.submittedSearch = search;
    this.searchError.set(null);
    this.results.set(null);
    // Só a resposta da busca mais recente conta; ao sair da tela, a que chegar depois é descartada.
    this.searchSubscription?.unsubscribe();
    this.searchSubscription = this.tripService
      .search(search)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (trips) => this.results.set(trips),
        error: (error: TripServiceError) => this.searchError.set(error),
      });
  }
}
