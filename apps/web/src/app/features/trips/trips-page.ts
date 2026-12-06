import { Component, computed, DestroyRef, ErrorHandler, inject, signal } from '@angular/core';
import { DatePipe, I18nPluralPipe } from '@angular/common';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, of, Subscription, switchMap, tap } from 'rxjs';
import { Router, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import { Tag } from 'primeng/tag';
import {
  Place,
  TripDirection,
  TripSearchResult,
  TripServiceError,
} from '../../core/trips/trip.model';
import { toLocalDateKey, TripService } from '../../core/trips/trip.service';
import { RememberedTripSearch, TripSearchStore } from '../../core/trips/trip-search.store';
import { TripSearchForm } from './trip-search-form/trip-search-form';
import { AuthService } from '../../core/auth/auth';
import { AuthError } from '../../core/auth/auth.model';

export const EMPTY_SEARCH_MESSAGE =
  'Nenhuma carona encontrada para esse local, sentido e data. Tente outra data ou outro local.';

export const UNEXPECTED_SEARCH_ERROR_MESSAGE =
  'Algo deu errado ao buscar as caronas. Tente novamente.';

export const SIGNED_OUT_MESSAGE = 'Você saiu da sua conta.';

/** Mesmas mensagens do reenvio da US01 (confirmação e caixa de demonstração). */
export const RESEND_SENT_MESSAGE = 'Novo link de confirmação enviado.';
export const RESEND_NOT_FOUND_MESSAGE =
  'Não foi possível identificar uma conta pendente para reenviar.';
export const RESEND_FAILED_MESSAGE =
  'Não foi possível reenviar o link de confirmação. Tente novamente.';

export const UNEXPECTED_PLACES_ERROR_MESSAGE =
  'Algo deu errado ao carregar os locais. Tente novamente.';

/**
 * Resumo que a tela da programação (US06) passa à busca no `state` da navegação, para a mensagem
 * "Programação publicada: <N> viagens até <DD/MM/AAAA>." (CA4).
 */
export interface ScheduleSummary {
  /** Quantas viagens a programação tem. */
  count: number;
  /** Data (YYYY-MM-DD) da última ocorrência. */
  until: string;
}

/** Resumo deixado pela publicação da programação; sem ele (ou fora do formato), nada aparece. */
function readScheduleSummary(router: Router): ScheduleSummary | null {
  const summary: unknown = router.currentNavigation()?.extras.state?.['scheduleSummary'];
  if (typeof summary !== 'object' || summary === null) {
    return null;
  }
  const { count, until } = summary as Record<string, unknown>;
  return typeof count === 'number' && typeof until === 'string' ? { count, until } : null;
}

/** O que a tela mostra no alerta; "Tentar novamente" só quando repetir pode resolver. */
interface PageAlert {
  message: string;
  canRetry: boolean;
}

function isTripServiceError(error: unknown): error is TripServiceError {
  return typeof error === 'object' && error !== null && 'code' in error && 'message' in error;
}

@Component({
  selector: 'app-trips-page',
  imports: [DatePipe, I18nPluralPipe, RouterLink, Button, Message, Tag, TripSearchForm],
  templateUrl: './trips-page.html',
})
export class TripsPage {
  private readonly tripService = inject(TripService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly tripSearchStore = inject(TripSearchStore);
  private readonly errorHandler = inject(ErrorHandler);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);

  /**
   * Quem acabou de publicar uma programação (US06) chega com `state.scheduleSummary` e vê
   * "Programação publicada: ..."; quem abre a busca de outro jeito não vê nada.
   */
  protected readonly scheduleSummary = readScheduleSummary(this.router);

  /**
   * Quem acabou de escolher "Sair" no menu chega com `state.signedOut` e vê
   * "Você saiu da sua conta." (US02 CA4). Lido da última navegação concluída, para
   * aparecer também quando a pessoa já estava na busca e a tela é reaproveitada.
   */
  protected readonly signedOut = computed(
    () => this.router.lastSuccessfulNavigation()?.extras.state?.['signedOut'] === true,
  );
  protected readonly signedOutMessage = SIGNED_OUT_MESSAGE;

  /** Aviso de conta bloqueada ou de e-mail pendente, montado pelo `AuthService` (US02 CA6). */
  protected readonly accountNotice = this.authService.accountNotice;
  protected readonly resendSentMessage = RESEND_SENT_MESSAGE;

  protected readonly isResending = signal(false);
  protected readonly resendSent = signal(false);
  protected readonly resendError = signal<string | null>(null);

  /** A tela abre preenchida com a última busca realizada, quando houver (CA9). */
  private readonly rememberedSearch = this.tripSearchStore.lastSearch();
  readonly placeId = signal<string>(this.rememberedSearch?.placeId ?? '');
  readonly direction = signal<TripDirection>(this.rememberedSearch?.direction ?? 'to-campus');
  readonly date = signal<string>(this.rememberedSearch?.date ?? toLocalDateKey(new Date()));

  private readonly placesReload = signal<number>(0);
  private readonly placesError = signal<PageAlert | null>(null);
  protected readonly places = toSignal(
    toObservable(this.placesReload).pipe(
      switchMap(() =>
        this.tripService.getPlaces().pipe(
          tap(() => this.placesError.set(null)),
          catchError((error: unknown) => {
            this.placesError.set(this.toAlert(error, UNEXPECTED_PLACES_ERROR_MESSAGE));
            return of([] as Place[]);
          }),
        ),
      ),
    ),
    { initialValue: [] as Place[] },
  );

  protected readonly results = signal<TripSearchResult[] | null>(null);
  private readonly searchError = signal<PageAlert | null>(null);
  /** Falha da busca ou da lista de locais (CA7). */
  protected readonly error = computed<PageAlert | null>(
    () => this.searchError() ?? this.placesError(),
  );

  /** A última busca enviada, para "Tentar novamente" refazer exatamente a mesma. */
  private submittedSearch: RememberedTripSearch | null = null;
  private searchSubscription: Subscription | null = null;

  protected readonly emptySearchMessage = EMPTY_SEARCH_MESSAGE;
  protected readonly seatsLabel: Record<string, string> = {
    '=1': '1 vaga disponível',
    other: '# vagas disponíveis',
  };

  /** "1 viagem" no singular, "N viagens" no plural (US06, quinto ajuste da spec). */
  protected readonly scheduleTripsLabel: Record<string, string> = {
    '=1': '1 viagem',
    other: '# viagens',
  };

  constructor() {
    // Voltar à busca (do detalhe ou ao reabrir o app) mostra de novo os resultados (CA9).
    if (this.rememberedSearch) {
      this.runSearch(this.rememberedSearch);
    }
  }

  onSearch(): void {
    const placeId = this.placeId();
    // O nome vai junto para o detalhe dizer para qual busca o link volta (ID15).
    const placeName = this.places().find((place) => place.id === placeId)?.name;
    this.runSearch({
      placeId,
      direction: this.direction(),
      date: this.date(),
      ...(placeName ? { placeName } : {}),
    });
  }

  /** "Reenviar link de confirmação": o mesmo reenvio da US01, para a conta conectada. */
  onResendConfirmation(): void {
    if (this.isResending()) {
      return;
    }

    this.isResending.set(true);
    this.resendSent.set(false);
    this.resendError.set(null);

    this.authService
      .resendConfirmation()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.isResending.set(false);
          if (result.status === 'sent') {
            this.resendSent.set(true);
          } else if (result.status === 'not-found') {
            this.resendError.set(RESEND_NOT_FOUND_MESSAGE);
          }
        },
        error: (error: AuthError) => {
          this.isResending.set(false);
          this.resendError.set(error?.message || RESEND_FAILED_MESSAGE);
        },
      });
  }

  onRetry(): void {
    if (this.placesError()) {
      this.placesReload.update((count) => count + 1);
    }
    if (this.searchError() && this.submittedSearch) {
      this.runSearch(this.submittedSearch);
    }
  }

  private runSearch(search: RememberedTripSearch): void {
    this.submittedSearch = search;
    // Só a busca realizada vira filtro lembrado; o que foi só preenchido não é salvo (CA9).
    this.tripSearchStore.lastSearch.set(search);
    this.searchError.set(null);
    this.results.set(null);
    // Só a resposta da busca mais recente conta; ao sair da tela, a que chegar depois é descartada.
    this.searchSubscription?.unsubscribe();
    this.searchSubscription = this.tripService
      .search(search)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (trips) => this.results.set(trips),
        error: (error: unknown) =>
          this.searchError.set(this.toAlert(error, UNEXPECTED_SEARCH_ERROR_MESSAGE)),
      });
  }

  /**
   * Erro normalizado do service mostra a própria mensagem. Qualquer outro é defeito interno:
   * vai para o `ErrorHandler` (não some) e a tela mostra uma mensagem genérica sem quebrar.
   */
  private toAlert(error: unknown, unexpectedMessage: string): PageAlert {
    if (isTripServiceError(error)) {
      // Local removido: repetir a mesma busca não resolve, a pessoa precisa escolher outro.
      return { message: error.message, canRetry: error.code !== 'PLACE_UNAVAILABLE' };
    }
    this.errorHandler.handleError(error);
    return { message: unexpectedMessage, canRetry: true };
  }
}
