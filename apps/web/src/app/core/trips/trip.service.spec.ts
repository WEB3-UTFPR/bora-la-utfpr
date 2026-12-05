import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { toLocalDateKey, TripService } from './trip.service';
import { Place, PublicTrip } from './trip.model';

function localIso(year: number, monthIndex: number, day: number, hour: number, minute = 0): string {
  return new Date(year, monthIndex, day, hour, minute).toISOString();
}

const baseRecord = {
  driverId: 'user-demo-2',
  vehicleId: 'vehicle-other-user',
  licensePlate: 'XYZ9K88',
  color: 'Branco',
  direction: 'to-campus',
  origin: 'Centro, Guarapuava',
  destination: 'UTFPR Campus Guarapuava',
  route: [
    [-25.3935, -51.4562],
    [-25.3874, -51.4932],
  ],
  offeredSeats: 3,
  status: 'scheduled',
};

describe('TripService', () => {
  let service: TripService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2099, 0, 15, 6, 0));

    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(TripService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
  });

  it('should load the reference places from GET /places', () => {
    const places: Place[] = [
      { id: 'place-centro', name: 'Centro', lat: -25.3935, lng: -51.4562 },
      { id: 'place-utfpr', name: 'UTFPR Campus Guarapuava', lat: -25.3874, lng: -51.4932 },
    ];
    let received: Place[] = [];

    service.getPlaces().subscribe((items) => (received = items));
    const req = httpMock.expectOne('http://localhost:3000/places');
    expect(req.request.method).toBe('GET');
    req.flush(places);

    expect(received).toEqual(places);
  });

  it('should query trips by direction and return only available trips of the chosen day (CA1, CA5)', () => {
    let received: PublicTrip[] = [];

    service
      .search({ placeId: 'place-centro', direction: 'to-campus', date: '2099-01-15' })
      .subscribe((trips) => (received = trips));

    const req = httpMock.expectOne('http://localhost:3000/trips?direction=to-campus');
    expect(req.request.method).toBe('GET');
    req.flush([
      { ...baseRecord, id: 'trip-ok', departureAt: localIso(2099, 0, 15, 7, 30) },
      { ...baseRecord, id: 'trip-late-ok', departureAt: localIso(2099, 0, 15, 23, 30) },
      { ...baseRecord, id: 'trip-other-day', departureAt: localIso(2099, 0, 16, 7, 30) },
      { ...baseRecord, id: 'trip-day-before', departureAt: localIso(2099, 0, 14, 23, 30) },
      {
        ...baseRecord,
        id: 'trip-full',
        departureAt: localIso(2099, 0, 15, 8, 0),
        offeredSeats: 0,
      },
      {
        ...baseRecord,
        id: 'trip-cancelled',
        departureAt: localIso(2099, 0, 15, 8, 0),
        status: 'cancelled',
      },
      { ...baseRecord, id: 'trip-past', departureAt: localIso(2099, 0, 15, 5, 30) },
      {
        ...baseRecord,
        id: 'trip-wrong-direction',
        direction: 'from-campus',
        departureAt: localIso(2099, 0, 15, 9, 0),
      },
    ]);

    expect(received.map((trip) => trip.id)).toEqual(['trip-ok', 'trip-late-ok']);
  });

  it('should expose only public fields, without vehicleId, license plate or color (CA5, RN28)', () => {
    let received: PublicTrip[] = [];

    service
      .search({ placeId: 'place-centro', direction: 'to-campus', date: '2099-01-15' })
      .subscribe((trips) => (received = trips));

    const departureAt = localIso(2099, 0, 15, 7, 30);
    httpMock
      .expectOne('http://localhost:3000/trips?direction=to-campus')
      .flush([{ ...baseRecord, id: 'trip-ok', departureAt }]);

    expect(received).toEqual([
      {
        id: 'trip-ok',
        direction: 'to-campus',
        origin: 'Centro, Guarapuava',
        destination: 'UTFPR Campus Guarapuava',
        departureAt,
        availableSeats: 3,
        route: baseRecord.route,
      },
    ]);
    const exposed = received[0] as unknown as Record<string, unknown>;
    expect(exposed['vehicleId']).toBeUndefined();
    expect(exposed['licensePlate']).toBeUndefined();
    expect(exposed['color']).toBeUndefined();
    expect(exposed['driverId']).toBeUndefined();
  });

  it('should request the from-campus direction when searching the way back', () => {
    service
      .search({ placeId: 'place-centro', direction: 'from-campus', date: '2099-01-15' })
      .subscribe();

    httpMock.expectOne('http://localhost:3000/trips?direction=from-campus').flush([]);
  });

  it('should format a date as the local calendar day (YYYY-MM-DD)', () => {
    expect(toLocalDateKey(new Date(2099, 0, 5, 23, 59))).toBe('2099-01-05');
    expect(toLocalDateKey(new Date(2099, 11, 31, 0, 0))).toBe('2099-12-31');
  });
});
