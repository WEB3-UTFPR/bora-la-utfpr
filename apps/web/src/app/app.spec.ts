import { ComponentFixture, DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { App } from './app';
import { routes } from './app.routes';
import { HttpClient, HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './core/auth/auth';
import { MockAuthAccount, User } from './core/auth/auth.model';
import { hashPassword } from './core/auth/password-hash';
import { SUPABASE_CLIENT } from './core/auth/supabase-client';
import {
  FakeDatabase,
  fakeSupabaseOf,
  FakeSupabaseAccount,
  provideFakeSupabase,
  SUPABASE_STORAGE_KEY,
  supabaseUser,
} from './core/auth/testing/supabase-client.stub';
import { RIDE_CLOCK } from './core/rides/ride.service';
import { TripSearchStore } from './core/trips/trip-search.store';
import { toLocalDateKey } from './core/trips/local-date';

describe('App navigation and layout (AppShell)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideFakeSupabase(() => [])],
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
const DEMO_CONFIRMED_AT = '2099-01-01T10:00:00.000Z';

async function demoAccount(overrides: Partial<MockAuthAccount> = {}): Promise<MockAuthAccount> {
  return {
    id: 'auth-demo-driver',
    email: 'ana@exemplo.com',
    emailConfirmedAt: DEMO_CONFIRMED_AT,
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

/** Contas do Supabase de mentira (`provideFakeSupabase`); cada teste começa sem nenhuma. */
let supabaseAccounts: FakeSupabaseAccount[] = [];

/** A conta do Supabase da pessoa da conta dada, com a senha de demonstração. */
function supabaseAccountFor(account: MockAuthAccount): FakeSupabaseAccount {
  return {
    user: supabaseUser({
      id: account.id,
      email: account.email,
      email_confirmed_at: account.emailConfirmedAt ?? undefined,
      user_metadata: {},
    }),
    password: DEMO_PASSWORD,
  };
}

/** Cadastra a conta no Supabase de mentira, para que ela possa entrar. */
function registerInSupabase(account: MockAuthAccount): void {
  supabaseAccounts.push(supabaseAccountFor(account));
}

/**
 * O bloqueio (RN18) ainda não tem fonte real: para contas do Supabase ele vem vazio
 * (TODO #14). Para provar as telas da conta bloqueada, o teste o põe na conta conectada.
 */
function applyBlock(account: MockAuthAccount): void {
  if (account.blockedUntil) {
    const blockedUntil = account.blockedUntil;
    TestBed.inject(AuthService).currentAccount.update(
      (current) => current && { ...current, blockedUntil },
    );
  }
}

/** Responde à busca do perfil que a entrada faz no json-server, depois do Supabase. */
async function answerSignIn(
  httpMock: HttpTestingController,
  account: MockAuthAccount,
): Promise<void> {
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
  registerInSupabase(account);
  const signedIn = firstValueFrom(
    TestBed.inject(AuthService).signIn({
      email: account.email,
      password: DEMO_PASSWORD,
      rememberMe,
    }),
  );
  await answerSignIn(httpMock, account);
  await signedIn;
  applyBlock(account);
}

/** O banco do Supabase de mentira por trás do `SUPABASE_CLIENT` do teste. */
function fakeDatabase(): FakeDatabase {
  return fakeSupabaseOf(TestBed.inject(SUPABASE_CLIENT)).database;
}

/** Responde que a pessoa não tem veículos no Supabase e deixa a resposta chegar ao serviço. */
async function answerNoVehicles(): Promise<void> {
  fakeDatabase().expectOne('vehicles', 'select').respond([]);
  await new Promise((resolve) => setTimeout(resolve));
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
        provideFakeSupabase(() => supabaseAccounts),
      ],
    }).compileComponents();

    supabaseAccounts = [];
    httpMock = TestBed.inject(HttpTestingController);
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    httpMock.verify();
    fakeDatabase().verify();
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
    await answerNoVehicles();
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const links = Array.from(compiled.querySelectorAll<HTMLAnchorElement>('header nav a'));
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Caronas',
      'Oferecer carona',
      'Minhas viagens',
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
    await answerNoVehicles();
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
    await answerNoVehicles();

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
    const supabase = TestBed.inject(SUPABASE_CLIENT).auth;
    expect(localStorage.getItem(SUPABASE_STORAGE_KEY)).not.toBeNull();

    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/trips');
    fixture.detectChanges();
    await fixture.whenStable();
    httpMock.expectOne('http://localhost:3000/places').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    // Destinos e ações de conta ficam em <nav> distintas dentro do cabeçalho (#43).
    const headerNav = () => compiled.querySelector('header') as HTMLElement;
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
    expect(auth.accessToken()).toBeNull();
    expect(supabase.signOut).toHaveBeenCalledWith({ scope: 'local' });
    await vi.waitFor(() => expect(localStorage.getItem(SUPABASE_STORAGE_KEY)).toBeNull());
    expect(sessionStorage.getItem(SUPABASE_STORAGE_KEY)).toBeNull();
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
      registerInSupabase(account);
      const fixture = TestBed.createComponent(App);
      const router = TestBed.inject(Router);

      await router.navigateByUrl('/vehicles');
      await settle(fixture);

      expect(router.url).toBe('/auth/sign-in?returnUrl=%2Fvehicles');
      fakeDatabase().expectNone('vehicles');

      await submitSignIn(fixture, account);
      await vi.waitFor(() => expect(router.url).toBe('/vehicles'));
      await settle(fixture);
      await answerNoVehicles();
      await settle(fixture);

      expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain(
        'Meus veículos',
      );
    });

    it('should ask who has not signed in to sign in when choosing "Oferecer carona" in the menu or opening /trips/new, and come back to it afterwards (CA8)', async () => {
      const account = await demoAccount();
      registerInSupabase(account);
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
      await answerNoVehicles();
      await settle(fixture);

      expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain(
        'Oferecer carona',
      );
    });

    it('should ask who has not signed in to sign in when opening /my-trips by URL, and come back to it afterwards (US08)', async () => {
      const account = await demoAccount();
      registerInSupabase(account);
      const fixture = TestBed.createComponent(App);
      const router = TestBed.inject(Router);

      await router.navigateByUrl('/my-trips');
      await settle(fixture);

      expect(router.url).toBe('/auth/sign-in?returnUrl=%2Fmy-trips');
      httpMock.expectNone('http://localhost:3000/trips?driverId=user-demo-1');

      await submitSignIn(fixture, account);
      await vi.waitFor(() => expect(router.url).toBe('/my-trips'));
      await settle(fixture);
      httpMock.expectOne('http://localhost:3000/trips?driverId=user-demo-1').flush([]);
      httpMock.expectOne('http://localhost:3000/rideRequests?passengerId=user-demo-1').flush([]);
      httpMock
        .expectOne('http://localhost:3000/trips?driverId=user-demo-1&status=scheduled')
        .flush([]);
      await settle(fixture);

      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('h1')?.textContent).toContain('Minhas viagens');
      expect(compiled.querySelector('main')?.textContent).toContain(
        'Nenhum pedido recebido nas suas viagens.',
      );
      expect(compiled.querySelector('main')?.textContent).toContain(
        'Você ainda não pediu nenhuma carona.',
      );
      const myTripsLink = Array.from(
        compiled.querySelectorAll<HTMLAnchorElement>('header nav a'),
      ).find((link) => link.textContent?.trim() === 'Minhas viagens');
      expect(myTripsLink?.getAttribute('aria-current')).toBe('page');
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
      fakeDatabase().expectNone('vehicles');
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
      fakeDatabase().expectNone('vehicles');
    });
  });

  describe('US03 — redefinir a senha pelas telas (CA7, CA3)', () => {
    const NEW_PASSWORD = 'novaSenha456';
    const ACCOUNTS_URL = 'http://localhost:3000/mockAuthAccounts';

    async function settle(fixture: ComponentFixture<App>): Promise<void> {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    }

    function linkInMain(fixture: ComponentFixture<App>, text: string): HTMLAnchorElement {
      const found = Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('main a'),
      ).find((link) => link.textContent?.trim() === text);
      if (!found) {
        throw new Error(`link "${text}" não encontrado`);
      }
      return found;
    }

    async function fill(fixture: ComponentFixture<App>, id: string, value: string): Promise<void> {
      const field = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
        `#${id}`,
      );
      if (!field) {
        throw new Error(`campo #${id} não encontrado`);
      }
      field.value = value;
      field.dispatchEvent(new Event('input'));
      field.dispatchEvent(new Event('blur'));
      await settle(fixture);
    }

    async function submitForm(fixture: ComponentFixture<App>, selector: string): Promise<void> {
      const form = (fixture.nativeElement as HTMLElement).querySelector<HTMLFormElement>(selector);
      if (!form) {
        throw new Error(`formulário ${selector} não encontrado`);
      }
      form.requestSubmit();
      await settle(fixture);
    }

    function mainText(fixture: ComponentFixture<App>): string {
      return (
        (fixture.nativeElement as HTMLElement)
          .querySelector('main')
          ?.textContent?.replace(/\s+/g, ' ') ?? ''
      );
    }

    it.each<{ situation: string; overrides: Partial<MockAuthAccount> }>([
      { situation: 'e-mail pendente', overrides: { emailConfirmedAt: null } },
      {
        situation: 'conta bloqueada',
        overrides: { blockedUntil: new Date(2099, 1, 1, 13, 30).toISOString() },
      },
    ])(
      'should go from "Esqueci minha senha?" to a saved new password and back to the sign-in, keeping the $situation',
      async ({ overrides }) => {
        const original = await demoAccount(overrides);
        let account = original;
        const fixture = TestBed.createComponent(App);
        const router = TestBed.inject(Router);

        // CA7: da tela de entrada para o pedido do link.
        await router.navigateByUrl('/auth/sign-in');
        await settle(fixture);
        linkInMain(fixture, 'Esqueci minha senha?').click();
        await settle(fixture);
        expect(router.url).toBe('/auth/forgot-password');

        // Pedir o link: o json-server simulado acha a conta e grava o link novo.
        await fill(fixture, 'forgot-password-email', account.email);
        await submitForm(fixture, 'form.forgot-password-form');
        httpMock.expectOne(`${ACCOUNTS_URL}?email=${account.email}`).flush([account]);
        const issue = httpMock.expectOne({ method: 'PATCH', url: `${ACCOUNTS_URL}/${account.id}` });
        account = { ...account, ...(issue.request.body as Partial<MockAuthAccount>) };
        issue.flush(account);
        await settle(fixture);
        expect(mainText(fixture)).toContain(
          'Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha.',
        );

        // Abrir o link da caixa de demonstração.
        linkInMain(fixture, 'Criar nova senha').click();
        await settle(fixture);
        const token = account.passwordResetLinks?.[0]?.token;
        expect(token).toBeTruthy();
        expect(router.url).toBe(`/auth/reset-password?token=${token}`);
        httpMock.expectOne({ method: 'GET', url: ACCOUNTS_URL }).flush([account]);
        await settle(fixture);

        // Salvar a nova senha.
        await fill(fixture, 'reset-password-password', NEW_PASSWORD);
        await fill(fixture, 'reset-password-confirm', NEW_PASSWORD);
        await submitForm(fixture, 'form.reset-password-form');
        httpMock.expectOne({ method: 'GET', url: ACCOUNTS_URL }).flush([account]);
        const save = await vi.waitFor(() =>
          httpMock.expectOne({ method: 'PATCH', url: `${ACCOUNTS_URL}/${account.id}` }),
        );
        account = { ...account, ...(save.request.body as Partial<MockAuthAccount>) };
        save.flush(account);
        await settle(fixture);
        expect(mainText(fixture)).toContain('Senha alterada. Entre com a nova senha.');
        expect(TestBed.inject(AuthService).isSignedIn()).toBe(false);

        // De volta à entrada, com a situação da conta mantida no registro.
        // TODO #22: a US03 CA3 (a senha nova entra e a antiga é recusada) não é mais provada
        // aqui: a redefinição segue simulada no json-server e a entrada agora é pelo Supabase,
        // que não conhece essa troca de senha (spec da #22, "Fora de escopo").
        linkInMain(fixture, 'Entrar').click();
        await settle(fixture);
        expect(router.url).toBe('/auth/sign-in');
        expect(TestBed.inject(SUPABASE_CLIENT).auth.signInWithPassword).not.toHaveBeenCalled();
        expect(account.emailConfirmedAt).toBe(original.emailConfirmedAt);
        expect(account.blockedUntil).toBe(original.blockedUntil);
      },
    );
  });
});

