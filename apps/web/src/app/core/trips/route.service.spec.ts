import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { throwError } from 'rxjs';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Place } from './trip.model';
import { RouteService, RouteServiceError } from './route.service';

const PLACE_URL = 'http://localhost:3000/places/place-centro';
const CAMPUS_URL = 'http://localhost:3000/places/place-utfpr';
const ROUTE_FAILED_MESSAGE =
  'Não foi possível calcular a rota. Confira o ponto escolhido e tente novamente.';

const PLACE: Place = { id: 'place-centro', name: 'Praça Cleve', lat: -25.3935, lng: -51.4562 };
const CAMPUS: Place = {
  id: 'place-utfpr',
  name: 'UTFPR Campus Guarapuava',
  lat: -25.3854,
  lng: -51.4935,
};

describe('RouteService', () => {
  let service: RouteService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(RouteService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function answer(place: Place | null, campus: Place | null): void {
    const placeRequest = httpMock.expectOne(PLACE_URL);
    const campusRequest = httpMock.expectOne(CAMPUS_URL);
    expect(placeRequest.request.method).toBe('GET');
    expect(campusRequest.request.method).toBe('GET');
    if (place) {
      placeRequest.flush(place);
    } else {
      placeRequest.flush('', { status: 404, statusText: 'Not Found' });
    }
    if (campus) {
      campusRequest.flush(campus);
    }
  }

  it('should go from the chosen place to the campus when going to UTFPR (CA1)', () => {
    let route: [number, number][] | undefined;

    service.calculateRoute('place-centro', 'to-campus').subscribe((line) => (route = line));
    answer(PLACE, CAMPUS);

    expect(route).toBeDefined();
    expect(route?.length).toBeGreaterThan(2);
    expect(route?.[0]).toEqual([PLACE.lat, PLACE.lng]);
    expect(route?.at(-1)).toEqual([CAMPUS.lat, CAMPUS.lng]);
  });

  it('should go from the campus to the chosen place when coming back from UTFPR (CA1)', () => {
    let route: [number, number][] | undefined;

    service.calculateRoute('place-centro', 'from-campus').subscribe((line) => (route = line));
    answer(PLACE, CAMPUS);

    expect(route?.length).toBeGreaterThan(2);
    expect(route?.[0]).toEqual([CAMPUS.lat, CAMPUS.lng]);
    expect(route?.at(-1)).toEqual([PLACE.lat, PLACE.lng]);
  });

  it('should keep every point of the example route between the place and the campus', () => {
    let route: [number, number][] = [];

    service.calculateRoute('place-centro', 'to-campus').subscribe((line) => (route = line));
    answer(PLACE, CAMPUS);

    for (const [lat, lng] of route) {
      expect(lat).toBeGreaterThanOrEqual(Math.min(PLACE.lat, CAMPUS.lat));
      expect(lat).toBeLessThanOrEqual(Math.max(PLACE.lat, CAMPUS.lat));
      expect(lng).toBeGreaterThanOrEqual(Math.min(PLACE.lng, CAMPUS.lng));
      expect(lng).toBeLessThanOrEqual(Math.max(PLACE.lng, CAMPUS.lng));
    }
  });

  it('should turn a missing place into ROUTE_FAILED with the route message (CA6)', () => {
    let error: RouteServiceError | undefined;

    service
      .calculateRoute('place-centro', 'to-campus')
      .subscribe({ error: (err: RouteServiceError) => (error = err) });
    answer(null, null);

    expect(error).toEqual({ code: 'ROUTE_FAILED', message: ROUTE_FAILED_MESSAGE });
  });

  it('should turn a network failure into ROUTE_FAILED (CA6)', () => {
    let error: RouteServiceError | undefined;

    service
      .calculateRoute('place-centro', 'from-campus')
      .subscribe({ error: (err: RouteServiceError) => (error = err) });
    httpMock.expectOne(CAMPUS_URL).error(new ProgressEvent('error'));
    httpMock.expectOne(PLACE_URL);

    expect(error?.code).toBe('ROUTE_FAILED');
  });

  it('should not disguise an internal defect as ROUTE_FAILED', () => {
    // Defeito interno que não vem da resposta: a consulta falha antes de chegar à rede.
    const defect = new Error('defeito interno');
    vi.spyOn(TestBed.inject(HttpClient), 'get').mockReturnValue(throwError(() => defect));
    let error: unknown;

    service
      .calculateRoute('place-centro', 'to-campus')
      .subscribe({ error: (err: unknown) => (error = err) });

    expect(error).toBe(defect);
    expect(error).not.toEqual(expect.objectContaining({ code: 'ROUTE_FAILED' }));
  });
});
