import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService } from './auth';
import { driverGuard, signedInGuard } from './auth.guards';

@Component({ template: 'tela protegida' })
class ProtectedStub {}

@Component({ template: 'busca' })
class TripsStub {}

@Component({ template: 'entrar' })
class SignInStub {}

/** Só os sinais que os portões leem; o estado real é provado no `auth.spec.ts`. */
function authState(isSignedIn: boolean, canDrive: boolean): Partial<AuthService> {
  return {
    isSignedIn: signal(isSignedIn).asReadonly(),
    canDrive: signal(canDrive).asReadonly(),
  } as Partial<AuthService>;
}

describe('auth guards (US02 CA8, CA6)', () => {
  function setUp(auth: Partial<AuthService>): void {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: auth },
        provideRouter([
          { path: 'trips', component: TripsStub },
          {
            path: 'trips/new',
            component: ProtectedStub,
            canActivate: [signedInGuard, driverGuard],
          },
          { path: 'vehicles', component: ProtectedStub, canActivate: [signedInGuard, driverGuard] },
          { path: 'auth/sign-in', component: SignInStub },
        ]),
      ],
    });
  }

  let harness: RouterTestingHarness | undefined;

  afterEach(() => {
    harness = undefined;
  });

  /** Abre o endereço e devolve onde a navegação terminou. */
  async function open(url: string): Promise<string> {
    harness ??= await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    return TestBed.inject(Router).url;
  }

  describe('signedInGuard', () => {
    it('should send who has not signed in to /auth/sign-in keeping the wanted address in returnUrl (CA8)', async () => {
      setUp(authState(false, false));

      expect(await open('/vehicles')).toBe('/auth/sign-in?returnUrl=%2Fvehicles');
    });

    it('should keep the whole wanted address, query included, in returnUrl (CA8)', async () => {
      setUp(authState(false, false));

      expect(await open('/trips/new?mode=schedule')).toBe(
        '/auth/sign-in?returnUrl=%2Ftrips%2Fnew%3Fmode%3Dschedule',
      );
    });
  });

  describe('driverGuard', () => {
    it('should send a signed-in person with pending e-mail or active block to the search, not the screen (CA6)', async () => {
      setUp(authState(true, false));

      expect(await open('/vehicles')).toBe('/trips');
      expect(await open('/trips/new')).toBe('/trips');
    });

    it('should let a confirmed and unblocked person open the driver screens (CA1)', async () => {
      setUp(authState(true, true));

      expect(await open('/vehicles')).toBe('/vehicles');
      expect(await open('/trips/new')).toBe('/trips/new');
    });
  });
});
