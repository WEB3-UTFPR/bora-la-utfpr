import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { App } from './app';
import { routes } from './app.routes';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './core/auth/auth';
import { MockAuthAccount, User } from './core/auth/auth.model';
import { hashPassword } from './core/auth/password-hash';
import { SESSION_KEY } from './core/auth/session-store';

describe('App navigation and layout (AppShell)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();
  });

  it('renders a single header, main area, and footer in order when accessing /auth/sign-up directly (CA14)', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/auth/sign-up');

    const rootElement = harness.fixture.nativeElement as HTMLElement;
    const header = rootElement.querySelector('header');
    const main = rootElement.querySelector('main');
    const footer = rootElement.querySelector('footer');

    expect(header).toBeTruthy();
    expect(main).toBeTruthy();
    expect(footer).toBeTruthy();

    expect(rootElement.querySelectorAll('header').length).toBe(1);
    expect(rootElement.querySelectorAll('main').length).toBe(1);
    expect(rootElement.querySelectorAll('footer').length).toBe(1);

    // Verify DOM order: header precedes main, main precedes footer
    const elementsInDomOrder = [...rootElement.querySelectorAll('header, main, footer')];
    expect(elementsInDomOrder[0]).toBe(header);
    expect(elementsInDomOrder[1]).toBe(main);
    expect(elementsInDomOrder[2]).toBe(footer);

    // Verify content inside main identifies the sign-up destination
    expect(main?.textContent).toContain('Criar conta');
  });

  it('renders a single header, main area, and footer in order when accessing /auth/confirm-email directly (CA14)', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/auth/confirm-email');

    const rootElement = harness.fixture.nativeElement as HTMLElement;
    const header = rootElement.querySelector('header');
    const main = rootElement.querySelector('main');
    const footer = rootElement.querySelector('footer');

    expect(header).toBeTruthy();
    expect(main).toBeTruthy();
    expect(footer).toBeTruthy();

    const elementsInDomOrder = [...rootElement.querySelectorAll('header, main, footer')];
    expect(elementsInDomOrder[0]).toBe(header);
    expect(elementsInDomOrder[1]).toBe(main);
    expect(elementsInDomOrder[2]).toBe(footer);

    expect(main?.textContent).toContain('Confirmar e-mail');
  });

  it('navigates from confirmation to sign-up when clicking "Criar conta", updates URL and content, indicates active route, and preserves AppShell instance (CA14, CA15)', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/auth/confirm-email');
    const router = TestBed.inject(Router);

    const rootElement = harness.fixture.nativeElement as HTMLElement;
    const initialShell = rootElement.querySelector('app-shell');
    expect(initialShell).toBeTruthy();

    // The "Criar conta" link sits with the other available features in the header nav
    const findSignUpLink = () =>
      [...rootElement.querySelectorAll<HTMLAnchorElement>('header nav a')].find(
        (link) => link.textContent?.trim() === 'Criar conta',
      );
    const signUpLink = findSignUpLink();
    expect(signUpLink?.getAttribute('href')).toBe('/auth/sign-up');

    // On /auth/confirm-email, sign-up link should not be active
    expect(signUpLink?.getAttribute('aria-current')).toBeNull();
    expect(signUpLink?.classList.contains('active')).toBe(false);

    // Click "Criar conta"
    signUpLink?.click();
    await harness.fixture.whenStable();

    // URL should update to /auth/sign-up
    expect(router.url).toBe('/auth/sign-up');

    // Main content should update to sign-up
    const main = rootElement.querySelector('main');
    expect(main?.textContent).toContain('Criar conta');

    // Sign-up link should now indicate active route
    const updatedNavLink = findSignUpLink();
    expect(updatedNavLink?.getAttribute('aria-current')).toBe('page');
    expect(updatedNavLink?.classList.contains('active')).toBe(true);

    // AppShell instance must be preserved
    const currentShell = rootElement.querySelector('app-shell');
    expect(currentShell).toBe(initialShell);
  });
});

const DEMO_PASSWORD = 'senhaSegura123';
const DEMO_SALT = 'sal-de-teste';

async function demoAccount(overrides: Partial<MockAuthAccount> = {}): Promise<MockAuthAccount> {
  return {
    id: 'auth-demo-driver',
    email: 'ana@exemplo.com',
    emailConfirmedAt: '2099-01-01T10:00:00.000Z',
    confirmationLinks: [],
    lastMessage: null,
    registrationId: 'registration-1',
    passwordSalt: DEMO_SALT,
    passwordHash: await hashPassword(DEMO_PASSWORD, DEMO_SALT),
    ...overrides,
  };
}

const DEMO_USER: User = {
  id: 'user-demo-1',
  firstName: 'Ana',
  lastName: 'Souza',
  authUserId: 'auth-demo-driver',
  recoveryStreak: 0,
  infractionCount: 0,
  blockCount: 0,
};

