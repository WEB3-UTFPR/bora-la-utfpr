import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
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

describe('App', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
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
      'Entrar',
      'Criar conta',
    ]);
    expect(compiled.querySelector('h1')?.textContent).toContain('Meus veículos');
  });

  it('should open the offer-a-ride screen at /trips/new from the header link, not the trip detail (US05)', async () => {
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
    localStorage.clear();
    sessionStorage.clear();
    const password = 'senhaSegura123';
    const passwordSalt = 'sal-de-teste';
    const account: MockAuthAccount = {
      id: 'auth-demo-driver',
      email: 'ana@exemplo.com',
      emailConfirmedAt: '2099-01-01T10:00:00.000Z',
      confirmationLinks: [],
      lastMessage: null,
      registrationId: 'registration-1',
      passwordSalt,
      passwordHash: await hashPassword(password, passwordSalt),
    };
    const user: User = {
      id: 'user-demo-1',
      firstName: 'Ana',
      lastName: 'Souza',
      authUserId: 'auth-demo-driver',
      recoveryStreak: 0,
      infractionCount: 0,
      blockCount: 0,
    };

    const auth = TestBed.inject(AuthService);
    const signedIn = firstValueFrom(
      auth.signIn({ email: account.email, password, rememberMe: true }),
    );
    httpMock
      .expectOne('http://localhost:3000/mockAuthAccounts?email=ana@exemplo.com')
      .flush([account]);
    await vi.waitFor(() =>
      httpMock.expectOne('http://localhost:3000/users?authUserId=auth-demo-driver').flush([user]),
    );
    await signedIn;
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
});
