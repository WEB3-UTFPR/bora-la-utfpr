import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TripsPage } from './trips-page';
import { Place } from '../../core/trips/trip.model';

const PLACES: Place[] = [
  { id: 'place-centro', name: 'Centro', lat: -25.3935, lng: -51.4562 },
  { id: 'place-utfpr', name: 'UTFPR Campus Guarapuava', lat: -25.3874, lng: -51.4932 },
];

function localIso(year: number, monthIndex: number, day: number, hour: number, minute = 0): string {
  return new Date(year, monthIndex, day, hour, minute).toISOString();
}

describe('TripsPage', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2099, 0, 15, 6, 0));

    await TestBed.configureTestingModule({
      imports: [TripsPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
  });

  it('should offer the reference places and default the date to today', async () => {
    const fixture = TestBed.createComponent(TripsPage);
    fixture.detectChanges();
    httpMock.expectOne('http://localhost:3000/places').flush(PLACES);
    fixture.detectChanges();
    await fixture.whenStable();

    const page = fixture.componentInstance;
    expect(page.date()).toBe('2099-01-15');
    expect(page.direction()).toBe('to-campus');
    expect((fixture.nativeElement as HTMLElement).querySelector('form')).toBeTruthy();
  });

  it('should search and list origin, destination, departure time and available seats of each result (CA1)', async () => {
    const fixture = TestBed.createComponent(TripsPage);
    fixture.detectChanges();
    httpMock.expectOne('http://localhost:3000/places').flush(PLACES);
    fixture.detectChanges();
    await fixture.whenStable();

    const page = fixture.componentInstance;
    page.placeId.set('place-centro');
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    (compiled.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    httpMock.expectOne('http://localhost:3000/places/place-centro').flush(PLACES[0]);
    httpMock.expectOne('http://localhost:3000/trips?direction=to-campus').flush([
      {
        id: 'trip-1',
        driverId: 'user-demo-1',
        vehicleId: 'vehicle-1',
        direction: 'to-campus',
        origin: 'Centro, Guarapuava',
        destination: 'UTFPR Campus Guarapuava',
        route: [[-25.3935, -51.4562]],
        departureAt: localIso(2099, 0, 15, 7, 30),
        offeredSeats: 3,
        status: 'scheduled',
      },
      {
        id: 'trip-2',
        driverId: 'user-demo-2',
        vehicleId: 'vehicle-other-user',
        direction: 'to-campus',
        origin: 'Trianon, Guarapuava',
        destination: 'UTFPR Campus Guarapuava',
        route: [[-25.37, -51.464]],
        departureAt: localIso(2099, 0, 15, 13, 5),
        offeredSeats: 1,
        status: 'scheduled',
      },
      {
        id: 'trip-full',
        driverId: 'user-demo-2',
        vehicleId: 'vehicle-other-user',
        direction: 'to-campus',
        origin: 'Lotada, Guarapuava',
        destination: 'UTFPR Campus Guarapuava',
        route: [[-25.37, -51.464]],
        departureAt: localIso(2099, 0, 15, 9, 0),
        offeredSeats: 0,
        status: 'scheduled',
      },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();

    const items = Array.from(compiled.querySelectorAll('.trip-result'));
    expect(items.length).toBe(2);

    expect(items[0].textContent).toContain('Centro, Guarapuava');
    expect(items[0].textContent).toContain('UTFPR Campus Guarapuava');
    expect(items[0].textContent).toContain('07:30');
    expect(items[0].textContent).toContain('3 vagas');

    expect(items[1].textContent).toContain('Trianon, Guarapuava');
    expect(items[1].textContent).toContain('13:05');
    expect(items[1].textContent).toContain('1 vaga');
    expect(items[1].textContent).not.toContain('1 vagas');

    expect(compiled.textContent).not.toContain('Lotada, Guarapuava');
  });

  it('should mark trips passing up to 100 m with "Passa perto de você" and list them first (CA3)', async () => {
    const fixture = TestBed.createComponent(TripsPage);
    fixture.detectChanges();
    httpMock.expectOne('http://localhost:3000/places').flush(PLACES);
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.placeId.set('place-centro');
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    (compiled.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const record = {
      driverId: 'user-demo-2',
      vehicleId: 'vehicle-other-user',
      direction: 'to-campus',
      destination: 'UTFPR Campus Guarapuava',
      departureAt: localIso(2099, 0, 15, 7, 30),
      offeredSeats: 2,
      status: 'scheduled',
    };
    httpMock.expectOne('http://localhost:3000/places/place-centro').flush(PLACES[0]);
    httpMock.expectOne('http://localhost:3000/trips?direction=to-campus').flush([
      {
        ...record,
        id: 'trip-far',
        origin: 'Trianon, Guarapuava',
        route: [
          [-25.37, -51.464],
          [-25.3745, -51.476],
        ],
      },
      {
        ...record,
        id: 'trip-near',
        origin: 'Centro, Guarapuava',
        route: [
          [-25.3935, -51.4562],
          [-25.3874, -51.4932],
        ],
      },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();

    const items = Array.from(compiled.querySelectorAll('.trip-result'));
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('Centro, Guarapuava');
    expect(items[0].textContent).toContain('Passa perto de você');
    expect(items[1].textContent).toContain('Trianon, Guarapuava');
    expect(items[1].textContent).not.toContain('Passa perto de você');
  });
});
