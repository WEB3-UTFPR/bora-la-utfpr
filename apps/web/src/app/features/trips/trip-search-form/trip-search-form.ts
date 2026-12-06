import { computed, Component, effect, input, model, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { Place, TripDirection } from '../../../core/trips/trip.model';

export interface TripSearchFormGroup {
  placeId: FormControl<string>;
  direction: FormControl<TripDirection>;
  date: FormControl<string>;
}

export const DIRECTION_OPTIONS: { label: string; value: TripDirection }[] = [
  { label: 'Indo para a UTFPR', value: 'to-campus' },
  { label: 'Voltando da UTFPR', value: 'from-campus' },
];

@Component({
  selector: 'app-trip-search-form',
  imports: [ReactiveFormsModule, Button, InputText, Select, SelectButton],
  templateUrl: './trip-search-form.html',
})
export class TripSearchForm {
  readonly placeId = model<string>('');
  readonly direction = model<TripDirection>('to-campus');
  readonly date = model<string>('');
  readonly places = input<Place[]>([]);

  readonly submitSearch = output<void>();

  protected readonly directionOptions = DIRECTION_OPTIONS;

  readonly searchForm = new FormGroup<TripSearchFormGroup>({
    placeId: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] }),
    direction: new FormControl<TripDirection>('to-campus', { nonNullable: true }),
    date: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] }),
  });

  /** Na ida o local é o embarque; na volta, o desembarque (CA2). */
  protected readonly placeLabel = computed<string>(() =>
    this.direction() === 'to-campus' ? 'Onde você embarca' : 'Onde você desce',
  );

  readonly isSearchDisabled = computed<boolean>(() => !this.placeId() || !this.date());

  constructor() {
    // Pai -> formulário: o model() é a fonte; o controle só espelha o valor.
    effect(() => {
      this.searchForm.setValue(
        { placeId: this.placeId(), direction: this.direction(), date: this.date() },
        { emitEvent: false },
      );
    });

    // Formulário -> pai: cada alteração do usuário atualiza o model().
    const { placeId, direction, date } = this.searchForm.controls;
    placeId.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => this.placeId.set(value));
    direction.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((value) => this.direction.set(value));
    date.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => this.date.set(value));
  }

  onSubmit(): void {
    if (this.searchForm.invalid) {
      this.searchForm.markAllAsTouched();
      return;
    }
    this.submitSearch.emit();
  }
}
