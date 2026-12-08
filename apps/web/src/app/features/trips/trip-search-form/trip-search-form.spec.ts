import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TripSearchForm } from './trip-search-form';
import { Place, TripDirection } from '../../../core/trips/trip.model';

const PLACES: Place[] = [
  { id: 'place-centro', name: 'Centro', lat: -25.3935, lng: -51.4562 },
  { id: 'place-trianon', name: 'Trianon', lat: -25.37, lng: -51.464 },
];

@Component({
  imports: [TripSearchForm],
  template: `
    <app-trip-search-form
      [places]="places"
      [(placeId)]="placeId"
      [(direction)]="direction"
      [(date)]="date"
      (submitSearch)="searchCount.set(searchCount() + 1)"
    />
  `,
})
class HostComponent {
  readonly places = PLACES;
  readonly placeId = signal<string>('place-centro');
  readonly direction = signal<TripDirection>('to-campus');
  readonly date = signal<string>('2099-01-15');
  readonly searchCount = signal<number>(0);
}

describe('TripSearchForm', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
    }).compileComponents();
  });

  function setup() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const form = fixture.debugElement.children[0].componentInstance as TripSearchForm;
    return { fixture, host: fixture.componentInstance, form };
  }

  it('should receive placeId, direction and date from the parent through model() (ID12)', async () => {
    const { fixture, host, form } = setup();
    await fixture.whenStable();

    expect(form.searchForm.getRawValue()).toEqual({
      placeId: 'place-centro',
      direction: 'to-campus',
      date: '2099-01-15',
    });

    host.placeId.set('place-trianon');
    host.direction.set('from-campus');
    host.date.set('2099-02-01');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(form.searchForm.getRawValue()).toEqual({
      placeId: 'place-trianon',
      direction: 'from-campus',
      date: '2099-02-01',
    });
  });

  it('should send changes made in the form back to the parent through model() (ID12)', async () => {
    const { fixture, host, form } = setup();

    form.searchForm.controls.placeId.setValue('place-trianon');
    form.searchForm.controls.direction.setValue('from-campus');
    form.searchForm.controls.date.setValue('2099-03-10');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(host.placeId()).toBe('place-trianon');
    expect(host.direction()).toBe('from-campus');
    expect(host.date()).toBe('2099-03-10');
  });

  it('should emit submitSearch when the form is submitted', async () => {
    const { fixture, host } = setup();
    await fixture.whenStable();

    const submit = (fixture.nativeElement as HTMLElement).querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(submit.disabled).toBe(false);
    submit.click();
    fixture.detectChanges();

    expect(host.searchCount()).toBe(1);
  });

  it('should keep search disabled and not emit while no place is chosen', async () => {
    const { fixture, host, form } = setup();
    host.placeId.set('');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const submit = (fixture.nativeElement as HTMLElement).querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    form.onSubmit();
    expect(host.searchCount()).toBe(0);
  });

  it('should label the place as "Onde você embarca" on the way to campus and "Onde você desce" on the way back (CA2)', async () => {
    const { fixture, host } = setup();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const placeLabel = () =>
      compiled.querySelector('label[for="trip-search-place"]')?.textContent?.trim();

    expect(placeLabel()).toBe('Onde você embarca');

    host.direction.set('from-campus');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(placeLabel()).toBe('Onde você desce');
  });

  it('should update the place label when the direction is changed in the form (CA2)', async () => {
    const { fixture, form } = setup();
    await fixture.whenStable();

    form.searchForm.controls.direction.setValue('from-campus');
    fixture.detectChanges();
    await fixture.whenStable();

    const label = (fixture.nativeElement as HTMLElement).querySelector(
      'label[for="trip-search-place"]',
    );
    expect(label?.textContent?.trim()).toBe('Onde você desce');
  });
});
