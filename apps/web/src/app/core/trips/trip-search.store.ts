import { effect, Injectable, signal } from '@angular/core';
import { TripDirection, TripSearch } from './trip.model';
import { toLocalDateKey } from './trip.service';

export const LAST_TRIP_SEARCH_KEY = 'bora-la:last-trip-search';

/** Busca lembrada: os filtros e, quando conhecido, o nome do local escolhido (mostrado no detalhe). */
export interface RememberedTripSearch extends TripSearch {
  placeName?: string;
}

const DIRECTIONS: readonly TripDirection[] = ['to-campus', 'from-campus'];
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isTripSearch(value: unknown): value is TripSearch {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate['placeId'] === 'string' &&
    candidate['placeId'] !== '' &&
    DIRECTIONS.includes(candidate['direction'] as TripDirection) &&
    typeof candidate['date'] === 'string' &&
    DATE_KEY_PATTERN.test(candidate['date'])
  );
}

/** Lê a busca salva; valor ausente ou corrompido é ignorado. Data passada volta como hoje (CA9). */
function readSavedSearch(): RememberedTripSearch | null {
  let saved: unknown;
  try {
    saved = JSON.parse(localStorage.getItem(LAST_TRIP_SEARCH_KEY) ?? 'null');
  } catch {
    return null;
  }
  if (!isTripSearch(saved)) {
    return null;
  }
  const today = toLocalDateKey(new Date());
  const search: RememberedTripSearch = {
    placeId: saved.placeId,
    direction: saved.direction,
    date: saved.date < today ? today : saved.date,
  };
  // Valor salvo antes de existir o nome (ou com nome inválido) continua valendo, só sem o nome.
  const placeName = (saved as { placeName?: unknown }).placeName;
  if (typeof placeName === 'string' && placeName !== '') {
    search.placeName = placeName;
  }
  return search;
}

/**
 * Última busca realizada, compartilhada entre a busca e o detalhe (ID15) e lembrada
 * no navegador ao reabrir o app (CA9).
 */
@Injectable({
  providedIn: 'root',
})
export class TripSearchStore {
  readonly lastSearch = signal<RememberedTripSearch | null>(readSavedSearch());

  constructor() {
    // Efeito colateral (ID13): toda busca lembrada é gravada no localStorage.
    effect(() => {
      const search = this.lastSearch();
      if (search) {
        localStorage.setItem(LAST_TRIP_SEARCH_KEY, JSON.stringify(search));
      }
    });
  }
}
