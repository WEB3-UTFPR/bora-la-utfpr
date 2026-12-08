import { HttpClient, HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { AuthService } from './auth';
import { authInterceptor } from './auth.interceptor';
import { User } from './auth.model';
import { MockAuthData } from './mock-auth-data';
import { SUPABASE_CLIENT } from './supabase-client';
import {
  createFakeSupabase,
  FakeSupabase,
  supabaseSession,
  supabaseUser,
} from './testing/supabase-client.stub';

// Os valores padrão de API_BASE_URL e VIACEP_BASE_URL.
const API = 'http://localhost:3000';
const VIACEP = 'https://viacep.com.br/ws';

describe('authInterceptor (CA9)', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  afterEach(() => httpMock.verify());

  /** Faz a requisição e devolve o cabeçalho `Authorization` com que ela saiu. */
  function authorizationOf(url: string, headers?: HttpHeaders): string | null {
    http.get(url, { headers }).subscribe();
    const request = httpMock.expectOne(url);
    request.flush({});
    return request.request.headers.get('Authorization');
  }

  describe('with the access token signal', () => {
    let accessToken: WritableSignal<string | null>;

    beforeEach(() => {
      accessToken = signal<string | null>(null);
      TestBed.configureTestingModule({
        providers: [
          { provide: AuthService, useValue: { accessToken } as Partial<AuthService> },
          provideHttpClient(withInterceptors([authInterceptor])),
          provideHttpClientTesting(),
        ],
      });
      http = TestBed.inject(HttpClient);
      httpMock = TestBed.inject(HttpTestingController);
    });

    it('should send the Supabase token to our data server when signed in', () => {
      accessToken.set('token-1');

      expect(authorizationOf(`${API}/trips?status=open`)).toBe('Bearer token-1');
      expect(authorizationOf(API)).toBe('Bearer token-1');
      expect(authorizationOf(`${API}?q=1`)).toBe('Bearer token-1');
    });

    it('should not send the token to ViaCEP or other outside APIs', () => {
      accessToken.set('token-1');

      expect(authorizationOf(`${VIACEP}/85053525/json/`)).toBeNull();
      expect(authorizationOf('https://tile.openstreetmap.org/1/1/1.png')).toBeNull();
    });

    it('should not send the token to an address that only starts like ours', () => {
      accessToken.set('token-1');

      expect(authorizationOf('http://localhost:3000.evil.com/trips')).toBeNull();
      expect(authorizationOf('http://localhost:30001/trips')).toBeNull();
    });

    it('should not send any token when nobody is signed in', () => {
      expect(authorizationOf(`${API}/trips`)).toBeNull();
      expect(authorizationOf(`${VIACEP}/85053525/json/`)).toBeNull();
    });

    it('should keep an Authorization the request already has', () => {
      accessToken.set('token-1');

      expect(
        authorizationOf(`${API}/trips`, new HttpHeaders({ Authorization: 'Bearer outro' })),
      ).toBe('Bearer outro');
    });
  });

  describe('with the real AuthService and the Supabase stand-in', () => {
    let supabase: FakeSupabase;
    const driverUser: User = {
      id: 'user-marina',
      firstName: 'Marina',
      lastName: 'Demo',
      authUserId: 'sb-marina',
      recoveryStreak: 0,
      infractionCount: 0,
      blockCount: 0,
    };

    beforeEach(() => {
      supabase = createFakeSupabase();
      TestBed.configureTestingModule({
        providers: [
          AuthService,
          {
            provide: MockAuthData,
            useValue: { findUserByAuthUserId: vi.fn(() => of(driverUser)), createUser: vi.fn() },
          },
          { provide: SUPABASE_CLIENT, useValue: supabase.client },
          provideHttpClient(withInterceptors([authInterceptor])),
          provideHttpClientTesting(),
        ],
      });
      http = TestBed.inject(HttpClient);
      httpMock = TestBed.inject(HttpTestingController);
    });

    it('should carry the token of who signed in and stop after signing out', async () => {
      const user = supabaseUser();
      supabase.auth.signInWithPassword.mockResolvedValueOnce({
        data: { user, session: supabaseSession(user, 'token-real') },
        error: null,
      });
      const auth = TestBed.inject(AuthService);

      await firstValueFrom(
        auth.signIn({ email: 'marina@exemplo.com', password: 'Senha@123', rememberMe: false }),
      );
      expect(authorizationOf(`${API}/vehicles`)).toBe('Bearer token-real');

      auth.signOut();
      expect(authorizationOf(`${API}/vehicles`)).toBeNull();
    });
  });
});
