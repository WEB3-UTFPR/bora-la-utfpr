import { Component, inject, signal } from '@angular/core';
import { DatePipe, I18nPluralPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { Tag } from 'primeng/tag';
import { Place, TripDirection, TripSearchResult } from '../../core/trips/trip.model';
import { toLocalDateKey, TripService } from '../../core/trips/trip.service';
import { TripSearchForm } from './trip-search-form/trip-search-form';

@Component({
  selector: 'app-trips-page',
  imports: [DatePipe, I18nPluralPipe, Tag, TripSearchForm],
  templateUrl: './trips-page.html',
})
export class TripsPage {
  private readonly tripService = inject(TripService);

  readonly placeId = signal<string>('');
  readonly direction = signal<TripDirection>('to-campus');
  readonly date = signal<string>(toLocalDateKey(new Date()));

  protected readonly places = toSignal(this.tripService.getPlaces(), {
    initialValue: [] as Place[],
  });
  protected readonly results = signal<TripSearchResult[] | null>(null);

  protected readonly seatsLabel: Record<string, string> = {
    '=1': '1 vaga disponível',
    other: '# vagas disponíveis',
  };

  onSearch(): void {
    this.tripService
      .search({ placeId: this.placeId(), direction: this.direction(), date: this.date() })
      .subscribe((trips) => this.results.set(trips));
  }
}