/** Coleções do json-server simulado nos caminhos de ponta a ponta. */
type FakeDb = Record<string, Record<string, unknown>[]>;

/**
 * Responde a todas as requisições abertas como o json-server responderia a partir de `db`:
 * lista com os filtros `campo=valor` e `campo:in=a,b`, registro pelo id (404 quando não existe),
 * `POST` (o servidor dá o id) e `PATCH`. Qualquer outro método recebe 405 e vai para
 * `unexpected`: lançar aqui se perderia na nova tentativa do `vi.waitFor`, com a requisição
 * já fora do controlador. Devolve quantas respondeu.
 */
function answerFromDb(httpMock: HttpTestingController, db: FakeDb, unexpected: string[]): number {
  const pending = httpMock.match(() => true);
  const refuse = (open: (typeof pending)[number], href: string): void => {
    unexpected.push(`${open.request.method} ${href} não é esperado neste caminho`);
    open.flush(null, { status: 405, statusText: 'Method Not Allowed' });
  };
  for (const open of pending) {
    const { method, body } = open.request;
    const url = new URL(open.request.urlWithParams);
    const [collection, id] = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    const records = (db[collection] ??= []);

    if (method === 'POST') {
      const created = { ...(body as object), id: `${collection}-${records.length + 1}` };
      records.push(created);
      open.flush(structuredClone(created));
    } else if (id !== undefined) {
      const found = records.find((record) => record['id'] === id);
      if (!found) {
        open.flush(null, { status: 404, statusText: 'Not Found' });
      } else if (method === 'PATCH' || method === 'GET') {
        Object.assign(found, method === 'PATCH' ? body : {});
        open.flush(structuredClone(found));
      } else {
        refuse(open, url.href);
      }
    } else if (method === 'GET') {
      const filters = [...url.searchParams];
      open.flush(
        structuredClone(
          records.filter((record) =>
            filters.every(([key, value]) =>
              key.endsWith(':in')
                ? value.split(',').includes(String(record[key.slice(0, -3)]))
                : String(record[key]) === value,
            ),
          ),
        ),
      );
    } else {
      refuse(open, url.href);
    }
  }
  return pending.length;
}

