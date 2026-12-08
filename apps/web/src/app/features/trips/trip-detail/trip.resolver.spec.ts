import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  convertToParamMap,
  provideRouter,
  RedirectCommand,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { firstValueFrom, isObservable, Observable, of, throwError } from 'rxjs';
import { tripResolver } from './trip.resolver';
import { PublicTrip, TripServiceError } from '../../../core/trips/trip.model';
import { TRIP_UNAVAILABLE_MESSAGE, TripService } from '../../../core/trips/trip.service';

const TRIP: PublicTrip = {
  id: 'trip-1',
  direction: 'to-campus',
  origin: 'Centro, Guarapuava',
  destination: 'UTFPR Campus Guarapuava',
  departureAt: '2099-01-15T07:30:00-03:00',
  availableSeats: 3,
  route: [],
  isOwnTrip: false,
  isRecurring: false,
};

describe('tripResolver (#36 CA6, CA7)', () => {
  let getPublicTrip: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getPublicTrip = vi.fn();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: TripService, useValue: { getPublicTrip } }],
    });
  });

  async function resolve(tripId: string): Promise<PublicTrip | RedirectCommand | null> {
    const route = { paramMap: convertToParamMap({ tripId }) } as ActivatedRouteSnapshot;
    const result = TestBed.runInInjectionContext(() =>
      tripResolver(route, {} as RouterStateSnapshot),
    );
    expect(isObservable(result)).toBe(true);
    return firstValueFrom(result as Observable<PublicTrip | RedirectCommand | null>);
  }

  it('should deliver the existing trip to the screen, fetched by the :tripId of the URL (CA6)', async () => {
    getPublicTrip.mockReturnValue(of(TRIP));

    await expect(resolve('trip-1')).resolves.toBe(TRIP);
    expect(getPublicTrip).toHaveBeenCalledExactlyOnceWith('trip-1');
  });

  it('should redirect a trip that does not exist to the 404 page, keeping the typed URL (CA7)', async () => {
    const notFound: TripServiceError = {
      code: 'TRIP_NOT_FOUND',
      message: TRIP_UNAVAILABLE_MESSAGE,
    };
    getPublicTrip.mockReturnValue(throwError(() => notFound));

    const result = await resolve('trip-missing');

    expect(result).toBeInstanceOf(RedirectCommand);
    const redirect = result as RedirectCommand;
    expect(TestBed.inject(Router).serializeUrl(redirect.redirectTo)).toBe('/not-found');
    expect(redirect.navigationBehaviorOptions?.skipLocationChange).toBe(true);
  });

  it('should hand null to the screen on a network failure, so it shows "Tentar novamente" (CA6)', async () => {
    const network: TripServiceError = { code: 'NETWORK_ERROR', message: 'Falha de conexão.' };
    getPublicTrip.mockReturnValue(throwError(() => network));

    await expect(resolve('trip-1')).resolves.toBeNull();
  });

  it('should hand null to the screen for a cancelled, full or departed trip, which keeps the unavailable message (US07 CA5)', async () => {
    const unavailable: TripServiceError = {
      code: 'TRIP_UNAVAILABLE',
      message: TRIP_UNAVAILABLE_MESSAGE,
    };
    getPublicTrip.mockReturnValue(throwError(() => unavailable));

    await expect(resolve('trip-1')).resolves.toBeNull();
  });
});
