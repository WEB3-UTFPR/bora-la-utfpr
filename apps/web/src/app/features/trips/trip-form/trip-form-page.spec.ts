import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TripFormPage } from './trip-form-page';
import { Vehicle } from '../../../core/vehicles/vehicle.model';

const VEHICLES_URL = 'http://localhost:3000/vehicles?userId=user-demo-1';
const NO_VEHICLE_MESSAGE = 'Cadastre um veículo antes de oferecer uma carona.';
const CAMPUS_NAME = 'UTFPR Campus Guarapuava';

const VEHICLES: Vehicle[] = [
  {
    id: 'vehicle-1',
    userId: 'user-demo-1',
    licensePlate: 'ABC1234',
    color: 'Prata',
    passengerCapacity: 4,
  },
  {
    id: 'vehicle-2',
    userId: 'user-demo-1',
    licensePlate: 'UTF2A26',
    color: 'Preto',
    passengerCapacity: 2,
  },
  {
    id: 'vehicle-other',
    userId: 'user-other-2',
    licensePlate: 'ZZZ9999',
    color: 'Vermelho',
    passengerCapacity: 3,
  },
];

describe('TripFormPage', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TripFormPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    vi.unstubAllGlobals();
  });

  async function setup(vehicles: Vehicle[]): Promise<ComponentFixture<TripFormPage>> {
    const fixture = TestBed.createComponent(TripFormPage);
    fixture.detectChanges();
    httpMock.expectOne(VEHICLES_URL).flush(vehicles);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  }

  function endpoint(compiled: HTMLElement, label: 'Origem' | 'Destino'): string | undefined {
    const items = Array.from(compiled.querySelectorAll('.trip-form-endpoint'));
    const item = items.find(
      (element) => element.querySelector('dt')?.textContent?.trim() === label,
    );
    return item?.querySelector('dd')?.textContent?.trim();
  }

  it('should orient to register a vehicle with a link to /vehicles/new and hide the form when the person has none (CA9)', async () => {
    const fixture = await setup([]);
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('h1')?.textContent).toContain('Oferecer carona');
    expect(compiled.textContent).toContain(NO_VEHICLE_MESSAGE);
    const link = compiled.querySelector<HTMLAnchorElement>('a[href="/vehicles/new"]');
    expect(link).toBeTruthy();
    expect(compiled.querySelector('form')).toBeNull();
  });

  it('should not show the no-vehicle orientation while the vehicles are still loading', () => {
    const fixture = TestBed.createComponent(TripFormPage);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).not.toContain(NO_VEHICLE_MESSAGE);
    expect(compiled.querySelector('form')).toBeNull();
    httpMock.expectOne(VEHICLES_URL).flush([]);
  });

  it('should show the form and offer only the vehicles of the person (CA9, ID15)', async () => {
    const fixture = await setup(VEHICLES);
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).not.toContain(NO_VEHICLE_MESSAGE);
    expect(compiled.querySelector('form')).toBeTruthy();

    const select = compiled
      .querySelector<HTMLElement>('#trip-form-vehicle')
      ?.closest<HTMLElement>('p-select');
    expect(select).toBeTruthy();
    // O jsdom não tem matchMedia, que o overlay do PrimeNG consulta ao abrir a lista.
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    select?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const options = Array.from(document.querySelectorAll('[role="option"]')).map((option) =>
      option.textContent?.trim(),
    );
    expect(options).toEqual(['ABC-1234 · Prata', 'UTF2A26 · Preto']);
    // Fecha o overlay enquanto o matchMedia ainda existe (o afterEach o remove).
    fixture.destroy();
  });

  it('should fix the campus as destination going to UTFPR and as origin coming back, without an editable field (CA2)', async () => {
    const fixture = await setup(VEHICLES);
    const compiled = fixture.nativeElement as HTMLElement;
    const page = fixture.componentInstance;

    expect(page.tripForm.controls.direction.value).toBe('to-campus');
    expect(endpoint(compiled, 'Destino')).toBe(CAMPUS_NAME);
    expect(endpoint(compiled, 'Origem')).not.toBe(CAMPUS_NAME);

    page.tripForm.controls.direction.setValue('from-campus');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(endpoint(compiled, 'Origem')).toBe(CAMPUS_NAME);
    expect(endpoint(compiled, 'Destino')).not.toBe(CAMPUS_NAME);

    const form = compiled.querySelector('form') as HTMLFormElement;
    const fields = Array.from(form.querySelectorAll<HTMLInputElement>('input, textarea'));
    expect(fields.some((field) => field.value === CAMPUS_NAME)).toBe(false);
    expect(Object.keys(page.tripForm.controls)).not.toContain('origin');
    expect(Object.keys(page.tripForm.controls)).not.toContain('destination');
  });

  it('should offer the two directions with Portuguese labels', async () => {
    const fixture = await setup(VEHICLES);
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).toContain('Indo para a UTFPR');
    expect(compiled.textContent).toContain('Voltando da UTFPR');
  });
});