describe('US08 — do pedido à reserva, ponta a ponta', () => {
  const CENTRO = 'Centro, Guarapuava';
  const BATEL = 'Batel, Guarapuava';
  const CAMPUS = 'UTFPR Campus Guarapuava';

  /** Amanhã às 07:30 (hora local): no futuro para a busca e o detalhe, que usam o relógio real. */
  const departure = new Date();
  departure.setDate(departure.getDate() + 1);
  departure.setHours(7, 30, 0, 0);

  let httpMock: HttpTestingController;
  let fixture: ComponentFixture<App>;
  let router: Router;
  let db: FakeDb;
  /** Relógio dos pedidos (`RIDE_CLOCK`); cada caminho escolhe quanto falta para a saída. */
  let rideNow: Date;
  let driver: MockAuthAccount;
  let passenger: MockAuthAccount;
  /** Requisições que o simulador não sabe responder e estouro de rodadas; falham o caminho. */
  let unexpected: string[];

  function tripRecord(id: string, origin: string, offeredSeats: number): Record<string, unknown> {
    return {
      id,
      driverId: 'user-ana',
      vehicleId: 'vehicle-ana',
      direction: 'to-campus',
      origin,
      destination: CAMPUS,
      departureAt: departure.toISOString(),
      offeredSeats,
      status: 'scheduled',
      route: [
        [-25.39, -51.46],
        [-25.37, -51.5],
      ],
    };
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideFakeSupabase(() => supabaseAccounts),
        { provide: RIDE_CLOCK, useValue: () => new Date(rideNow) },
      ],
      // O mapa do detalhe fica no placeholder: este caminho não depende do Leaflet.
      deferBlockBehavior: DeferBlockBehavior.Manual,
    }).compileComponents();

    localStorage.clear();
    sessionStorage.clear();
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    rideNow = new Date(departure.getTime() - 24 * 60 * 60 * 1000);
    unexpected = [];
    // Depois de todos os `afterEach`: a falha não impede o reset do TestBed para o teste seguinte.
    onTestFinished(() => failOnUnexpected());

    driver = await demoAccount({ id: 'auth-ana', email: 'ana@exemplo.com' });
    passenger = await demoAccount({
      id: 'auth-bia',
      email: 'passageiro@demo.boralautfpr.com.br',
    });
    supabaseAccounts = [supabaseAccountFor(driver), supabaseAccountFor(passenger)];
    db = {
      users: [
        {
          ...DEMO_USER,
          id: 'user-ana',
          firstName: 'Ana',
          lastName: 'Souza',
          authUserId: 'auth-ana',
        },
        {
          ...DEMO_USER,
          id: 'user-bia',
          firstName: 'Bia',
          lastName: 'Lima',
          authUserId: 'auth-bia',
        },
      ],
      places: [{ id: 'place-centro', name: 'Centro', lat: -25.39, lng: -51.46 }],
      trips: [tripRecord('trip-1', CENTRO, 3)],
      rideRequests: [],
      reservations: [],
    };

    // A busca já feita antes (US07 CA9): ao abrir "Caronas", ela roda de novo.
    TestBed.inject(TripSearchStore).lastSearch.set({
      placeId: 'place-centro',
      direction: 'to-campus',
      date: toLocalDateKey(departure),
      placeName: 'Centro',
    });
    fixture = TestBed.createComponent(App);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  /** Falha com a causa real se o simulador recusou alguma requisição ou estourou as rodadas. */
  function failOnUnexpected(): void {
    if (unexpected.length > 0) {
      throw new Error(unexpected.join('\n'));
    }
  }

  /**
   * Responde ao json-server simulado até não sobrar requisição aberta. O estouro de rodadas vai
   * para `unexpected`, pelo mesmo motivo das requisições recusadas em `answerFromDb`.
   */
  async function serve(): Promise<void> {
    for (let round = 0; round < 50; round++) {
      fixture.detectChanges();
      const answeredWhileWaiting = await stabilize();
      if (answerFromDb(httpMock, db, unexpected) === 0 && answeredWhileWaiting === 0) {
        fixture.detectChanges();
        return;
      }
    }
    unexpected.push('O app não parou de fazer requisições.');
  }

  /**
   * Espera o app estabilizar respondendo o que ele pedir no caminho: a navegação conta como
   * tarefa pendente e, com o resolver do detalhe (#36 CA6), só termina depois de a viagem chegar.
   * Devolve quantas requisições respondeu.
   */
  async function stabilize(): Promise<number> {
    let stable = false;
    const whenStable = fixture.whenStable().then(() => (stable = true));
    let answered = 0;
    while (!stable) {
      await Promise.race([whenStable, new Promise((resolve) => setTimeout(resolve))]);
      if (!stable) {
        answered += answerFromDb(httpMock, db, unexpected);
      }
    }
    return answered;
  }

  /**
   * Vai respondendo até a conferência passar (a entrada, por exemplo, calcula o resumo da senha).
   * A lista de inesperadas é conferida fora do `vi.waitFor`, e por último: a causa real vence a
   * mensagem da conferência.
   */
  async function until(check: () => void): Promise<void> {
    try {
      await vi.waitFor(async () => {
        await serve();
        check();
      });
      await serve();
    } finally {
      failOnUnexpected();
    }
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function text(element: Element | null | undefined): string {
    return element?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  function buttonIn(container: Element | null | undefined, label: string): HTMLButtonElement {
    const found = Array.from(container?.querySelectorAll('button') ?? []).find(
      (button) => text(button) === label,
    );
    if (!found) {
      throw new Error(`botão "${label}" não encontrado`);
    }
    return found;
  }

  function navLink(label: string): HTMLAnchorElement {
    const found = Array.from(root().querySelectorAll<HTMLAnchorElement>('header nav a')).find(
      (link) => text(link) === label,
    );
    if (!found) {
      throw new Error(`link "${label}" não encontrado no menu`);
    }
    return found;
  }

  function searchResult(origin: string): HTMLAnchorElement {
    const found = Array.from(root().querySelectorAll<HTMLAnchorElement>('a.trip-result-link')).find(
      (link) => text(link).includes(origin),
    );
    if (!found) {
      throw new Error(`viagem de ${origin} não encontrada na busca`);
    }
    return found;
  }

  /** Cartão de um pedido em "Pedidos recebidos" ou "Meus pedidos", achado pela origem da viagem. */
  function requestCard(list: 'Pedidos recebidos' | 'Meus pedidos', origin: string): HTMLElement {
    const section = Array.from(root().querySelectorAll('section.my-trips-section')).find(
      (candidate) => text(candidate.querySelector('h2')) === list,
    );
    const found = Array.from(section?.querySelectorAll<HTMLElement>('li.my-trips-card') ?? []).find(
      (card) => text(card).includes(origin),
    );
    if (!found) {
      throw new Error(`pedido de ${origin} não encontrado em "${list}"`);
    }
    return found;
  }

  function situation(list: 'Pedidos recebidos' | 'Meus pedidos', origin: string): string {
    return text(requestCard(list, origin).querySelector('.my-trips-situation'));
  }

  /** Valor de um item do detalhe da viagem ("Vagas", "Placa", "Cor"), ou `null` se não aparece. */
  function detail(term: string): string | null {
    const item = Array.from(root().querySelectorAll('.trip-detail-item')).find(
      (candidate) => text(candidate.querySelector('dt')) === term,
    );
    return item ? text(item.querySelector('dd')) : null;
  }

  /** Preenche a tela de entrada, toca em "Acessar plataforma" e espera chegar a `destination`. */
  async function signInOnScreen(account: MockAuthAccount, destination: string): Promise<void> {
    const email = root().querySelector<HTMLInputElement>('#sign-in-email');
    const password = root().querySelector<HTMLInputElement>('#sign-in-password');
    if (!email || !password) {
      throw new Error('tela de entrada não encontrada');
    }
    email.value = account.email;
    email.dispatchEvent(new Event('input'));
    password.value = DEMO_PASSWORD;
    password.dispatchEvent(new Event('input'));
    await serve();
    root().querySelector<HTMLFormElement>('form.sign-in-form')?.requestSubmit();
    await until(() => expect(router.url).toBe(destination));
  }

  async function signInFromMenu(account: MockAuthAccount): Promise<void> {
    navLink('Entrar').click();
    await until(() => expect(router.url).toBe('/auth/sign-in'));
    await signInOnScreen(account, '/trips');
  }

  async function signOut(): Promise<void> {
    buttonIn(root().querySelector('header'), 'Sair').click();
    await until(() => expect(navLink('Entrar')).toBeTruthy());
    expect(router.url).toBe('/trips');
  }

  async function openMyTrips(): Promise<void> {
    navLink('Minhas viagens').click();
    await until(() => expect(router.url).toBe('/my-trips'));
  }

  /** Abre "Caronas" pelo menu e espera a busca lembrada mostrar a viagem com as vagas dadas. */
  async function openSearch(origin: string, seats: string): Promise<void> {
    navLink('Caronas').click();
    await until(() => expect(text(searchResult(origin))).toContain(seats));
  }

  /** Da busca para o detalhe, toca em "Solicitar carona" e espera o "Pedido enviado". */
  async function requestRideFromSearch(origin: string, tripId: string): Promise<void> {
    searchResult(origin).click();
    await until(() => expect(router.url).toBe(`/trips/${tripId}`));
    await until(() =>
      expect(buttonIn(root().querySelector('main'), 'Solicitar carona').disabled).toBe(false),
    );
    buttonIn(root().querySelector('main'), 'Solicitar carona').click();
    await until(() =>
      expect(text(root().querySelector('main'))).toContain(
        'Pedido enviado. Acompanhe a resposta em Minhas viagens.',
      ),
    );
  }

  describe('o json-server simulado não engole requisições inesperadas', () => {
    it('should answer an unexpected method with 405 and fail the path with the real cause', async () => {
      let status: number | undefined;
      TestBed.inject(HttpClient)
        .delete('http://localhost:3000/trips/trip-1')
        .subscribe({ error: (error: HttpErrorResponse) => (status = error.status) });

      await expect(until(() => undefined)).rejects.toThrow(
        'DELETE http://localhost:3000/trips/trip-1 não é esperado neste caminho',
      );
      expect(status).toBe(405);
      expect(db['trips']).toHaveLength(1);
      unexpected.length = 0;
    });

    it('should fail the path when the app does not stop making requests', async () => {
      const http = TestBed.inject(HttpClient);
      let sent = 0;
      const poll = (): void => {
        sent++;
        if (sent <= 50) {
          http.get('http://localhost:3000/places').subscribe(() => poll());
        }
      };
      poll();

      await expect(until(() => undefined)).rejects.toThrow('O app não parou de fazer requisições.');
      unexpected.length = 0;
    });
  });

  it('should take a request from the trip detail to a confirmed reservation: seats drop in the search and the passenger sees "Confirmado" and the plate (CA1, CA3, CA10)', async () => {
    // Visitante abre a viagem pela busca e é levado à entrada ao pedir (CA11).
    await router.navigateByUrl('/trips');
    await until(() => expect(text(searchResult(CENTRO))).toContain('3 vagas disponíveis'));
    searchResult(CENTRO).click();
    await until(() => expect(router.url).toBe('/trips/trip-1'));
    buttonIn(root().querySelector('main'), 'Solicitar carona').click();
    await until(() => expect(router.url).toBe('/auth/sign-in?returnUrl=%2Ftrips%2Ftrip-1'));

    // O passageiro entra, volta para a viagem e pede a carona (CA1).
    await signInOnScreen(passenger, '/trips/trip-1');
    await until(() =>
      expect(buttonIn(root().querySelector('main'), 'Solicitar carona').disabled).toBe(false),
    );
    expect(detail('Placa')).toBeNull();
    buttonIn(root().querySelector('main'), 'Solicitar carona').click();
    await until(() =>
      expect(text(root().querySelector('main'))).toContain(
        'Pedido enviado. Acompanhe a resposta em Minhas viagens.',
      ),
    );
    expect(db['rideRequests']).toEqual([
      expect.objectContaining({ tripId: 'trip-1', passengerId: 'user-bia', status: 'pending' }),
    ]);
    expect(db['reservations']).toEqual([]);

    await openMyTrips();
    await until(() => expect(situation('Meus pedidos', CENTRO)).toBe('Pendente'));
    expect(text(requestCard('Meus pedidos', CENTRO))).toContain('Ana');
    await signOut();

    // O motorista entra: o pedido pendente não ocupa vaga (CA1, RN08).
    await signInFromMenu(driver);
    await until(() => expect(text(searchResult(CENTRO))).toContain('3 vagas disponíveis'));
    await openMyTrips();
    await until(() => expect(situation('Pedidos recebidos', CENTRO)).toBe('Pendente'));
    const received = requestCard('Pedidos recebidos', CENTRO);
    expect(text(received)).toContain('Bia');
    expect(text(received)).not.toContain('Lima');

    // Aceita com mais de 15 minutos: reserva confirmada (CA3).
    buttonIn(received, 'Aceitar').click();
    await until(() => expect(situation('Pedidos recebidos', CENTRO)).toBe('Confirmado'));
    expect(db['reservations']).toEqual([
      expect.objectContaining({
        tripId: 'trip-1',
        passengerId: 'user-bia',
        status: 'confirmed',
        attendanceConfirmedAt: null,
      }),
    ]);

    // As vagas caem uma unidade na busca (CA3, RN27).
    await openSearch(CENTRO, '2 vagas disponíveis');
    await signOut();

    // O passageiro volta: "Confirmado" em "Meus pedidos" e placa e cor no detalhe (CA10).
    await signInFromMenu(passenger);
    await openMyTrips();
    await until(() => expect(situation('Meus pedidos', CENTRO)).toBe('Confirmado'));
    await openSearch(CENTRO, '2 vagas disponíveis');
    searchResult(CENTRO).click();
    // Placa e cor vêm da tabela `vehicles` do Supabase (#36 CA4).
    await until(() => {
      const query = fakeDatabase().expectOne('vehicles', 'select');
      expect(query.filters).toEqual([{ column: 'id', value: 'vehicle-ana' }]);
      query.respond([{ license_plate: 'ABC1D23', color: 'Prata' }]);
    });
    await until(() => expect(detail('Placa')).toBe('ABC1D23'));
    expect(detail('Cor')).toBe('Prata');
    expect(detail('Vagas')).toBe('2 vagas disponíveis');
  });

  it('should hold a last-minute acceptance until the passenger confirms, then cancel the other request at the same time automatically (CA4, CA5)', async () => {
    db['trips'].push(tripRecord('trip-2', BATEL, 2));
    // Faltam 10 minutos para a saída das duas viagens (RN10).
    rideNow = new Date(departure.getTime() - 10 * 60 * 1000);

    // O passageiro pede as duas viagens do mesmo horário (CA2).
    await router.navigateByUrl('/trips');
    await serve();
    await signInFromMenu(passenger);
    await until(() => expect(text(searchResult(BATEL))).toContain('2 vagas disponíveis'));
    await requestRideFromSearch(CENTRO, 'trip-1');
    await openSearch(BATEL, '2 vagas disponíveis');
    await requestRideFromSearch(BATEL, 'trip-2');
    await signOut();

    // O motorista aceita na última hora: o pedido só aguarda a confirmação, sem vaga (CA4).
    await signInFromMenu(driver);
    await openMyTrips();
    await until(() => expect(situation('Pedidos recebidos', CENTRO)).toBe('Pendente'));
    buttonIn(requestCard('Pedidos recebidos', CENTRO), 'Aceitar').click();
    await until(() =>
      expect(situation('Pedidos recebidos', CENTRO)).toBe('Aguardando sua confirmação'),
    );
    expect(situation('Pedidos recebidos', BATEL)).toBe('Pendente');
    expect(db['reservations']).toEqual([]);
    await openSearch(CENTRO, '3 vagas disponíveis');
    await signOut();

    // O passageiro confirma: reserva com a presença confirmada e o outro pedido cancelado (CA4, CA5).
    await signInFromMenu(passenger);
    await openMyTrips();
    await until(() => expect(situation('Meus pedidos', CENTRO)).toBe('Aguardando sua confirmação'));
    expect(situation('Meus pedidos', BATEL)).toBe('Pendente');
    buttonIn(requestCard('Meus pedidos', CENTRO), 'Confirmar').click();
    await until(() => expect(situation('Meus pedidos', CENTRO)).toBe('Confirmado'));
    expect(situation('Meus pedidos', BATEL)).toBe('Cancelado automaticamente');
    expect(text(requestCard('Meus pedidos', BATEL))).toContain('Sem punição');
    expect(db['reservations']).toEqual([
      expect.objectContaining({
        tripId: 'trip-1',
        passengerId: 'user-bia',
        status: 'confirmed',
        attendanceConfirmedAt: rideNow.toISOString(),
      }),
    ]);

    // A vaga confirmada aparece na busca; a outra viagem continua com todas as vagas.
    await openSearch(CENTRO, '2 vagas disponíveis');
    expect(text(searchResult(BATEL))).toContain('2 vagas disponíveis');
  });
});
