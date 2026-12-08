import { Component, ErrorHandler } from '@angular/core';
import { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import { provideRouter, ResolveStart, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom, of, Subject, throwError } from 'rxjs';
import {
  PUBLISHED_MESSAGE,
  UNEXPECTED_TRIP_CANCEL_ERROR_MESSAGE,
  RIDE_REQUESTED_MESSAGE,
  TripDetailPage,
  UNEXPECTED_RIDE_REQUEST_ERROR_MESSAGE,
} from './trip-detail-page';
import { tripsRoutes } from '../trips.routes';
import { NotFoundPage } from '../../not-found/not-found-page';
import { TripSearchStore } from '../../../core/trips/trip-search.store';
import { AuthService } from '../../../core/auth/auth';
import { MockAuthAccount, User } from '../../../core/auth/auth.model';
import { MockAuthData } from '../../../core/auth/mock-auth-data';
import { SUPABASE_CLIENT } from '../../../core/auth/supabase-client';
import {
  fakeSupabaseOf,
  provideFakeSupabase,
  supabaseUser,
} from '../../../core/auth/testing/supabase-client.stub';
import { RideService } from '../../../core/rides/ride.service';
import { CancellationService } from '../../../core/rides/cancellation.service';
import {
  CancellationResult,
  CancellationServiceError,
} from '../../../core/rides/cancellation.model';

/*
 * O builder do Angular roda o Vitest com `isolate: false`: os arquivos de teste
 * compartilham o cache de módulos e o `TripRouteMap` fica ligado ao mock de
 * `leaflet` do primeiro arquivo que o carregar. Por isso este mock é único e
 * guardado em `globalThis` (mesma chave em trip-route-map.spec.ts e
 * trip-detail-page.spec.ts), para a ordem dos arquivos não mudar o resultado.
 */
const leafletMock = vi.hoisted(() => {
  const registry = globalThis as Record<symbol, unknown>;
  const key = Symbol.for('bora-la-utfpr/leaflet-mock');
  if (!registry[key]) {
    const mapInstance = { fitBounds: vi.fn(), remove: vi.fn() };
    const layer: { addTo: ReturnType<typeof vi.fn> } = { addTo: vi.fn(() => layer) };
    const line: { addTo: ReturnType<typeof vi.fn>; getBounds: ReturnType<typeof vi.fn> } = {
      addTo: vi.fn(() => line),
      getBounds: vi.fn(() => 'route-bounds'),
    };
    registry[key] = {
      mapInstance,
      layer,
      line,
      map: vi.fn(() => mapInstance),
      tileLayer: vi.fn(() => layer),
      polyline: vi.fn(() => line),
    };
  }
  return registry[key] as {
    mapInstance: { fitBounds: ReturnType<typeof vi.fn>; remove: ReturnType<typeof vi.fn> };
    layer: { addTo: ReturnType<typeof vi.fn> };
    line: { addTo: ReturnType<typeof vi.fn>; getBounds: ReturnType<typeof vi.fn> };
    map: ReturnType<typeof vi.fn>;
    tileLayer: ReturnType<typeof vi.fn>;
    polyline: ReturnType<typeof vi.fn>;
  };
});

vi.mock('leaflet', () => ({
  map: leafletMock.map,
  tileLayer: leafletMock.tileLayer,
  polyline: leafletMock.polyline,
}));

const MAP_WAITING_MESSAGE = 'Carregando o mapa do trajeto...';
const MAP_FAILED_MESSAGE =
  'Não foi possível carregar o mapa. As informações da viagem continuam disponíveis.';
const UNAVAILABLE_MESSAGE = 'Esta carona não está mais disponível.';
const SEARCH_FAILED_MESSAGE =
  'Não foi possível buscar as caronas agora. Verifique sua conexão e tente novamente.';
/** Textos da tabela "Mensagens exibidas" da spec da US08. */
const PENDING_EMAIL_REASON = 'Confirme seu e-mail para solicitar caronas.';
const BLOCKED_REASON =
  'Sua conta está suspensa até 20/01/2099 12:00. Enquanto isso, você só pode consultar viagens.';
const ALREADY_REQUESTED_MESSAGE = 'Você já tem um pedido ou reserva nesta viagem.';
const TRIP_FULL_MESSAGE = 'Não há mais vagas nesta viagem.';
const RIDE_FAILED_MESSAGE =
  'Não foi possível concluir agora. Verifique sua conexão e tente de novo.';
/** Textos da tabela "Mensagens exibidas" da spec da US11. */
const TRIP_CANCELLED_MESSAGE = 'Viagem cancelada. Os passageiros foram avisados.';
const INFRACTION_MESSAGE =
  'Como faltavam menos de 15 minutos para a saída, foi registrada uma infração.';
const INVALID_REASON_MESSAGE = 'Informe um motivo com pelo menos três palavras.';
const TRIP_DEPARTED_MESSAGE = 'Encerrado: a viagem já saiu.';
const ALREADY_CANCELLED_MESSAGE = 'Este compromisso já foi cancelado.';

/** Tela de entrada de mentira: só o endereço importa aqui. */
@Component({ template: '' })
class SignInStub {}

const PASSWORD = 'demo1234';

/** Conta e perfil da pessoa que entra nos testes; o `AuthService` é o de verdade. */
let account: MockAuthAccount;
let user: User;

function localIso(year: number, monthIndex: number, day: number, hour: number, minute = 0): string {
  return new Date(year, monthIndex, day, hour, minute).toISOString();
}

const TRIP_RECORD = {
  id: 'trip-1',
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
  departureAt: localIso(2099, 0, 15, 7, 30),
  offeredSeats: 3,
  status: 'scheduled',
};

describe('TripDetailPage', () => {
  let httpMock: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2099, 0, 15, 6, 0));
    account = {
      id: 'auth-1',
      email: 'bia@exemplo.com',
      emailConfirmedAt: '2099-01-01T10:00:00.000Z',
      confirmationLinks: [],
      lastMessage: null,
      registrationId: 'registration-1',
      blockedUntil: null,
    };
    user = {
      id: 'user-1',
      firstName: 'Bia',
      lastName: 'Lima',
      authUserId: account.id,
      recoveryStreak: 0,
      infractionCount: 0,
      blockCount: 0,
    };

    TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [
        provideRouter(
          [
            { path: 'trips', children: tripsRoutes },
            { path: 'auth/sign-in', component: SignInStub },
            { path: 'not-found', component: NotFoundPage },
          ],
          withComponentInputBinding(),
        ),
        provideHttpClient(),
        provideHttpClientTesting(),
        // Só o Supabase e os dados simulados são dublê: o AuthService decide sessão e permissões.
        // A conta do Supabase é lida na hora de entrar, já com as mudanças do teste.
        provideFakeSupabase(() => [
          {
            user: supabaseUser({
              id: account.id,
              email: account.email,
              email_confirmed_at: account.emailConfirmedAt ?? undefined,
            }),
            password: PASSWORD,
          },
        ]),
        {
          provide: MockAuthData,
          useValue: { findUserByAuthUserId: vi.fn(() => of(user)) },
        },
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
    localStorage.clear();
    sessionStorage.clear();
  });

  /** Consulta das reservas confirmadas que o detalhe faz depois de `/trips/<id>`: nenhuma. */
  function answerNoConfirmedReservations(): void {
    httpMock
      .expectOne('http://localhost:3000/reservations?tripId=trip-1&status=confirmed')
      .flush([]);
  }

  /** Navegação em andamento: o resolver segura a tela até a viagem chegar (#36 CA6). */
  let navigation: Promise<unknown> = Promise.resolve();

  /**
   * Começa a abrir `url` e espera o resolver pedir a viagem; o teste responde as consultas e
   * `settle()` espera a navegação terminar.
   */
  async function startNavigation(url: string, state?: Record<string, unknown>): Promise<void> {
    const router = TestBed.inject(Router);
    const resolving = new Promise<void>((resolve) => {
      const subscription = router.events.subscribe((event) => {
        if (event instanceof ResolveStart) {
          subscription.unsubscribe();
          resolve();
        }
      });
    });
    navigation = router.navigateByUrl(url, { state });
    await resolving;
  }

  async function openTrip(): Promise<void> {
    await startNavigation('/trips/trip-1');
  }

  async function settle(): Promise<HTMLElement> {
    await navigation;
    harness.detectChanges();
    await harness.fixture.whenStable();
    return harness.routeNativeElement as HTMLElement;
  }

  const API = 'http://localhost:3000';

  /** Entra com a conta do teste; `changes` muda e-mail, bloqueio ou o perfil antes. */
  async function signIn(
    changes: { account?: Partial<MockAuthAccount>; user?: Partial<User> } = {},
  ): Promise<void> {
    Object.assign(account, changes.account);
    Object.assign(user, changes.user);
    const authService = TestBed.inject(AuthService);
    await firstValueFrom(
      authService.signIn({
        email: account.email,
        password: PASSWORD,
        rememberMe: false,
      }),
    );
    if (account.blockedUntil) {
      // O bloqueio (RN18) ainda não tem fonte real: para contas do Supabase ele vem vazio
      // (TODO #14). Para provar o botão da conta bloqueada, o teste o põe na conta conectada.
      const blockedUntil = account.blockedUntil;
      authService.currentAccount.update((current) => current && { ...current, blockedUntil });
    }
  }

  /** Reserva confirmada de `passengerId` na viagem do teste, como gravada no json-server. */
  function confirmedReservation(passengerId: string, index = 0): Record<string, unknown> {
    return {
      id: `reservation-${index}`,
      rideRequestId: `request-${index}`,
      tripId: 'trip-1',
      passengerId,
      confirmedAt: localIso(2099, 0, 14, 10, 0),
      status: 'confirmed',
      attendanceConfirmedAt: null,
      participated: null,
    };
  }

  /** Consulta da reserva confirmada da pessoa da sessão, para placa e cor (CA10). */
  function confirmedVehicleUrl(): string {
    return `${API}/reservations?tripId=trip-1&passengerId=${user.id}&status=confirmed`;
  }

  function findButton(root: HTMLElement, text: string): HTMLButtonElement | undefined {
    return Array.from(root.querySelectorAll('button')).find((button) =>
      button.textContent?.includes(text),
    );
  }

  describe('success message after publishing (US05)', () => {
    it('should show "Viagem publicada!" when the person arrives from publishing the trip', async () => {
      await startNavigation('/trips/trip-1', { published: true });
      httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
      answerNoConfirmedReservations();
      const root = await settle();

      const status = Array.from(root.querySelectorAll('[role="status"]')).find((element) =>
        element.textContent?.includes(PUBLISHED_MESSAGE),
      );
      expect(status).toBeTruthy();
      expect(root.textContent).toContain('Centro, Guarapuava');
      expect(PUBLISHED_MESSAGE).toBe('Viagem publicada!');
    });

    it('should not show the success message when the detail is opened from the search', async () => {
      await openTrip();
      httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
      answerNoConfirmedReservations();
      const root = await settle();

      expect(root.textContent).toContain('Centro, Guarapuava');
      expect(root.textContent).not.toContain(PUBLISHED_MESSAGE);
    });
  });

  it('should receive the tripId from the URL through the input() (ID16, ID17)', async () => {
    await openTrip();
    httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
    answerNoConfirmedReservations();
    await settle();

    expect(harness.routeDebugElement?.componentInstance).toBeInstanceOf(TripDetailPage);
    expect((harness.routeDebugElement?.componentInstance as TripDetailPage).tripId()).toBe(
      'trip-1',
    );
  });

  it('should show the trip fetched by the resolver without fetching it again (#36 CA6)', async () => {
    await openTrip();
    httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
    answerNoConfirmedReservations();
    const root = await settle();
    await settle();

    expect(root.textContent).toContain('Centro, Guarapuava');
    httpMock.expectNone('http://localhost:3000/trips/trip-1');
    httpMock.expectNone('http://localhost:3000/reservations?tripId=trip-1&status=confirmed');
  });

  it('should show origin, destination, date, departure time and available seats, without plate or color (CA4)', async () => {
    await openTrip();
    httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
    answerNoConfirmedReservations();
    const root = await settle();

    const text = root.textContent ?? '';
    expect(text).toContain('Centro, Guarapuava');
    expect(text).toContain('UTFPR Campus Guarapuava');
    expect(text).toContain('15/01/2099');
    expect(text).toContain('07:30');
    expect(text).toContain('3 vagas disponíveis');
    expect(text).not.toContain('XYZ9K88');
    expect(text).not.toContain('Branco');
    expect(text).not.toContain(UNAVAILABLE_MESSAGE);
    expect(root.querySelector('[role="alert"]')).toBeNull();
  });

  it('should show the unavailable message with a link back to the search for a cancelled trip (CA5)', async () => {
    await openTrip();
    // O resolver entrega `null` para a viagem indisponível; a tela consulta e mostra o aviso.
    httpMock
      .expectOne('http://localhost:3000/trips/trip-1')
      .flush({ ...TRIP_RECORD, status: 'cancelled' });
    await settle();
    httpMock
      .expectOne('http://localhost:3000/trips/trip-1')
      .flush({ ...TRIP_RECORD, status: 'cancelled' });
    const root = await settle();

    expect(root.textContent).toContain(UNAVAILABLE_MESSAGE);
    expect(root.textContent).not.toContain('Centro, Guarapuava');
    expect(findButton(root, 'Tentar novamente')).toBeUndefined();
    const back = Array.from(root.querySelectorAll('a')).find((link) =>
      link.textContent?.includes('Voltar para a busca'),
    ) as HTMLAnchorElement;
    expect(back).toBeTruthy();
    expect(back.getAttribute('href')).toBe('/trips');
  });

  it('should show the "Página não encontrada" page, keeping the typed URL, when the trip does not exist (#36 CA7)', async () => {
    const location = TestBed.inject(Location);
    // A pessoa digitou o endereço: ele já está na barra quando a navegação começa.
    location.go('/trips/trip-1');
    await openTrip();
    httpMock
      .expectOne('http://localhost:3000/trips/trip-1')
      .flush('Not Found', { status: 404, statusText: 'Not Found' });
    const root = await settle();

    expect(harness.routeDebugElement?.componentInstance).toBeInstanceOf(NotFoundPage);
    expect(root.textContent).toContain('Página não encontrada');
    // O endereço digitado fica na barra (a 404 entra sem trocar o endereço).
    expect(location.path()).toBe('/trips/trip-1');
  });

  it('should show the unavailable message when the trip disappears before "Tentar novamente" (CA5)', async () => {
    await openTrip();
    httpMock.expectOne('http://localhost:3000/trips/trip-1').error(new ProgressEvent('error'));
    await settle();
    httpMock.expectOne('http://localhost:3000/trips/trip-1').error(new ProgressEvent('error'));
    const root = await settle();

    findButton(root, 'Tentar novamente')?.click();
    await settle();
    httpMock
      .expectOne('http://localhost:3000/trips/trip-1')
      .flush('Not Found', { status: 404, statusText: 'Not Found' });
    await settle();

    expect(root.textContent).toContain(UNAVAILABLE_MESSAGE);
    expect(root.textContent).not.toContain(SEARCH_FAILED_MESSAGE);
    expect(findButton(root, 'Tentar novamente')).toBeUndefined();
  });

  it('should show the failure message with "Tentar novamente" that loads the trip again (CA7)', async () => {
    await openTrip();
    // O resolver entrega `null` na falha de rede; a tela consulta de novo e mostra o aviso.
    httpMock.expectOne('http://localhost:3000/trips/trip-1').error(new ProgressEvent('error'));
    await settle();
    httpMock.expectOne('http://localhost:3000/trips/trip-1').error(new ProgressEvent('error'));
    const root = await settle();

    const alert = root.querySelector('[role="alert"]') as HTMLElement;
    expect(alert).toBeTruthy();
    expect(alert.textContent).toContain(SEARCH_FAILED_MESSAGE);
    expect(root.textContent).not.toContain(UNAVAILABLE_MESSAGE);

    const retry = findButton(root, 'Tentar novamente') as HTMLButtonElement;
    expect(retry).toBeTruthy();
    retry.click();
    await settle();

    httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
    answerNoConfirmedReservations();
    await settle();

    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(root.textContent).toContain('Centro, Guarapuava');
  });

  it('should go back to /trips with the results of the search kept in the store (CA9)', async () => {
    TestBed.inject(TripSearchStore).lastSearch.set({
      placeId: 'place-centro',
      direction: 'to-campus',
      date: '2099-01-15',
    });
    await openTrip();
    httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
    answerNoConfirmedReservations();
    const detail = await settle();

    const back = Array.from(detail.querySelectorAll('a')).find((link) =>
      link.textContent?.includes('Voltar para a busca'),
    ) as HTMLAnchorElement;
    back.click();
    await settle();
    expect(TestBed.inject(Router).url).toBe('/trips');

    httpMock
      .expectOne('http://localhost:3000/places')
      .flush([{ id: 'place-centro', name: 'Centro', lat: -25.3935, lng: -51.4562 }]);
    httpMock
      .expectOne('http://localhost:3000/places/place-centro')
      .flush({ id: 'place-centro', name: 'Centro', lat: -25.3935, lng: -51.4562 });
    httpMock.expectOne('http://localhost:3000/trips?direction=to-campus').flush([TRIP_RECORD]);
    httpMock
      .expectOne('http://localhost:3000/reservations?tripId:in=trip-1&status=confirmed')
      .flush([]);
    const search = await settle();

    const results = search.querySelectorAll('.trip-result');
    expect(results.length).toBe(1);
    expect(results[0].textContent).toContain('Centro, Guarapuava');
    expect((search.querySelector('#trip-search-date') as HTMLInputElement).value).toBe(
      '2099-01-15',
    );
  });

  function backLink(root: HTMLElement): HTMLAnchorElement | undefined {
    return Array.from(root.querySelectorAll('a')).find((link) =>
      link.textContent?.includes('Voltar para a busca'),
    );
  }

  it('should name the remembered place in the link back to the search, read from the store (ID15)', async () => {
    TestBed.inject(TripSearchStore).lastSearch.set({
      placeId: 'place-centro',
      direction: 'to-campus',
      date: '2099-01-15',
      placeName: 'Centro',
    });
    await openTrip();
    httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
    answerNoConfirmedReservations();
    const root = await settle();

    const back = backLink(root) as HTMLAnchorElement;
    expect(back.textContent?.trim()).toBe('Voltar para a busca em Centro');
    expect(back.getAttribute('href')).toBe('/trips');
  });

  it('should keep the plain "Voltar para a busca" link when there is no remembered search', async () => {
    await openTrip();
    httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
    answerNoConfirmedReservations();
    const root = await settle();

    const back = backLink(root) as HTMLAnchorElement;
    expect(back.textContent?.trim()).toBe('Voltar para a busca');
    expect(back.getAttribute('href')).toBe('/trips');
  });

  it('should keep the plain link when the remembered search has no place name (old saved value)', async () => {
    TestBed.inject(TripSearchStore).lastSearch.set({
      placeId: 'place-centro',
      direction: 'to-campus',
      date: '2099-01-15',
    });
    await openTrip();
    httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
    answerNoConfirmedReservations();
    const root = await settle();

    expect(backLink(root)?.textContent?.trim()).toBe('Voltar para a busca');
  });

  describe('route map loaded on demand (CA10)', () => {
    async function openLoadedTrip(): Promise<HTMLElement> {
      await openTrip();
      httpMock.expectOne('http://localhost:3000/trips/trip-1').flush(TRIP_RECORD);
      answerNoConfirmedReservations();
      return settle();
    }

    function expectTripInfoVisible(root: HTMLElement): void {
      const text = root.textContent ?? '';
      expect(text).toContain('Centro, Guarapuava');
      expect(text).toContain('UTFPR Campus Guarapuava');
      expect(text).toContain('07:30');
      expect(text).toContain('3 vagas disponíveis');
    }

    it('should show the waiting text before the map is loaded, with the trip info visible', async () => {
      const root = await openLoadedTrip();

      expect(root.textContent).toContain(MAP_WAITING_MESSAGE);
      expect(root.querySelector('app-trip-route-map')).toBeNull();
      expectTripInfoVisible(root);
    });

    it('should show the waiting text while the map is loading, with the trip info visible', async () => {
      const root = await openLoadedTrip();
      const [mapBlock] = await harness.fixture.getDeferBlocks();

      await mapBlock.render(DeferBlockState.Loading);

      expect(root.textContent).toContain(MAP_WAITING_MESSAGE);
      expect(root.querySelector('app-trip-route-map')).toBeNull();
      expectTripInfoVisible(root);
    });

    it('should show the route map once the deferred block is released, with the trip info visible', async () => {
      const root = await openLoadedTrip();
      const [mapBlock] = await harness.fixture.getDeferBlocks();

      await mapBlock.render(DeferBlockState.Complete);

      expect(root.querySelector('app-trip-route-map')).toBeTruthy();
      expect(root.textContent).not.toContain(MAP_WAITING_MESSAGE);
      expect(root.textContent).not.toContain(MAP_FAILED_MESSAGE);
      expectTripInfoVisible(root);
    });

    it('should show the map unavailable message when the map fails to load, with the trip info visible', async () => {
      const root = await openLoadedTrip();
      const [mapBlock] = await harness.fixture.getDeferBlocks();

      await mapBlock.render(DeferBlockState.Error);

      expect(root.textContent).toContain(MAP_FAILED_MESSAGE);
      expect(root.querySelector('app-trip-route-map')).toBeNull();
      expectTripInfoVisible(root);
    });
  });
  describe('"Solicitar carona" (US08 CA1, CA9, CA11, CA12)', () => {
    /** Abre o detalhe com a viagem do teste e `confirmed` reservas confirmadas. */
    async function openLoadedTrip(confirmed = 0): Promise<HTMLElement> {
      await openTrip();
      httpMock.expectOne(`${API}/trips/trip-1`).flush(TRIP_RECORD);
      httpMock
        .expectOne(`${API}/reservations?tripId=trip-1&status=confirmed`)
        .flush(
          Array.from({ length: confirmed }, (_, index) =>
            confirmedReservation(`user-passenger-${index}`, index),
          ),
        );
      const root = await settle();
      // Quem entrou e não é o motorista também consulta placa e cor (CA10): aqui não tem reserva.
      if (TestBed.inject(AuthService).isSignedIn() && user.id !== TRIP_RECORD.driverId) {
        httpMock.expectOne(confirmedVehicleUrl()).flush([]);
        return settle();
      }
      return root;
    }

    function requestButton(root: HTMLElement): HTMLButtonElement | undefined {
      return findButton(root, 'Solicitar carona');
    }

    /** Conferências do `RideService` antes de gravar: a viagem, os pedidos e as reservas da pessoa. */
    function answerRideChecks(requests: unknown[] = []): void {
      httpMock.expectOne(`${API}/trips/trip-1`).flush(TRIP_RECORD);
      httpMock
        .expectOne(`${API}/rideRequests?tripId=trip-1&passengerId=${user.id}`)
        .flush(requests);
      httpMock
        .expectOne(`${API}/reservations?tripId=trip-1&passengerId=${user.id}&status=confirmed`)
        .flush([]);
    }

    function answerCreatedRequest(): void {
      const post = httpMock.expectOne({ method: 'POST', url: `${API}/rideRequests` });
      post.flush({ id: 'request-new', ...post.request.body });
    }

    it('should send the request and say "Pedido enviado…", without changing the seats (CA1)', async () => {
      await signIn();
      const root = await openLoadedTrip();

      const button = requestButton(root) as HTMLButtonElement;
      expect(button).toBeTruthy();
      expect(button.disabled).toBe(false);
      button.click();
      await settle();

      answerRideChecks();
      const post = httpMock.expectOne({ method: 'POST', url: `${API}/rideRequests` });
      expect(post.request.body).toEqual(
        expect.objectContaining({ tripId: 'trip-1', passengerId: user.id, status: 'pending' }),
      );
      post.flush({ id: 'request-new', ...post.request.body });
      await settle();

      const status = Array.from(root.querySelectorAll('[role="status"]')).find((element) =>
        element.textContent?.includes(RIDE_REQUESTED_MESSAGE),
      );
      expect(status).toBeTruthy();
      expect(RIDE_REQUESTED_MESSAGE).toBe(
        'Pedido enviado. Acompanhe a resposta em Minhas viagens.',
      );
      expect(root.textContent).toContain('3 vagas disponíveis');
      expect(root.textContent).not.toContain(RIDE_FAILED_MESSAGE);
    });

    it('should disable the button while the request is being sent (CA12)', async () => {
      await signIn();
      const root = await openLoadedTrip();

      requestButton(root)?.click();
      await settle();

      expect(requestButton(root)?.disabled).toBe(true);
      requestButton(root)?.click();
      await settle();
      // Um clique a mais durante o envio não começa outro pedido.
      answerRideChecks();
      answerCreatedRequest();
    });

    it('should take a visitor to /auth/sign-in with the trip as returnUrl, without requesting (CA11)', async () => {
      const root = await openLoadedTrip();

      const button = requestButton(root) as HTMLButtonElement;
      expect(button.disabled).toBe(false);
      button.click();
      await settle();

      const router = TestBed.inject(Router);
      const url = router.parseUrl(router.url);
      expect(url.root.children['primary']?.segments.map((segment) => segment.path)).toEqual([
        'auth',
        'sign-in',
      ]);
      expect(url.queryParams).toEqual({ returnUrl: '/trips/trip-1' });
      httpMock.expectNone(`${API}/rideRequests`);
    });

    it.each([
      ['pending e-mail', { emailConfirmedAt: null }, PENDING_EMAIL_REASON],
      [
        'blocked account',
        { blockedUntil: new Date(2099, 0, 20, 12, 0).toISOString() },
        BLOCKED_REASON,
      ],
    ])(
      'should show the button disabled with the reason for a %s (CA11, RN03)',
      async (_label, changes, reason) => {
        await signIn({ account: changes });
        const root = await openLoadedTrip();

        const button = requestButton(root) as HTMLButtonElement;
        expect(button).toBeTruthy();
        expect(button.disabled).toBe(true);
        expect(root.textContent).toContain(reason);
      },
    );

    it('should not show the button to the driver of the trip (CA11)', async () => {
      await signIn({ user: { id: TRIP_RECORD.driverId } });
      const root = await openLoadedTrip();

      expect(root.textContent).toContain('Centro, Guarapuava');
      expect(requestButton(root)).toBeUndefined();
    });

    it('should show the button disabled with "Não há mais vagas nesta viagem." on a full trip', async () => {
      await signIn();
      const root = await openLoadedTrip(3);

      expect(root.textContent).toContain('0 vagas disponíveis');
      const button = requestButton(root) as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      expect(root.textContent).toContain(TRIP_FULL_MESSAGE);
    });

    it('should say the person already has a request or reservation, without creating another (CA9)', async () => {
      await signIn();
      const root = await openLoadedTrip();

      requestButton(root)?.click();
      await settle();
      answerRideChecks([
        {
          id: 'request-old',
          tripId: 'trip-1',
          passengerId: user.id,
          status: 'pending',
          requestedAt: localIso(2099, 0, 14, 10, 0),
          decidedAt: null,
        },
      ]);
      await settle();

      httpMock.expectNone({ method: 'POST', url: `${API}/rideRequests` });
      const alert = root.querySelector('[role="alert"]') as HTMLElement;
      expect(alert?.textContent).toContain(ALREADY_REQUESTED_MESSAGE);
      expect(root.textContent).not.toContain(RIDE_REQUESTED_MESSAGE);
    });

    it('should tell about a failure and let the person try again (CA12)', async () => {
      await signIn();
      const root = await openLoadedTrip();

      requestButton(root)?.click();
      await settle();
      httpMock.expectOne(`${API}/trips/trip-1`).error(new ProgressEvent('error'));
      await settle();

      const alert = root.querySelector('[role="alert"]') as HTMLElement;
      expect(alert?.textContent).toContain(RIDE_FAILED_MESSAGE);
      expect(root.textContent).toContain('3 vagas disponíveis');
      const button = requestButton(root) as HTMLButtonElement;
      expect(button.disabled).toBe(false);

      button.click();
      await settle();
      answerRideChecks();
      answerCreatedRequest();
      await settle();

      expect(root.textContent).not.toContain(RIDE_FAILED_MESSAGE);
      expect(root.textContent).toContain(RIDE_REQUESTED_MESSAGE);
    });

    it('should send an internal defect to the ErrorHandler with a generic message, not as a connection problem', async () => {
      await signIn();
      const defect = new Error('defeito interno');
      vi.spyOn(TestBed.inject(RideService), 'requestRide').mockReturnValue(
        throwError(() => defect),
      );
      const handleError = vi.spyOn(TestBed.inject(ErrorHandler), 'handleError');
      handleError.mockImplementation(() => undefined);
      const root = await openLoadedTrip();

      requestButton(root)?.click();
      await settle();

      expect(handleError).toHaveBeenCalledWith(defect);
      const alert = root.querySelector('[role="alert"]') as HTMLElement;
      expect(alert?.textContent).toContain(UNEXPECTED_RIDE_REQUEST_ERROR_MESSAGE);
      expect(alert?.textContent).not.toContain(RIDE_FAILED_MESSAGE);
      expect(requestButton(root)?.disabled).toBe(false);
    });
  });

  describe('"Cancelar viagem" (US11 CA3 a CA7, CA10, CA11)', () => {
    const REASON = 'Carro quebrou na estrada';
    let cancelTrip: ReturnType<typeof vi.fn<CancellationService['cancelTrip']>>;

    beforeEach(() => {
      cancelTrip = vi.fn<CancellationService['cancelTrip']>(() =>
        of({ infractionRecorded: false }),
      );
      vi.spyOn(TestBed.inject(CancellationService), 'cancelTrip').mockImplementation(cancelTrip);
    });

    /** Abre o detalhe da viagem; `record` muda a viagem do teste (ex.: programação). */
    async function openLoadedTrip(record: Record<string, unknown> = {}): Promise<HTMLElement> {
      await openTrip();
      httpMock.expectOne(`${API}/trips/trip-1`).flush({ ...TRIP_RECORD, ...record });
      answerNoConfirmedReservations();
      const root = await settle();
      if (TestBed.inject(AuthService).isSignedIn() && user.id !== TRIP_RECORD.driverId) {
        httpMock.expectOne(confirmedVehicleUrl()).flush([]);
        return settle();
      }
      return root;
    }

    async function signInAsDriver(): Promise<void> {
      await signIn({ user: { id: TRIP_RECORD.driverId } });
    }

    function cancelButton(root: HTMLElement): HTMLButtonElement | undefined {
      return findButton(root, 'Cancelar viagem');
    }

    function dialog(root: HTMLElement): HTMLElement | null {
      return root.querySelector<HTMLElement>('[role="dialog"]');
    }

    function statusText(root: HTMLElement, text: string): string | undefined {
      return Array.from(root.querySelectorAll('[role="status"]'))
        .map((element) => element.textContent?.replace(/\s+/g, ' ').trim() ?? '')
        .find((content) => content.includes(text));
    }

    function alertText(root: HTMLElement): string {
      return Array.from(root.querySelectorAll('[role="alert"]'))
        .map((element) => element.textContent ?? '')
        .join(' ');
    }

    /** Abre a caixa do motivo, escreve o motivo, marca "Apenas hoje" se pedido e confirma. */
    async function cancelWith(root: HTMLElement, reason: string, onlyToday = false): Promise<void> {
      cancelButton(root)?.click();
      await settle();
      const box = dialog(root);
      expect(box).toBeTruthy();
      const field = box!.querySelector<HTMLTextAreaElement>('textarea')!;
      field.value = reason;
      field.dispatchEvent(new Event('input'));
      field.dispatchEvent(new Event('blur'));
      await settle();
      if (onlyToday) {
        box!.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
        await settle();
      }
      findButton(box!, 'Confirmar cancelamento')?.click();
      await settle();
    }

    /** Depois do cancelamento a página recarrega a viagem, que agora está cancelada. */
    async function answerCancelledTrip(): Promise<HTMLElement> {
      httpMock.expectOne(`${API}/trips/trip-1`).flush({ ...TRIP_RECORD, status: 'cancelled' });
      return settle();
    }

    it('should offer "Cancelar viagem" only to the driver of the trip', async () => {
      await signInAsDriver();
      const root = await openLoadedTrip();

      expect(cancelButton(root)?.disabled).toBe(false);
      expect(dialog(root)).toBeNull();
    });

    it('should not offer "Cancelar viagem" to another person', async () => {
      await signIn();
      const root = await openLoadedTrip();

      expect(root.textContent).toContain('Centro, Guarapuava');
      expect(cancelButton(root)).toBeUndefined();
    });

    it('should not offer "Cancelar viagem" to a visitor', async () => {
      const root = await openLoadedTrip();

      expect(root.textContent).toContain('Centro, Guarapuava');
      expect(cancelButton(root)).toBeUndefined();
    });

    it('should cancel a one-off trip without "Apenas hoje" and say the passengers were told (CA3)', async () => {
      await signInAsDriver();
      const root = await openLoadedTrip();

      cancelButton(root)?.click();
      await settle();
      expect(dialog(root)?.textContent).not.toContain('Apenas hoje');
      findButton(dialog(root)!, 'Voltar')?.click();
      await settle();

      await cancelWith(root, REASON);

      expect(cancelTrip).toHaveBeenCalledWith('trip-1', REASON, false);
      expect(dialog(root)).toBeNull();
      await answerCancelledTrip();
      expect(statusText(root, TRIP_CANCELLED_MESSAGE)).toBe(TRIP_CANCELLED_MESSAGE);
      expect(cancelButton(root)).toBeUndefined();
    });

    it.each([
      ['only this occurrence', true],
      ['this occurrence and the next ones', false],
    ])(
      'should offer "Apenas hoje" on a recurring trip and cancel %s (CA4, CA5)',
      async (_label, onlyToday) => {
        await signInAsDriver();
        const root = await openLoadedTrip({ recurringScheduleId: 'schedule-1' });

        await cancelWith(root, REASON, onlyToday);

        expect(cancelTrip).toHaveBeenCalledWith('trip-1', REASON, onlyToday);
        await answerCancelledTrip();
        expect(statusText(root, TRIP_CANCELLED_MESSAGE)).toBe(TRIP_CANCELLED_MESSAGE);
      },
    );

    it('should offer "Apenas hoje" in the box of a recurring trip', async () => {
      await signInAsDriver();
      const root = await openLoadedTrip({ recurringScheduleId: 'schedule-1' });

      cancelButton(root)?.click();
      await settle();

      expect(dialog(root)?.textContent).toContain('Apenas hoje');
    });

    it('should add the infraction warning to the message of a late cancellation (CA7)', async () => {
      await signInAsDriver();
      cancelTrip.mockReturnValue(of({ infractionRecorded: true }));
      const root = await openLoadedTrip();

      await cancelWith(root, REASON);
      await answerCancelledTrip();

      expect(statusText(root, TRIP_CANCELLED_MESSAGE)).toBe(
        `${TRIP_CANCELLED_MESSAGE} ${INFRACTION_MESSAGE}`,
      );
    });

    it('should not cancel with a reason shorter than three words and show the message in the box (CA6)', async () => {
      await signInAsDriver();
      const root = await openLoadedTrip();

      await cancelWith(root, 'não vou');

      expect(cancelTrip).not.toHaveBeenCalled();
      expect(dialog(root)?.textContent).toContain(INVALID_REASON_MESSAGE);
    });

    it.each([
      ['ALREADY_CANCELLED', ALREADY_CANCELLED_MESSAGE],
      ['TRIP_DEPARTED', TRIP_DEPARTED_MESSAGE],
    ] as const)(
      'should show "%s" when cancelling is barred and load the trip again (CA11)',
      async (code, message) => {
        await signInAsDriver();
        cancelTrip.mockReturnValue(
          throwError(() => ({ code, message }) satisfies CancellationServiceError),
        );
        const root = await openLoadedTrip();

        await cancelWith(root, REASON);
        await answerCancelledTrip();

        expect(alertText(root)).toContain(message);
        expect(root.textContent).toContain(UNAVAILABLE_MESSAGE);
        expect(statusText(root, TRIP_CANCELLED_MESSAGE)).toBeUndefined();
        expect(cancelButton(root)).toBeUndefined();
      },
    );

    it('should disable "Cancelar viagem" while the cancellation is being sent (CA10)', async () => {
      await signInAsDriver();
      cancelTrip.mockReturnValue(new Subject<CancellationResult>());
      const root = await openLoadedTrip();

      await cancelWith(root, REASON);

      expect(cancelButton(root)?.disabled).toBe(true);
      cancelButton(root)?.click();
      await settle();
      expect(dialog(root)).toBeNull();
      expect(cancelTrip).toHaveBeenCalledTimes(1);
    });

    it('should tell about a connection failure, keep the trip and let the driver try again (CA10)', async () => {
      await signInAsDriver();
      cancelTrip.mockReturnValueOnce(
        throwError(
          () =>
            ({
              code: 'RIDE_FAILED',
              message: RIDE_FAILED_MESSAGE,
            }) satisfies CancellationServiceError,
        ),
      );
      const root = await openLoadedTrip();

      await cancelWith(root, REASON);

      httpMock.expectNone(`${API}/trips/trip-1`);
      expect(alertText(root)).toContain(RIDE_FAILED_MESSAGE);
      expect(root.textContent).toContain('3 vagas disponíveis');
      expect(cancelButton(root)?.disabled).toBe(false);

      await cancelWith(root, REASON);
      await answerCancelledTrip();

      expect(cancelTrip).toHaveBeenCalledTimes(2);
      expect(alertText(root)).not.toContain(RIDE_FAILED_MESSAGE);
      expect(statusText(root, TRIP_CANCELLED_MESSAGE)).toBe(TRIP_CANCELLED_MESSAGE);
    });

    it('should send an internal defect to the ErrorHandler with a generic message, not as a connection problem', async () => {
      await signInAsDriver();
      const defect = new TypeError('defeito');
      cancelTrip.mockReturnValue(throwError(() => defect));
      const handleError = vi.spyOn(TestBed.inject(ErrorHandler), 'handleError');
      handleError.mockImplementation(() => undefined);
      const root = await openLoadedTrip();

      await cancelWith(root, REASON);

      expect(handleError).toHaveBeenCalledWith(defect);
      expect(alertText(root)).toContain(UNEXPECTED_TRIP_CANCEL_ERROR_MESSAGE);
      expect(alertText(root)).not.toContain(RIDE_FAILED_MESSAGE);
      expect(cancelButton(root)?.disabled).toBe(false);
    });
  });

  describe('plate and color for the confirmed passenger (US08 CA10)', () => {
    /** A linha da tabela `vehicles` do Supabase com as colunas pedidas (#36 CA4). */
    const VEHICLE_ROW = { license_plate: 'XYZ9K88', color: 'Branco' };

    /** Responde à leitura de placa e cor no Supabase de mentira e deixa a resposta chegar. */
    async function answerVehicle(row: Record<string, unknown> = VEHICLE_ROW): Promise<void> {
      const query = fakeSupabaseOf(TestBed.inject(SUPABASE_CLIENT)).database.expectOne(
        'vehicles',
        'select',
      );
      expect(query.filters).toEqual([{ column: 'id', value: 'vehicle-other-user' }]);
      query.respond([row]);
      await new Promise((resolve) => setTimeout(resolve));
    }

    /** Abre o detalhe com as reservas confirmadas da viagem (`passengerIds`). */
    async function openWithReservations(passengerIds: string[] = []): Promise<HTMLElement> {
      await openTrip();
      httpMock.expectOne(`${API}/trips/trip-1`).flush(TRIP_RECORD);
      httpMock
        .expectOne(`${API}/reservations?tripId=trip-1&status=confirmed`)
        .flush(passengerIds.map((passengerId, index) => confirmedReservation(passengerId, index)));
      return settle();
    }

    function vehicleItems(root: HTMLElement): Record<string, string> {
      const items: Record<string, string> = {};
      root.querySelectorAll('.trip-detail-item').forEach((item) => {
        const label = item.querySelector('dt')?.textContent?.trim() ?? '';
        items[label] = item.querySelector('dd')?.textContent?.trim() ?? '';
      });
      return items;
    }

    function expectNoVehicle(root: HTMLElement): void {
      const text = root.textContent ?? '';
      expect(text).toContain('Centro, Guarapuava');
      expect(text).not.toContain('XYZ9K88');
      expect(text).not.toContain('Branco');
      expect(vehicleItems(root)['Placa']).toBeUndefined();
      expect(vehicleItems(root)['Cor']).toBeUndefined();
    }

    it('should show the full plate and the color to the passenger with a confirmed reservation', async () => {
      await signIn();
      await openWithReservations([user.id]);

      httpMock.expectOne(confirmedVehicleUrl()).flush([confirmedReservation(user.id)]);
      httpMock.expectOne(`${API}/trips/trip-1`).flush(TRIP_RECORD);
      await answerVehicle();
      const root = await settle();

      expect(vehicleItems(root)).toMatchObject({ Placa: 'XYZ9K88', Cor: 'Branco' });
    });

    it('should show plate and color to the confirmed passenger on a full trip', async () => {
      await signIn();
      await openWithReservations([user.id, 'user-passenger-1', 'user-passenger-2']);

      httpMock.expectOne(confirmedVehicleUrl()).flush([confirmedReservation(user.id)]);
      httpMock.expectOne(`${API}/trips/trip-1`).flush(TRIP_RECORD);
      await answerVehicle();
      const root = await settle();

      expect(root.textContent).toContain('0 vagas disponíveis');
      expect(vehicleItems(root)).toMatchObject({ Placa: 'XYZ9K88', Cor: 'Branco' });
    });

    it('should not show plate or color to a visitor, without asking for them', async () => {
      const root = await openWithReservations(['user-passenger-0']);

      httpMock.expectNone((request) => request.url.includes('passengerId='));
      httpMock.expectNone((request) => request.url.includes('/vehicles'));
      expectNoVehicle(root);
    });

    it('should not show plate or color to the driver of another trip', async () => {
      await signIn({ user: { id: 'user-demo-1' } });
      await openWithReservations(['user-passenger-0']);

      httpMock.expectOne(confirmedVehicleUrl()).flush([]);
      const root = await settle();

      httpMock.expectNone((request) => request.url.includes('/vehicles'));
      expectNoVehicle(root);
    });

    it('should not show plate or color to a passenger whose request is still pending', async () => {
      await signIn();
      await openWithReservations();

      // O pedido pendente não é reserva: a consulta das confirmadas dele volta vazia.
      httpMock.expectOne(confirmedVehicleUrl()).flush([]);
      const root = await settle();

      httpMock.expectNone((request) => request.url.includes('/vehicles'));
      expectNoVehicle(root);
    });

    it('should show an old-pattern plate formatted like the rest of the app', async () => {
      await signIn();
      await openWithReservations([user.id]);

      httpMock.expectOne(confirmedVehicleUrl()).flush([confirmedReservation(user.id)]);
      httpMock.expectOne(`${API}/trips/trip-1`).flush(TRIP_RECORD);
      await answerVehicle({ ...VEHICLE_ROW, license_plate: 'ABC1234' });
      const root = await settle();

      expect(vehicleItems(root)).toMatchObject({ Placa: 'ABC-1234', Cor: 'Branco' });
    });

    it('should keep the trip and tell about the failure, with "Tentar novamente", when the query fails', async () => {
      await signIn();
      await openWithReservations([user.id]);

      httpMock.expectOne(confirmedVehicleUrl()).error(new ProgressEvent('error'));
      const root = await settle();

      expectNoVehicle(root);
      const alert = root.querySelector('.trip-detail-vehicle-alert[role="alert"]') as HTMLElement;
      expect(alert?.textContent).toContain(RIDE_FAILED_MESSAGE);
      expect(findButton(alert, 'Tentar novamente')).toBeDefined();
      expect(root.textContent).toContain('Solicitar carona');
    });

    it('should ask only for plate and color again on "Tentar novamente" and show them', async () => {
      await signIn();
      await openWithReservations([user.id]);
      httpMock.expectOne(confirmedVehicleUrl()).error(new ProgressEvent('error'));
      const root = await settle();

      const alert = root.querySelector('.trip-detail-vehicle-alert') as HTMLElement;
      findButton(alert, 'Tentar novamente')?.click();
      await settle();

      // Só a consulta de placa e cor se repete: a viagem pública não é lida de novo.
      httpMock.expectNone(`${API}/reservations?tripId=trip-1&status=confirmed`);
      httpMock.expectOne(confirmedVehicleUrl()).flush([confirmedReservation(user.id)]);
      httpMock.expectOne(`${API}/trips/trip-1`).flush(TRIP_RECORD);
      await answerVehicle();
      await settle();

      expect(vehicleItems(root)).toMatchObject({ Placa: 'XYZ9K88', Cor: 'Branco' });
      expect(root.querySelector('.trip-detail-vehicle-alert')).toBeNull();
      expect(root.textContent).not.toContain(RIDE_FAILED_MESSAGE);
    });

    it('should send an internal defect to the ErrorHandler, without plate, color or connection message', async () => {
      await signIn();
      const defect = new Error('defeito interno');
      vi.spyOn(TestBed.inject(RideService), 'confirmedVehicle').mockReturnValue(
        throwError(() => defect),
      );
      const handleError = vi.spyOn(TestBed.inject(ErrorHandler), 'handleError');
      handleError.mockImplementation(() => undefined);
      const root = await openWithReservations([user.id]);

      expect(handleError).toHaveBeenCalledWith(defect);
      expectNoVehicle(root);
      expect(root.querySelector('.trip-detail-vehicle-alert')).toBeNull();
      expect(root.textContent).not.toContain(RIDE_FAILED_MESSAGE);
    });
  });
});