/** Responde às duas buscas da entrada (conta pelo e-mail, depois o perfil). */
async function answerSignIn(
  httpMock: HttpTestingController,
  account: MockAuthAccount,
): Promise<void> {
  httpMock
    .expectOne(`http://localhost:3000/mockAuthAccounts?email=${account.email}`)
    .flush([account]);
  await vi.waitFor(() =>
    httpMock
      .expectOne(`http://localhost:3000/users?authUserId=${account.id}`)
      .flush([{ ...DEMO_USER, authUserId: account.id }]),
  );
}

/** Entra pelo serviço, sem passar pela tela, como a pessoa da conta dada. */
async function signInAs(
  httpMock: HttpTestingController,
  account: MockAuthAccount,
  rememberMe = false,
): Promise<void> {
  const signedIn = firstValueFrom(
    TestBed.inject(AuthService).signIn({
      email: account.email,
      password: DEMO_PASSWORD,
      rememberMe,
    }),
  );
  await answerSignIn(httpMock, account);
  await signedIn;
}

describe('App', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      // Mesma ligação de `returnUrl` ao input da tela de entrada que o `app.config.ts` usa.
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should redirect / to /trips inside the common layout with the header links (ID18)', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();
    httpMock.expectOne('http://localhost:3000/places').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(router.url).toBe('/trips');
    const compiled = fixture.nativeElement as HTMLElement;
    const links = Array.from(compiled.querySelectorAll<HTMLAnchorElement>('header nav a'));
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Caronas',
      'Oferecer carona',
      'Meus veículos',
      'Entrar',
      'Criar conta',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/trips',
      '/trips/new',
      '/vehicles',
      '/auth/sign-in',
      '/auth/sign-up',
    ]);
    expect(compiled.querySelector('h1')?.textContent).toContain('Encontrar caronas');
  });

  it('should render /vehicles inside the same common layout (ID18)', async () => {
    await signInAs(httpMock, await demoAccount());
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/vehicles');
    fixture.detectChanges();
    await fixture.whenStable();
    httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const links = Array.from(compiled.querySelectorAll<HTMLAnchorElement>('header nav a'));
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Caronas',
      'Oferecer carona',
      'Meus veículos',
    ]);
    expect(compiled.querySelector('h1')?.textContent).toContain('Meus veículos');
  });

  it('should open the offer-a-ride screen at /trips/new from the header link, not the trip detail (US05)', async () => {
    await signInAs(httpMock, await demoAccount());
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/trips');
    fixture.detectChanges();
    await fixture.whenStable();
    httpMock.expectOne('http://localhost:3000/places').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const offerLink = Array.from(compiled.querySelectorAll<HTMLAnchorElement>('header nav a')).find(
      (link) => link.textContent?.trim() === 'Oferecer carona',
    );
    expect(offerLink?.getAttribute('href')).toBe('/trips/new');
    offerLink?.click();
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1').flush([]);
    httpMock.expectNone('http://localhost:3000/trips/new');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(router.url).toBe('/trips/new');
    expect(compiled.querySelector('h1')?.textContent).toContain('Oferecer carona');
  });

  it('should navigate to /vehicles and display the empty state orientation when the user has no vehicles (CA4)', async () => {
    await signInAs(httpMock, await demoAccount());
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/vehicles');
    fixture.detectChanges();
    await fixture.whenStable();
    const req = httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1');
    req.flush([]);

    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Meus veículos');
    expect(compiled.textContent).toContain(
      'Cadastre ao menos um veículo primeiro para poder oferecer viagens como motorista.',
    );
  });

  it('should end the session even with "Lembrar de mim", show "Você saiu da sua conta." and bring back "Entrar" and "Criar conta" when choosing "Sair" (US02 CA1 menu, CA4)', async () => {
    await signInAs(httpMock, await demoAccount(), true);
    const auth = TestBed.inject(AuthService);
    expect(localStorage.getItem(SESSION_KEY)).not.toBeNull();

    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/trips');
    fixture.detectChanges();
    await fixture.whenStable();
    httpMock.expectOne('http://localhost:3000/places').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const headerNav = () => compiled.querySelector('header nav') as HTMLElement;
    const headerLinks = () =>
      Array.from(headerNav().querySelectorAll('a')).map((link) => link.textContent?.trim());
    const signOutButton = () =>
      Array.from(headerNav().querySelectorAll('button')).find(
        (button) => button.textContent?.trim() === 'Sair',
      );

    expect(headerNav().textContent).toContain('Ana');
    expect(signOutButton()).toBeTruthy();
    expect(headerLinks()).not.toContain('Entrar');
    expect(headerLinks()).not.toContain('Criar conta');

    signOutButton()?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    httpMock.match('http://localhost:3000/places').forEach((request) => request.flush([]));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(auth.isSignedIn()).toBe(false);
    expect(auth.currentUser()).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
    expect(router.url).toBe('/trips');
    const status = Array.from(compiled.querySelectorAll('main [role="status"]')).find((element) =>
      element.textContent?.includes('Você saiu da sua conta.'),
    );
    expect(status).toBeTruthy();
    expect(headerLinks()).toContain('Entrar');
    expect(headerLinks()).toContain('Criar conta');
    expect(signOutButton()).toBeUndefined();
    expect(headerNav().textContent).not.toContain('Ana');
  });
  describe('driver screens gate (US02 CA8, CA6)', () => {
    async function settle(fixture: ComponentFixture<App>): Promise<void> {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    }

    /** Preenche a tela de entrada e toca em "Acessar plataforma". */
    async function submitSignIn(
      fixture: ComponentFixture<App>,
      account: MockAuthAccount,
    ): Promise<void> {
      const compiled = fixture.nativeElement as HTMLElement;
      const email = compiled.querySelector<HTMLInputElement>('#sign-in-email');
      const password = compiled.querySelector<HTMLInputElement>('#sign-in-password');
      expect(email).toBeTruthy();
      expect(password).toBeTruthy();
      email!.value = account.email;
      email!.dispatchEvent(new Event('input'));
      password!.value = DEMO_PASSWORD;
      password!.dispatchEvent(new Event('input'));
      await settle(fixture);
      compiled.querySelector<HTMLFormElement>('form.sign-in-form')?.requestSubmit();
      await answerSignIn(httpMock, account);
    }

    function statusTexts(fixture: ComponentFixture<App>): string[] {
      return Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('main [role="status"]'),
      ).map((element) => element.textContent?.replace(/\s+/g, ' ').trim() ?? '');
    }

    it('should ask who has not signed in to sign in when opening /vehicles by URL, and come back to it afterwards (CA8)', async () => {
      const account = await demoAccount();
      const fixture = TestBed.createComponent(App);
      const router = TestBed.inject(Router);

      await router.navigateByUrl('/vehicles');
      await settle(fixture);

      expect(router.url).toBe('/auth/sign-in?returnUrl=%2Fvehicles');
      httpMock.expectNone('http://localhost:3000/vehicles?userId=user-demo-1');

      await submitSignIn(fixture, account);
      await vi.waitFor(() => expect(router.url).toBe('/vehicles'));
      await settle(fixture);
      httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1').flush([]);
      await settle(fixture);

      expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain(
        'Meus veículos',
      );
    });

    it('should ask who has not signed in to sign in when choosing "Oferecer carona" in the menu or opening /trips/new, and come back to it afterwards (CA8)', async () => {
      const account = await demoAccount();
      const fixture = TestBed.createComponent(App);
      const router = TestBed.inject(Router);
      await router.navigateByUrl('/trips');
      await settle(fixture);
      httpMock.expectOne('http://localhost:3000/places').flush([]);
      await settle(fixture);

      const offerLink = Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('header nav a'),
      ).find((link) => link.textContent?.trim() === 'Oferecer carona');
      offerLink?.click();
      await settle(fixture);

      expect(router.url).toBe('/auth/sign-in?returnUrl=%2Ftrips%2Fnew');

      await submitSignIn(fixture, account);
      await vi.waitFor(() => expect(router.url).toBe('/trips/new'));
      await settle(fixture);
      httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1').flush([]);
      await settle(fixture);

      expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain(
        'Oferecer carona',
      );
    });

    it('should take a person with pending e-mail to the search with the pending notice instead of /vehicles or /trips/new (CA6, RN03)', async () => {
      await signInAs(httpMock, await demoAccount({ emailConfirmedAt: null }));
      const fixture = TestBed.createComponent(App);
      const router = TestBed.inject(Router);
      const pending =
        'Confirme seu e-mail para solicitar ou oferecer caronas. Enquanto isso, você pode consultar viagens.';

      for (const url of ['/vehicles', '/trips/new']) {
        await router.navigateByUrl(url);
        await settle(fixture);
        httpMock.match('http://localhost:3000/places').forEach((request) => request.flush([]));
        await settle(fixture);

        expect(router.url).toBe('/trips');
        expect(statusTexts(fixture).some((text) => text.includes(pending))).toBe(true);
        const resend = Array.from(
          (fixture.nativeElement as HTMLElement).querySelectorAll('main button'),
        ).find((button) => button.textContent?.trim() === 'Reenviar link de confirmação');
        expect(resend).toBeTruthy();
      }
      httpMock.expectNone('http://localhost:3000/vehicles?userId=user-demo-1');
    });

    it('should take a blocked person to the search with the blocked notice instead of /vehicles or /trips/new (CA6, RN18)', async () => {
      const blockedUntil = new Date(2099, 1, 1, 13, 30).toISOString();
      await signInAs(httpMock, await demoAccount({ blockedUntil }));
      const fixture = TestBed.createComponent(App);
      const router = TestBed.inject(Router);

      for (const url of ['/vehicles', '/trips/new']) {
        await router.navigateByUrl(url);
        await settle(fixture);
        httpMock.match('http://localhost:3000/places').forEach((request) => request.flush([]));
        await settle(fixture);

        expect(router.url).toBe('/trips');
        expect(
          statusTexts(fixture).some((text) =>
            text.includes(
              'Sua conta está suspensa até 01/02/2099 13:30. Enquanto isso, você só pode consultar viagens.',
            ),
          ),
        ).toBe(true);
      }
      httpMock.expectNone('http://localhost:3000/vehicles?userId=user-demo-1');
    });
  });
});
