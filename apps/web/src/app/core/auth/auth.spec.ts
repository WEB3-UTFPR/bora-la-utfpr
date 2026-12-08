import { TestBed } from '@angular/core/testing';
import { ErrorHandler, inject } from '@angular/core';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom, NEVER, Observable, of, throwError } from 'rxjs';
import { AccountPermissions, AuthService, deriveAccountPermissions, ResendResult } from './auth';
import { AUTH_CLOCK } from './auth-clock';
import { AUTH_API_URL, AUTH_TOKEN_GENERATOR, MockAuthData } from './mock-auth-data';
import { hashPassword } from './password-hash';
import { RememberMeStorage } from './remember-me-storage';
import { SESSION_KEY } from './session-store';
import { SUPABASE_CLIENT } from './supabase-client';
import {
  AuthError,
  ConfirmationLink,
  ConfirmationResult,
  MockAuthAccount,
  PasswordResetRequestResult,
  SignUpPayload,
  SignUpResult,
  User,
} from './auth.model';
import {
  AuthApiError,
  AuthError as SupabaseAuthError,
  AuthRetryableFetchError,
  User as SupabaseUser,
} from '@supabase/supabase-js';
import {
  createFakeSupabase,
  FakeSupabase,
  SUPABASE_STORAGE_KEY,
  supabaseSession,
  supabaseUser,
  userAlreadyExistsError,
} from './testing/supabase-client.stub';

describe('AuthService', () => {
  let service: AuthService;
  let mockAuthData: {
    createAccount: ReturnType<typeof vi.fn>;
    createUser: ReturnType<typeof vi.fn>;
    registerOrReconcileAccount: ReturnType<typeof vi.fn>;
    sendConfirmationMessage: ReturnType<typeof vi.fn>;
    confirmEmail: ReturnType<typeof vi.fn>;
    resendConfirmationMessage: ReturnType<typeof vi.fn>;
    resendConfirmationByToken: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockAuthData = {
      createAccount: vi.fn(),
      createUser: vi.fn(),
      registerOrReconcileAccount: vi.fn(),
      sendConfirmationMessage: vi.fn(),
      confirmEmail: vi.fn(),
      resendConfirmationMessage: vi.fn(),
      resendConfirmationByToken: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: MockAuthData, useValue: mockAuthData },
        { provide: SUPABASE_CLIENT, useValue: createFakeSupabase().client },
      ],
    });

    service = TestBed.inject(AuthService);
  });

  afterEach(() => {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  });

  describe('CA3 — Permissões derivadas da confirmação do e-mail', () => {
    const pendingAccount: MockAuthAccount = {
      id: 'account-3',
      email: 'ana@exemplo.com',
      emailConfirmedAt: null,
      confirmationLinks: [],
      lastMessage: null,
      registrationId: 'reg-3',
    };

    it('should allow trip search but block ride request and offer with confirmation reasons while pending', () => {
      service.currentAccount.set(pendingAccount);

      const permissions = service.permissions();

      expect(permissions.searchTrips.allowed).toBe(true);
      expect(permissions.searchTrips.reason).toBeNull();
      expect(permissions.requestRide.allowed).toBe(false);
      expect(permissions.requestRide.reason).toContain('Confirme seu e-mail');
      expect(permissions.requestRide.reason).toContain('solicitar caronas');
      expect(permissions.offerRide.allowed).toBe(false);
      expect(permissions.offerRide.reason).toContain('Confirme seu e-mail');
      expect(permissions.offerRide.reason).toContain('oferecer caronas');
    });

    it('should derive permissions from confirmation without granting a driver role', () => {
      service.currentAccount.set(pendingAccount);
      expect(service.permissions().requestRide.allowed).toBe(false);

      service.currentAccount.set({
        ...pendingAccount,
        emailConfirmedAt: '2026-11-30T12:00:00.000Z',
      });

      expect(service.isEmailConfirmed()).toBe(true);
      expect(service.permissions()).toEqual({
        searchTrips: { allowed: true, reason: null },
        requestRide: { allowed: true, reason: null },
        offerRide: { allowed: true, reason: null },
      } satisfies AccountPermissions);
    });
  });

  describe('CA4 & CA10 — Interpretação do link de confirmação', () => {
    const pendingAccount: MockAuthAccount = {
      id: 'account-5',
      email: 'ana@exemplo.com',
      emailConfirmedAt: null,
      confirmationLinks: [],
      lastMessage: null,
      registrationId: 'reg-5',
    };

    const confirmedAccount: MockAuthAccount = {
      ...pendingAccount,
      emailConfirmedAt: '2026-11-30T12:00:00.000Z',
    };

    it('should update the current account and permissions after an active link confirms the email without granting a driver role', () => {
      service.currentAccount.set(pendingAccount);
      mockAuthData.confirmEmail.mockReturnValue(
        of({ status: 'confirmed', account: confirmedAccount } satisfies ConfirmationResult),
      );

      let result: ConfirmationResult | undefined;
      service.confirmEmail('tok-active').subscribe((res) => {
        result = res;
      });

      expect(mockAuthData.confirmEmail).toHaveBeenCalledWith('tok-active');
      expect(result?.status).toBe('confirmed');
      expect(service.currentAccount()).toEqual(confirmedAccount);
      expect(service.isEmailConfirmed()).toBe(true);
      expect(service.permissions()).toEqual({
        searchTrips: { allowed: true, reason: null },
        requestRide: { allowed: true, reason: null },
        offerRide: { allowed: true, reason: null },
      } satisfies AccountPermissions);
    });

    it('should surface an already-confirmed email for a used link and keep the confirmed account', () => {
      mockAuthData.confirmEmail.mockReturnValue(
        of({ status: 'already-confirmed', account: confirmedAccount } satisfies ConfirmationResult),
      );

      let result: ConfirmationResult | undefined;
      service.confirmEmail('tok-used').subscribe((res) => {
        result = res;
      });

      expect(result?.status).toBe('already-confirmed');
      expect(service.currentAccount()).toEqual(confirmedAccount);
      expect(service.isEmailConfirmed()).toBe(true);
    });

    it('should keep a pending account unchanged for an invalid or unknown token', () => {
      service.currentAccount.set(pendingAccount);
      mockAuthData.confirmEmail.mockReturnValue(
        of({ status: 'invalid', account: null } satisfies ConfirmationResult),
      );

      let result: ConfirmationResult | undefined;
      service.confirmEmail('tok-unknown').subscribe((res) => {
        result = res;
      });

      expect(result).toEqual({ status: 'invalid', account: null });
      expect(service.currentAccount()).toEqual(pendingAccount);
      expect(service.isEmailConfirmed()).toBe(false);
      expect(service.permissions().requestRide.allowed).toBe(false);
      expect(service.permissions().offerRide.allowed).toBe(false);
    });
  });

  describe('CA4 — Falha de transporte na confirmação', () => {
    const pendingAccount: MockAuthAccount = {
      id: 'account-6',
      email: 'ana@exemplo.com',
      emailConfirmedAt: null,
      confirmationLinks: [],
      lastMessage: null,
      registrationId: 'reg-6',
    };

    it('should normalize network failures into an AuthError without changing the pending account', () => {
      service.currentAccount.set(pendingAccount);
      mockAuthData.confirmEmail.mockReturnValue(throwError(() => new Error('Failed to fetch')));

      let result: ConfirmationResult | undefined;
      let caughtError: AuthError | undefined;
      service.confirmEmail('tok-active').subscribe({
        next: (res) => {
          result = res;
        },
        error: (error: AuthError) => {
          caughtError = error;
        },
      });

      expect(result).toBeUndefined();
      expect(caughtError?.code).toBe('NETWORK_ERROR');
      expect(caughtError?.message).toContain('Não foi possível confirmar o e-mail');
      expect(caughtError?.fieldErrors).toBeUndefined();
      expect(service.currentAccount()).toEqual(pendingAccount);
      expect(service.isEmailConfirmed()).toBe(false);
    });

    it('should time out after 15 seconds with a normalized error and no automatic retry', () => {
      vi.useFakeTimers();
      try {
        mockAuthData.confirmEmail.mockReturnValue(NEVER);

        let caughtError: AuthError | undefined;
        service.confirmEmail('tok-active').subscribe({
          error: (error: AuthError) => {
            caughtError = error;
          },
        });

        vi.advanceTimersByTime(14_999);
        expect(caughtError).toBeUndefined();
        expect(mockAuthData.confirmEmail).toHaveBeenCalledTimes(1);

        vi.advanceTimersByTime(1);
        expect(caughtError?.code).toBe('TIMEOUT');
        expect(caughtError?.message).toContain('15 segundos');
        expect(caughtError?.fieldErrors).toBeUndefined();
        expect(mockAuthData.confirmEmail).toHaveBeenCalledTimes(1);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('CA5, CA9 & CA11 — Recuperação por reenvio', () => {
    const previousActiveLink: ConfirmationLink = {
      token: 'tok-old',
      issuedAt: '2026-11-27T12:00:00.000Z',
      expiresAt: '2026-11-28T12:00:00.000Z',
      status: 'active',
    };

    const pendingAccount: MockAuthAccount = {
      id: 'account-resend',
      email: 'ana@exemplo.com',
      emailConfirmedAt: null,
      confirmationLinks: [previousActiveLink],
      lastMessage: {
        recipient: 'ana@exemplo.com',
        link: '/auth/confirm-email?token=tok-old',
        sentAt: '2026-11-27T12:00:00.000Z',
      },
      registrationId: 'reg-resend',
    };

    const resentAccount: MockAuthAccount = {
      ...pendingAccount,
      confirmationLinks: [
        { ...previousActiveLink, status: 'superseded' },
        {
          token: 'tok-new',
          issuedAt: '2026-11-28T13:00:00.000Z',
          expiresAt: '2026-11-29T13:00:00.000Z',
          status: 'active',
        },
      ],
      lastMessage: {
        recipient: 'ana@exemplo.com',
        link: '/auth/confirm-email?token=tok-new',
        sentAt: '2026-11-28T13:00:00.000Z',
      },
    };

    it('should publish a new link, update the message and keep the same pending account (CA5)', () => {
      service.currentAccount.set(pendingAccount);
      service.lastDeliveryStatus.set('failed');
      mockAuthData.resendConfirmationMessage.mockReturnValue(of(resentAccount));

      let result: ResendResult | undefined;
      service.resendConfirmation().subscribe((res) => {
        result = res;
      });

      expect(mockAuthData.resendConfirmationMessage).toHaveBeenCalledWith(pendingAccount);
      expect(mockAuthData.createAccount).not.toHaveBeenCalled();
      expect(mockAuthData.createUser).not.toHaveBeenCalled();
      expect(result).toEqual({ status: 'sent', account: resentAccount });
      expect(service.currentAccount()).toEqual(resentAccount);
      expect(service.currentAccount()?.id).toBe(pendingAccount.id);
      expect(service.lastDeliveryStatus()).toBe('delivered');
      expect(service.isEmailConfirmed()).toBe(false);
    });

    it('should locate the account by the expired token and publish a new link (CA5 & CA9)', () => {
      mockAuthData.resendConfirmationByToken.mockReturnValue(of(resentAccount));

      let result: ResendResult | undefined;
      service.resendConfirmation('tok-old').subscribe((res) => {
        result = res;
      });

      expect(mockAuthData.resendConfirmationByToken).toHaveBeenCalledWith('tok-old');
      expect(mockAuthData.resendConfirmationMessage).not.toHaveBeenCalled();
      expect(result?.status).toBe('sent');
      expect(service.currentAccount()).toEqual(resentAccount);
      expect(service.lastDeliveryStatus()).toBe('delivered');
    });

    it('should not publish another link for an already-confirmed account', () => {
      const confirmedAccount: MockAuthAccount = {
        ...resentAccount,
        emailConfirmedAt: '2026-11-28T14:00:00.000Z',
      };
      mockAuthData.resendConfirmationByToken.mockReturnValue(of(confirmedAccount));

      let result: ResendResult | undefined;
      service.resendConfirmation('tok-old').subscribe((res) => {
        result = res;
      });

      expect(result).toEqual({ status: 'already-confirmed', account: confirmedAccount });
      expect(service.currentAccount()).toEqual(confirmedAccount);
      expect(service.isEmailConfirmed()).toBe(true);
      expect(service.lastDeliveryStatus()).toBeNull();
    });

    it('should report not-found without changing the state when the token belongs to no account', () => {
      mockAuthData.resendConfirmationByToken.mockReturnValue(of(null));

      let result: ResendResult | undefined;
      service.resendConfirmation('tok-unknown').subscribe((res) => {
        result = res;
      });

      expect(result).toEqual({ status: 'not-found', account: null });
      expect(service.currentAccount()).toBeNull();
      expect(service.lastDeliveryStatus()).toBeNull();
    });

    it('should keep the previous message and link when the simulated resend fails, then allow retrying (CA11)', () => {
      service.currentAccount.set(pendingAccount);
      service.lastDeliveryStatus.set('delivered');
      service.setSimulateDeliveryFailure(true);

      let caughtError: AuthError | undefined;
      service.resendConfirmation().subscribe({
        error: (error: AuthError) => {
          caughtError = error;
        },
      });

      expect(mockAuthData.resendConfirmationMessage).not.toHaveBeenCalled();
      expect(caughtError?.code).toBe('DELIVERY_FAILED');
      expect(caughtError?.message).toContain('Não foi possível reenviar');
      expect(service.currentAccount()).toEqual(pendingAccount);
      expect(service.currentAccount()?.lastMessage?.link).toBe('/auth/confirm-email?token=tok-old');
      expect(service.lastDeliveryStatus()).toBe('delivered');

      service.setSimulateDeliveryFailure(false);
      mockAuthData.resendConfirmationMessage.mockReturnValue(of(resentAccount));

      let result: ResendResult | undefined;
      service.resendConfirmation().subscribe((res) => {
        result = res;
      });

      expect(mockAuthData.resendConfirmationMessage).toHaveBeenCalledTimes(1);
      expect(result?.status).toBe('sent');
      expect(service.currentAccount()).toEqual(resentAccount);
    });

    it('should normalize a transport failure without changing the pending account', () => {
      service.currentAccount.set(pendingAccount);
      service.lastDeliveryStatus.set('failed');
      mockAuthData.resendConfirmationMessage.mockReturnValue(
        throwError(() => new Error('Failed to fetch')),
      );

      let caughtError: AuthError | undefined;
      service.resendConfirmation().subscribe({
        error: (error: AuthError) => {
          caughtError = error;
        },
      });

      expect(caughtError?.code).toBe('NETWORK_ERROR');
      expect(caughtError?.message).toContain('Não foi possível reenviar');
      expect(caughtError?.fieldErrors).toBeUndefined();
      expect(service.currentAccount()).toEqual(pendingAccount);
      expect(service.lastDeliveryStatus()).toBe('failed');
    });

    it('should time out after 15 seconds without an automatic retry', () => {
      vi.useFakeTimers();
      try {
        service.currentAccount.set(pendingAccount);
        mockAuthData.resendConfirmationMessage.mockReturnValue(NEVER);

        let caughtError: AuthError | undefined;
        service.resendConfirmation().subscribe({
          error: (error: AuthError) => {
            caughtError = error;
          },
        });

        vi.advanceTimersByTime(14_999);
        expect(caughtError).toBeUndefined();
        expect(mockAuthData.resendConfirmationMessage).toHaveBeenCalledTimes(1);

        vi.advanceTimersByTime(1);
        expect(caughtError?.code).toBe('TIMEOUT');
        expect(caughtError?.message).toContain('15 segundos');
        expect(mockAuthData.resendConfirmationMessage).toHaveBeenCalledTimes(1);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('#22 — Entrar, lembrar e sair pelo Supabase (CA1, CA2, CA3, CA4, CA5, CA10)', () => {
    const now = new Date('2026-12-06T12:00:00.000Z');
    const password = 'senhaDoSupabase1';
    const invalidCredentials: AuthError = {
      code: 'INVALID_CREDENTIALS',
      message: 'E-mail ou senha incorretos. Confira e tente de novo.',
    };
    const signInFailed: AuthError = {
      code: 'SIGN_IN_FAILED',
      message:
        'Não foi possível entrar agora. Verifique sua conexão e toque em "Acessar plataforma" de novo.',
    };
    const driverUser: User = {
      id: 'user-marina',
      firstName: 'Marina',
      lastName: 'Demo',
      authUserId: 'sb-marina',
      recoveryStreak: 0,
      infractionCount: 0,
      blockCount: 0,
    };
    const confirmedSupabaseUser = supabaseUser();
    const pendingSupabaseUser = supabaseUser({ email_confirmed_at: undefined });
    // A conta que o serviço monta da sessão do Supabase: sem senha, sem bloqueio (TODO #14).
    const expectedAccount: MockAuthAccount = {
      id: 'sb-marina',
      email: 'marina@exemplo.com',
      emailConfirmedAt: '2026-12-01T10:00:00.000Z',
      confirmationLinks: [],
      lastMessage: null,
      registrationId: '',
      blockedUntil: null,
    };

    let supabase: FakeSupabase;
    let profileData: {
      findUserByAuthUserId: ReturnType<typeof vi.fn>;
      createUser: ReturnType<typeof vi.fn>;
      registerOrReconcileAccount: ReturnType<typeof vi.fn>;
      sendConfirmationMessage: ReturnType<typeof vi.fn>;
      confirmEmail: ReturnType<typeof vi.fn>;
      resendConfirmationByToken: ReturnType<typeof vi.fn>;
    };
    let errorHandler: { handleError: ReturnType<typeof vi.fn> };

    beforeEach(() => {
      supabase = createFakeSupabase();
      profileData = {
        findUserByAuthUserId: vi.fn(() => of(driverUser)),
        createUser: vi.fn(),
        registerOrReconcileAccount: vi.fn(),
        sendConfirmationMessage: vi.fn(),
        confirmEmail: vi.fn(),
        resendConfirmationByToken: vi.fn(),
      };
      errorHandler = { handleError: vi.fn() };

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          AuthService,
          { provide: MockAuthData, useValue: profileData },
          { provide: SUPABASE_CLIENT, useValue: supabase.client },
          { provide: AUTH_CLOCK, useValue: () => now },
          { provide: ErrorHandler, useValue: errorHandler },
        ],
      });

      service = TestBed.inject(AuthService);
    });

    async function captureError(operation: Observable<unknown>): Promise<unknown> {
      try {
        await firstValueFrom(operation);
      } catch (error: unknown) {
        return error;
      }
      throw new Error('A operação deveria ter falhado.');
    }

    function answerSignIn(user: SupabaseUser = confirmedSupabaseUser, token = 'token-1'): void {
      supabase.auth.signInWithPassword.mockResolvedValueOnce({
        data: { user, session: supabaseSession(user, token) },
        error: null,
      });
    }

    async function signIn(rememberMe = false): Promise<User> {
      return firstValueFrom(service.signIn({ email: 'marina@exemplo.com', password, rememberMe }));
    }

    async function restore(): Promise<void> {
      await firstValueFrom(service.restoreSession(), { defaultValue: undefined });
    }

    function expectSignedOut(): void {
      expect(service.currentAccount()).toBeNull();
      expect(service.currentUser()).toBeNull();
      expect(service.isSignedIn()).toBe(false);
      expect(service.accessToken()).toBeNull();
    }

    describe('signIn', () => {
      it('should sign in through Supabase, load the profile and fill account, permissions and token (CA1)', async () => {
        const setRememberMe = vi.spyOn(TestBed.inject(RememberMeStorage), 'setRememberMe');
        answerSignIn();

        const result: User = await firstValueFrom(
          service.signIn({ email: '  Marina@Exemplo.COM ', password, rememberMe: true }),
        );

        expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
          email: 'marina@exemplo.com',
          password,
        });
        // A gaveta do "Lembrar de mim" é escolhida antes de o Supabase gravar a sessão (CA4).
        expect(setRememberMe).toHaveBeenCalledWith(true);
        expect(setRememberMe.mock.invocationCallOrder[0]).toBeLessThan(
          supabase.auth.signInWithPassword.mock.invocationCallOrder[0],
        );
        expect(profileData.findUserByAuthUserId).toHaveBeenCalledWith('sb-marina');
        expect(profileData.createUser).not.toHaveBeenCalled();
        expect(result).toEqual(driverUser);
        expect(service.currentUser()).toEqual(driverUser);
        expect(service.currentAccount()).toEqual(expectedAccount);
        expect(service.accessToken()).toBe('token-1');
        expect(service.isSignedIn()).toBe(true);
        expect(service.isBlocked()).toBe(false);
        expect(service.canDrive()).toBe(true);
        expect(service.accountNotice()).toBeNull();
        expect(service.permissions()).toEqual({
          searchTrips: { allowed: true, reason: null },
          requestRide: { allowed: true, reason: null },
          offerRide: { allowed: true, reason: null },
        } satisfies AccountPermissions);
        expect(JSON.stringify(service.currentAccount())).not.toContain(password);
      });

      it('should pass "remember me" off to the storage when it is unchecked (CA4)', async () => {
        const setRememberMe = vi.spyOn(TestBed.inject(RememberMeStorage), 'setRememberMe');
        answerSignIn();

        await signIn(false);

        expect(setRememberMe).toHaveBeenCalledWith(false);
      });

      it('should limit an account with a pending e-mail to trip search', async () => {
        answerSignIn(pendingSupabaseUser);

        await signIn();

        expect(service.currentAccount()?.emailConfirmedAt).toBeNull();
        expect(service.isSignedIn()).toBe(true);
        expect(service.canDrive()).toBe(false);
        expect(service.permissions()).toEqual({
          searchTrips: { allowed: true, reason: null },
          requestRide: { allowed: false, reason: 'Confirme seu e-mail para solicitar caronas.' },
          offerRide: { allowed: false, reason: 'Confirme seu e-mail para oferecer caronas.' },
        } satisfies AccountPermissions);
      });

      it('should create the missing profile with the name from the Supabase metadata and enter (CA10)', async () => {
        const createdUser: User = { ...driverUser, id: 'user-created' };
        profileData.findUserByAuthUserId.mockReturnValue(of(null));
        profileData.createUser.mockReturnValue(of(createdUser));
        answerSignIn();

        const result = await signIn();

        expect(profileData.createUser).toHaveBeenCalledWith({
          firstName: 'Marina',
          lastName: 'Demo',
          authUserId: 'sb-marina',
        });
        expect(result).toEqual(createdUser);
        expect(service.currentUser()).toEqual(createdUser);
        expect(service.isSignedIn()).toBe(true);
      });

      it('should give the CA2 message for a wrong e-mail or password, without asking for the profile', async () => {
        supabase.auth.signInWithPassword.mockResolvedValue({
          data: { user: null, session: null },
          error: new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'),
        });

        const error = await captureError(
          service.signIn({ email: 'x@y.com', password, rememberMe: true }),
        );

        expect(error).toEqual(invalidCredentials);
        expect(profileData.findUserByAuthUserId).not.toHaveBeenCalled();
        expectSignedOut();
      });

      it('should let the person try again after a wrong password (CA2)', async () => {
        supabase.auth.signInWithPassword.mockResolvedValueOnce({
          data: { user: null, session: null },
          error: new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'),
        });
        await captureError(service.signIn({ email: 'x@y.com', password, rememberMe: false }));
        answerSignIn();

        await signIn();

        expect(service.isSignedIn()).toBe(true);
      });

      it('should turn a Supabase failure into SIGN_IN_FAILED (CA3)', async () => {
        for (const supabaseError of [
          new AuthRetryableFetchError('Failed to fetch', 0),
          new AuthApiError('Internal Server Error', 500, 'unexpected_failure'),
        ]) {
          supabase.auth.signInWithPassword.mockResolvedValueOnce({
            data: { user: null, session: null },
            error: supabaseError,
          });

          const error = await captureError(
            service.signIn({ email: 'marina@exemplo.com', password, rememberMe: false }),
          );

          expect(error).toEqual(signInFailed);
          expectSignedOut();
        }
      });

      it('should turn a failure to read or create the profile into SIGN_IN_FAILED (CA3)', async () => {
        profileData.findUserByAuthUserId.mockReturnValueOnce(
          throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' })),
        );
        answerSignIn();
        const readFailure = await captureError(
          service.signIn({ email: 'a@b.com', password, rememberMe: false }),
        );

        profileData.findUserByAuthUserId.mockReturnValueOnce(of(null));
        profileData.createUser.mockReturnValueOnce(
          throwError(() => new HttpErrorResponse({ status: 500 })),
        );
        answerSignIn();
        const createFailure = await captureError(
          service.signIn({ email: 'a@b.com', password, rememberMe: false }),
        );

        expect(readFailure).toEqual(signInFailed);
        expect(createFailure).toEqual(signInFailed);
        expectSignedOut();
      });

      it('should turn a timeout into SIGN_IN_FAILED after 15 seconds (CA3)', async () => {
        vi.useFakeTimers();
        try {
          supabase.auth.signInWithPassword.mockReturnValue(new Promise<never>(() => undefined));

          let caughtError: unknown;
          service
            .signIn({ email: 'marina@exemplo.com', password, rememberMe: false })
            .subscribe({ error: (error: unknown) => (caughtError = error) });

          await vi.advanceTimersByTimeAsync(14_999);
          expect(caughtError).toBeUndefined();

          await vi.advanceTimersByTimeAsync(1);
          expect(caughtError).toEqual(signInFailed);
          expectSignedOut();
        } finally {
          vi.useRealTimers();
        }
      });

      it('should let an internal defect through without disguising it', async () => {
        const defect = new TypeError('defeito interno');
        profileData.findUserByAuthUserId.mockReturnValue(throwError(() => defect));
        answerSignIn();

        const error = await captureError(
          service.signIn({ email: 'marina@exemplo.com', password, rememberMe: false }),
        );

        expect(error).toBe(defect);
        expectSignedOut();
      });
    });

    describe('signOut', () => {
      it('should end the session in Supabase and clear account, profile and token (CA5)', async () => {
        answerSignIn();
        await signIn(true);
        service.lastDeliveryStatus.set('delivered');

        service.signOut();

        expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
        expectSignedOut();
        expect(service.canDrive()).toBe(false);
        expect(service.lastDeliveryStatus()).toBeNull();
      });

      it('should not leave the person signed in when the same account and profile are set again', async () => {
        answerSignIn();
        await signIn();
        const account = service.currentAccount();

        service.signOut();
        // Os fluxos da US01 ainda podem pôr conta e perfil nos sinais; sem o crachá, ninguém entra.
        service.currentAccount.set(account);
        service.currentUser.set(driverUser);

        expect(service.isSignedIn()).toBe(false);
      });
    });

    describe('signUp — criar conta pelo Supabase (CA6, CA7, CA3)', () => {
      const newPassword = 'senhaNova123';
      const signUpPayload: SignUpPayload = {
        firstName: 'Bruno',
        lastName: 'Novo',
        email: '  Bruno@Exemplo.COM ',
        password: newPassword,
      };
      const newProfile: User = {
        id: 'user-bruno',
        firstName: 'Bruno',
        lastName: 'Novo',
        authUserId: 'sb-bruno',
        recoveryStreak: 0,
        infractionCount: 0,
        blockCount: 0,
      };
      const signUpFailed: AuthError = {
        code: 'NETWORK_ERROR',
        message:
          'Não foi possível concluir o cadastro devido a uma falha de conexão. Verifique sua internet e tente novamente.',
      };

      // Como o Supabase com a confirmação de e-mail desligada: a conta já nasce confirmada,
      // com sessão e com o nome nos metadados.
      function answerSignUp(): void {
        supabase.auth.signUp.mockImplementationOnce(async ({ email, options }) => {
          const user = supabaseUser({
            id: 'sb-bruno',
            email,
            email_confirmed_at: '2026-12-06T12:00:00.000Z',
            user_metadata: options?.data ?? {},
          });
          return { data: { user, session: supabaseSession(user, 'token-bruno') }, error: null };
        });
      }

      function answerSignUpError(error: SupabaseAuthError): void {
        supabase.auth.signUp.mockResolvedValueOnce({
          data: { user: null, session: null },
          error,
        });
      }

      it('should create the account in Supabase with the name in the metadata, create the profile and connect (CA6)', async () => {
        const setRememberMe = vi.spyOn(TestBed.inject(RememberMeStorage), 'setRememberMe');
        profileData.findUserByAuthUserId.mockReturnValue(of(null));
        profileData.createUser.mockReturnValue(of(newProfile));
        answerSignUp();

        const result: SignUpResult = await firstValueFrom(service.signUp(signUpPayload));

        expect(supabase.auth.signUp).toHaveBeenCalledWith({
          email: 'bruno@exemplo.com',
          password: newPassword,
          options: { data: { firstName: 'Bruno', lastName: 'Novo' } },
        });
        // O cadastro não tem "Lembrar de mim": a sessão fica só nesta aba.
        expect(setRememberMe).toHaveBeenCalledWith(false);
        expect(setRememberMe.mock.invocationCallOrder[0]).toBeLessThan(
          supabase.auth.signUp.mock.invocationCallOrder[0],
        );
        expect(profileData.createUser).toHaveBeenCalledWith({
          firstName: 'Bruno',
          lastName: 'Novo',
          authUserId: 'sb-bruno',
        });
        expect(result.user).toEqual(newProfile);
        expect(result.authAccount.id).toBe('sb-bruno');
        expect(service.currentUser()).toEqual(newProfile);
        expect(service.currentAccount()?.email).toBe('bruno@exemplo.com');
        expect(service.accessToken()).toBe('token-bruno');
        expect(service.isSignedIn()).toBe(true);
        expect(service.canDrive()).toBe(true);
        expect(JSON.stringify(service.currentAccount())).not.toContain(newPassword);
        // Nada mais é gravado nas contas simuladas do json-server.
        expect(profileData.registerOrReconcileAccount).not.toHaveBeenCalled();
        expect(profileData.sendConfirmationMessage).not.toHaveBeenCalled();
      });

      it('should give the e-mail field error for an e-mail already registered in Supabase, without a profile (CA7)', async () => {
        answerSignUpError(userAlreadyExistsError());

        const error = (await captureError(service.signUp(signUpPayload))) as AuthError;

        expect(error.code).toBe('EMAIL_ALREADY_EXISTS');
        expect(error.fieldErrors).toEqual({ email: 'Este e-mail já está cadastrado.' });
        expect(profileData.findUserByAuthUserId).not.toHaveBeenCalled();
        expect(profileData.createUser).not.toHaveBeenCalled();
        expectSignedOut();
      });

      it('should turn a Supabase failure or an answer without session into the sign-up failure (CA3)', async () => {
        for (const supabaseError of [
          new AuthRetryableFetchError('Failed to fetch', 0),
          new AuthApiError('Internal Server Error', 500, 'unexpected_failure'),
        ]) {
          answerSignUpError(supabaseError);

          expect(await captureError(service.signUp(signUpPayload))).toEqual(signUpFailed);
          expectSignedOut();
        }

        supabase.auth.signUp.mockResolvedValueOnce({
          data: { user: supabaseUser({ id: 'sb-bruno' }), session: null },
          error: null,
        });

        expect(await captureError(service.signUp(signUpPayload))).toEqual(signUpFailed);
        expect(profileData.findUserByAuthUserId).not.toHaveBeenCalled();
        expectSignedOut();
      });

      it('should turn a failure to create the profile into the sign-up failure, leaving it for the next sign-in (CA3, CA10)', async () => {
        profileData.findUserByAuthUserId.mockReturnValue(of(null));
        profileData.createUser.mockReturnValue(
          throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' })),
        );
        answerSignUp();

        expect(await captureError(service.signUp(signUpPayload))).toEqual(signUpFailed);
        expectSignedOut();
      });

      it('should turn a timeout into the sign-up failure after 15 seconds and let the person try again (CA3)', async () => {
        vi.useFakeTimers();
        try {
          supabase.auth.signUp.mockReturnValueOnce(new Promise<never>(() => undefined));

          let caughtError: unknown;
          service
            .signUp(signUpPayload)
            .subscribe({ error: (error: unknown) => (caughtError = error) });

          await vi.advanceTimersByTimeAsync(14_999);
          expect(caughtError).toBeUndefined();

          await vi.advanceTimersByTimeAsync(1);
          expect(caughtError).toEqual(signUpFailed);
          expectSignedOut();
        } finally {
          vi.useRealTimers();
        }

        profileData.findUserByAuthUserId.mockReturnValue(of(newProfile));
        answerSignUp();
        await firstValueFrom(service.signUp(signUpPayload));
        expect(service.isSignedIn()).toBe(true);
      });
    });

    describe('restoreSession', () => {
      it('should bring back the session kept by Supabase, with profile and token (CA4)', async () => {
        supabase.auth.getSession.mockResolvedValue({
          data: { session: supabaseSession(confirmedSupabaseUser, 'token-kept') },
          error: null,
        });

        await restore();

        expect(profileData.findUserByAuthUserId).toHaveBeenCalledWith('sb-marina');
        expect(service.currentAccount()).toEqual(expectedAccount);
        expect(service.currentUser()).toEqual(driverUser);
        expect(service.accessToken()).toBe('token-kept');
        expect(service.isSignedIn()).toBe(true);
        expect(service.canDrive()).toBe(true);
      });

      it('should create the missing profile from the metadata when coming back (CA10)', async () => {
        profileData.findUserByAuthUserId.mockReturnValue(of(null));
        profileData.createUser.mockReturnValue(of(driverUser));
        supabase.auth.getSession.mockResolvedValue({
          data: { session: supabaseSession(confirmedSupabaseUser) },
          error: null,
        });

        await restore();

        expect(profileData.createUser).toHaveBeenCalledWith({
          firstName: 'Marina',
          lastName: 'Demo',
          authUserId: 'sb-marina',
        });
        expect(service.isSignedIn()).toBe(true);
      });

      it('should stay signed out without asking for the profile when there is no session', async () => {
        await restore();

        expect(supabase.auth.getSession).toHaveBeenCalled();
        expect(profileData.findUserByAuthUserId).not.toHaveBeenCalled();
        expectSignedOut();
      });

      it('should stay signed out, without error, on a Supabase or json-server failure', async () => {
        supabase.auth.getSession.mockResolvedValueOnce({
          data: { session: null },
          error: new AuthRetryableFetchError('Failed to fetch', 0),
        });
        await expect(restore()).resolves.toBeUndefined();
        expectSignedOut();

        supabase.auth.getSession.mockResolvedValueOnce({
          data: { session: supabaseSession(confirmedSupabaseUser) },
          error: null,
        });
        profileData.findUserByAuthUserId.mockReturnValueOnce(
          throwError(() => new HttpErrorResponse({ status: 500 })),
        );
        await expect(restore()).resolves.toBeUndefined();
        expectSignedOut();

        expect(errorHandler.handleError).not.toHaveBeenCalled();
      });

      it('should give up after 5 seconds without blocking the start of the app', async () => {
        vi.useFakeTimers();
        try {
          supabase.auth.getSession.mockReturnValue(new Promise<never>(() => undefined));

          let completed = false;
          let caught: unknown;
          service.restoreSession().subscribe({
            complete: () => (completed = true),
            error: (error: unknown) => (caught = error),
          });

          await vi.advanceTimersByTimeAsync(4_999);
          expect(completed).toBe(false);

          await vi.advanceTimersByTimeAsync(1);
          expect(completed).toBe(true);
          expect(caught).toBeUndefined();
          expectSignedOut();
        } finally {
          vi.useRealTimers();
        }
      });

      it('should report an internal defect to the ErrorHandler without breaking the start of the app', async () => {
        const defect = new TypeError('defeito interno');
        supabase.auth.getSession.mockResolvedValue({
          data: { session: supabaseSession(confirmedSupabaseUser) },
          error: null,
        });
        profileData.findUserByAuthUserId.mockReturnValue(throwError(() => defect));

        await expect(restore()).resolves.toBeUndefined();

        expect(errorHandler.handleError).toHaveBeenCalledWith(defect);
        expectSignedOut();
      });
    });

    describe('mudanças da sessão avisadas pelo Supabase', () => {
      it('should take the renewed token while signed in', async () => {
        answerSignIn();
        await signIn();

        supabase.emit('TOKEN_REFRESHED', supabaseSession(confirmedSupabaseUser, 'token-2'));

        expect(service.accessToken()).toBe('token-2');
        expect(service.isSignedIn()).toBe(true);
      });

      it('should treat the person as signed out when Supabase ends the session', async () => {
        answerSignIn();
        await signIn();

        supabase.emit('SIGNED_OUT', null);

        expectSignedOut();
      });
    });

    describe('permissões da conta', () => {
      it('should limit a blocked account to trip search with the suspension reason', async () => {
        answerSignIn();
        await signIn();
        // Sem "Z": a data é lida no horário local, o mesmo usado na mensagem.
        service.currentAccount.set({ ...expectedAccount, blockedUntil: '2026-12-20T18:30:00' });

        const reason =
          'Sua conta está suspensa até 20/12/2026 18:30. Enquanto isso, você só pode consultar viagens.';
        expect(service.isSignedIn()).toBe(true);
        expect(service.isBlocked()).toBe(true);
        expect(service.canDrive()).toBe(false);
        expect(service.permissions()).toEqual({
          searchTrips: { allowed: true, reason: null },
          requestRide: { allowed: false, reason },
          offerRide: { allowed: false, reason },
        } satisfies AccountPermissions);
      });

      it('should give the suspension reason when the account is both pending and blocked', () => {
        service.currentAccount.set({
          ...expectedAccount,
          emailConfirmedAt: null,
          blockedUntil: '2026-12-20T18:30:00',
        });

        expect(service.permissions().offerRide.reason).toContain('Sua conta está suspensa até');
        expect(service.permissions().requestRide.reason).toContain('Sua conta está suspensa até');
      });

      it('should allow requesting and offering again once the block has expired, and when it is absent or null', async () => {
        const allAllowed: AccountPermissions = {
          searchTrips: { allowed: true, reason: null },
          requestRide: { allowed: true, reason: null },
          offerRide: { allowed: true, reason: null },
        };
        const withoutBlock: MockAuthAccount = { ...expectedAccount };
        delete withoutBlock.blockedUntil;
        answerSignIn();
        await signIn();

        for (const account of [
          { ...expectedAccount, blockedUntil: '2026-12-06T11:59:59.000Z' },
          { ...expectedAccount, blockedUntil: now.toISOString() },
          { ...expectedAccount, blockedUntil: null },
          withoutBlock,
        ]) {
          service.currentAccount.set(account);

          expect(service.isBlocked()).toBe(false);
          expect(service.canDrive()).toBe(true);
          expect(service.permissions()).toEqual(allAllowed);
        }
      });

      it('should start signed out, unblocked and unable to drive', () => {
        expect(service.isSignedIn()).toBe(false);
        expect(service.isBlocked()).toBe(false);
        expect(service.canDrive()).toBe(false);
        expect(service.accessToken()).toBeNull();
      });

      it('should format the suspension date as DD/MM/AAAA HH:mm in local time', () => {
        const permissions = deriveAccountPermissions(true, new Date(2027, 0, 5, 8, 7));

        expect(permissions.requestRide.reason).toBe(
          'Sua conta está suspensa até 05/01/2027 08:07. Enquanto isso, você só pode consultar viagens.',
        );
        expect(permissions.offerRide.allowed).toBe(false);
        expect(permissions.searchTrips).toEqual({ allowed: true, reason: null });
      });
    });

    describe('só conta como conectado quem entrou ou acabou de criar a própria conta', () => {
      const otherPendingAccount: MockAuthAccount = {
        id: 'auth-other',
        email: 'bruno@exemplo.com',
        emailConfirmedAt: null,
        confirmationLinks: [],
        lastMessage: null,
        registrationId: 'reg-auth-other',
      };
      const otherConfirmedAccount: MockAuthAccount = {
        ...otherPendingAccount,
        emailConfirmedAt: '2026-12-06T11:00:00.000Z',
      };
      async function signInAsMarina(user: SupabaseUser = confirmedSupabaseUser): Promise<void> {
        answerSignIn(user);
        await signIn();
      }

      it('should not connect anyone by confirming an e-mail without signing in', async () => {
        profileData.confirmEmail.mockReturnValue(
          of({ status: 'confirmed', account: otherConfirmedAccount }),
        );

        await firstValueFrom(service.confirmEmail('tok-other'));

        expect(service.currentAccount()).toEqual(otherConfirmedAccount);
        expect(service.isSignedIn()).toBe(false);
        expect(service.canDrive()).toBe(false);
      });

      it('should not mix the signed-in profile with another account confirmed by token', async () => {
        await signInAsMarina();
        profileData.confirmEmail.mockReturnValue(
          of({ status: 'confirmed', account: otherConfirmedAccount }),
        );

        await firstValueFrom(service.confirmEmail('tok-other'));

        expect(service.isSignedIn()).toBe(false);
        expect(service.canDrive()).toBe(false);
      });

      it('should keep the person signed in and let her drive after confirming her own e-mail', async () => {
        await signInAsMarina(pendingSupabaseUser);
        expect(service.canDrive()).toBe(false);
        profileData.confirmEmail.mockReturnValue(
          of({ status: 'confirmed', account: expectedAccount }),
        );

        await firstValueFrom(service.confirmEmail('tok-own'));

        expect(service.isSignedIn()).toBe(true);
        expect(service.canDrive()).toBe(true);
      });

      it('should not mix the signed-in profile with another account resent by token', async () => {
        await signInAsMarina();

        for (const account of [otherPendingAccount, otherConfirmedAccount]) {
          profileData.resendConfirmationByToken.mockReturnValueOnce(of(account));

          await firstValueFrom(service.resendConfirmation('tok-other'));

          expect(service.currentAccount()).toEqual(account);
          expect(service.isSignedIn()).toBe(false);
          expect(service.canDrive()).toBe(false);
        }
      });
    });
  });

  describe('#22 — Lembrar de mim e sair, com a sessão guardada no navegador (CA4, CA5)', () => {
    const user: User = {
      id: 'user-marina',
      firstName: 'Marina',
      lastName: 'Demo',
      authUserId: 'sb-marina',
      recoveryStreak: 0,
      infractionCount: 0,
      blockCount: 0,
    };
    let supabase: FakeSupabase;

    // Um app novo: novo injector, sem nada na memória; só o navegador (as gavetas) sobra.
    function openApp(): void {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          {
            provide: MockAuthData,
            useValue: { findUserByAuthUserId: vi.fn(() => of(user)), createUser: vi.fn() },
          },
          {
            provide: SUPABASE_CLIENT,
            useFactory: () => {
              supabase = createFakeSupabase(inject(RememberMeStorage));
              return supabase.client;
            },
          },
        ],
      });
      service = TestBed.inject(AuthService);
    }

    // Fechar o navegador: a gaveta da aba some; a de "Lembrar de mim" fica.
    function closeBrowser(): void {
      sessionStorage.clear();
    }

    async function signIn(rememberMe: boolean): Promise<void> {
      openApp();
      const supabaseAccount = supabaseUser();
      supabase.auth.signInWithPassword.mockImplementationOnce(async () => {
        const session = supabaseSession(supabaseAccount);
        supabase.store(session);
        return { data: { user: supabaseAccount, session }, error: null };
      });
      await firstValueFrom(
        service.signIn({ email: 'marina@exemplo.com', password: 'senha1234', rememberMe }),
      );
    }

    async function reopenApp(): Promise<void> {
      openApp();
      await firstValueFrom(service.restoreSession(), { defaultValue: undefined });
    }

    beforeEach(() => {
      localStorage.clear();
      sessionStorage.clear();
    });

    afterEach(() => {
      localStorage.clear();
      sessionStorage.clear();
    });

    it('should keep the person connected after closing and reopening the app with "remember me" (CA4)', async () => {
      await signIn(true);
      expect(localStorage.getItem(SUPABASE_STORAGE_KEY)).not.toBeNull();
      expect(sessionStorage.getItem(SUPABASE_STORAGE_KEY)).toBeNull();

      closeBrowser();
      await reopenApp();

      expect(service.isSignedIn()).toBe(true);
      expect(service.currentUser()).toEqual(user);
    });

    it('should ask the person to enter again after closing the tab without "remember me" (CA4)', async () => {
      await signIn(false);
      expect(sessionStorage.getItem(SUPABASE_STORAGE_KEY)).not.toBeNull();
      expect(localStorage.getItem(SUPABASE_STORAGE_KEY)).toBeNull();

      closeBrowser();
      await reopenApp();

      expect(service.isSignedIn()).toBe(false);
    });

    it('should not come back after signing out and reopening the app, even with "remember me" (CA5)', async () => {
      await signIn(true);

      service.signOut();
      await vi.waitFor(() => expect(localStorage.getItem(SUPABASE_STORAGE_KEY)).toBeNull());
      await reopenApp();

      expect(sessionStorage.getItem(SUPABASE_STORAGE_KEY)).toBeNull();
      expect(service.isSignedIn()).toBe(false);
    });
  });

  describe('US03 — Pedir o link de recuperação da senha (CA1, CA5, CA6)', () => {
    const baseUrl = 'http://localhost:3000';
    const now = new Date('2026-12-06T12:00:00.000Z');
    const resetRequestFailed: AuthError = {
      code: 'RESET_REQUEST_FAILED',
      message:
        'Não foi possível enviar o link agora. Verifique sua conexão e toque em "Enviar link" de novo.',
    };
    const existingAccount: MockAuthAccount = {
      id: 'acc-reset',
      email: 'ana@exemplo.com',
      emailConfirmedAt: '2026-12-01T12:00:00.000Z',
      confirmationLinks: [],
      lastMessage: null,
      registrationId: 'reg-reset',
      passwordSalt: 'sal-antigo',
      passwordHash: 'resumo-antigo',
    };
    let httpMock: HttpTestingController;

    beforeEach(() => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          { provide: AUTH_API_URL, useValue: baseUrl },
          { provide: SUPABASE_CLIENT, useValue: createFakeSupabase().client },
          { provide: AUTH_CLOCK, useValue: () => now },
          { provide: AUTH_TOKEN_GENERATOR, useValue: () => 'reset-token' },
        ],
      });

      service = TestBed.inject(AuthService);
      httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
      httpMock.verify();
    });

    function answerFindAccountByEmail(accounts: MockAuthAccount[]): void {
      const findAccount = httpMock.expectOne(
        (req) => req.method === 'GET' && req.url === `${baseUrl}/mockAuthAccounts`,
      );
      expect(findAccount.request.params.get('email')).toBe('ana@exemplo.com');
      findAccount.flush(accounts);
    }

    function expectNoWrites(): void {
      httpMock.expectNone((req) => req.method === 'POST' || req.method === 'PATCH');
    }

    it('should send the demo message with a 1h reset link for an existing account (CA1)', () => {
      let result: PasswordResetRequestResult | undefined;
      service.requestPasswordReset('  Ana@Exemplo.com ').subscribe((res) => {
        result = res;
      });

      answerFindAccountByEmail([existingAccount]);
      const patch = httpMock.expectOne({
        method: 'PATCH',
        url: `${baseUrl}/mockAuthAccounts/acc-reset`,
      });
      expect(patch.request.body).toEqual({
        passwordResetLinks: [
          {
            token: 'reset-token',
            issuedAt: '2026-12-06T12:00:00.000Z',
            expiresAt: '2026-12-06T13:00:00.000Z',
            status: 'active',
          },
        ],
      });
      patch.flush({ ...existingAccount, ...patch.request.body });

      expect(result).toEqual({
        demoMessage: {
          recipient: 'ana@exemplo.com',
          link: '/auth/reset-password?token=reset-token',
          sentAt: '2026-12-06T12:00:00.000Z',
        },
      });
    });

    it('should answer without a demo message and write nothing for an e-mail without account (CA5)', () => {
      let result: PasswordResetRequestResult | undefined;
      service.requestPasswordReset('ana@exemplo.com').subscribe((res) => {
        result = res;
      });

      answerFindAccountByEmail([]);

      expectNoWrites();
      expect(result).toEqual({ demoMessage: null });
    });

    it('should fail with RESET_REQUEST_FAILED on the simulated failure without writing, then allow retrying (CA6)', () => {
      service.setSimulateDeliveryFailure(true);

      let caughtError: unknown;
      service
        .requestPasswordReset('ana@exemplo.com')
        .subscribe({ error: (error: unknown) => (caughtError = error) });

      httpMock.expectNone(`${baseUrl}/mockAuthAccounts`);
      expectNoWrites();
      expect(caughtError).toEqual(resetRequestFailed);

      service.setSimulateDeliveryFailure(false);
      let result: PasswordResetRequestResult | undefined;
      service.requestPasswordReset('ana@exemplo.com').subscribe((res) => {
        result = res;
      });

      answerFindAccountByEmail([existingAccount]);
      const patch = httpMock.expectOne({
        method: 'PATCH',
        url: `${baseUrl}/mockAuthAccounts/acc-reset`,
      });
      patch.flush({ ...existingAccount, ...patch.request.body });
      expect(result?.demoMessage?.link).toBe('/auth/reset-password?token=reset-token');
    });

    it('should turn a server error and a lost connection into RESET_REQUEST_FAILED (CA6)', () => {
      let serverError: unknown;
      service
        .requestPasswordReset('ana@exemplo.com')
        .subscribe({ error: (error: unknown) => (serverError = error) });
      httpMock
        .expectOne((req) => req.method === 'GET' && req.url === `${baseUrl}/mockAuthAccounts`)
        .flush('erro', { status: 500, statusText: 'Internal Server Error' });

      let lostConnection: unknown;
      service
        .requestPasswordReset('ana@exemplo.com')
        .subscribe({ error: (error: unknown) => (lostConnection = error) });
      answerFindAccountByEmail([existingAccount]);
      httpMock
        .expectOne({ method: 'PATCH', url: `${baseUrl}/mockAuthAccounts/acc-reset` })
        .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

      expect(serverError).toEqual(resetRequestFailed);
      expect(lostConnection).toEqual(resetRequestFailed);
    });

    it('should turn a timeout into RESET_REQUEST_FAILED after 15 seconds (CA6)', () => {
      vi.useFakeTimers();
      try {
        let caughtError: unknown;
        service
          .requestPasswordReset('ana@exemplo.com')
          .subscribe({ error: (error: unknown) => (caughtError = error) });
        const findAccount = httpMock.expectOne(
          (req) => req.method === 'GET' && req.url === `${baseUrl}/mockAuthAccounts`,
        );

        vi.advanceTimersByTime(14_999);
        expect(caughtError).toBeUndefined();

        vi.advanceTimersByTime(1);
        expect(caughtError).toEqual(resetRequestFailed);
        expect(findAccount.cancelled).toBe(true);
        expectNoWrites();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('US03 — Conferir o link e trocar a senha (CA2, CA3, CA4, CA6, CA9)', () => {
    const baseUrl = 'http://localhost:3000';
    const now = new Date('2026-12-06T12:00:00.000Z');
    const oldPassword = 'senhaAntiga123';
    const newPassword = 'novaSenha456';
    const resetFailed: AuthError = {
      code: 'RESET_FAILED',
      message:
        'Não foi possível salvar a nova senha. Sua senha anterior continua valendo. Toque em "Salvar nova senha" de novo.',
    };
    const resetUnknown: AuthError = {
      code: 'RESET_UNKNOWN',
      message:
        'Não conseguimos confirmar se a senha foi alterada. Tente entrar com a nova senha. Se não funcionar, peça outro link.',
    };
    const resetCheckFailed: AuthError = {
      code: 'RESET_CHECK_FAILED',
      message: 'Não foi possível conferir o link agora. Verifique sua conexão e tente de novo.',
    };
    const activeLink = {
      token: 'reset-active',
      issuedAt: '2026-12-06T11:30:00.000Z',
      expiresAt: '2026-12-06T12:30:00.000Z',
      status: 'active' as const,
    };
    // E-mail pendente e conta bloqueada: a troca não pode mudar nenhum dos dois (CA3).
    let storedAccount: MockAuthAccount;
    let httpMock: HttpTestingController;

    beforeEach(async () => {
      storedAccount = {
        id: 'acc-reset',
        email: 'ana@exemplo.com',
        emailConfirmedAt: null,
        confirmationLinks: [],
        lastMessage: null,
        registrationId: 'reg-reset',
        passwordSalt: 'sal-antigo',
        passwordHash: await hashPassword(oldPassword, 'sal-antigo'),
        blockedUntil: '2026-12-10T12:00:00.000Z',
        passwordResetLinks: [activeLink],
      };

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          { provide: AUTH_API_URL, useValue: baseUrl },
          { provide: SUPABASE_CLIENT, useValue: createFakeSupabase().client },
          { provide: AUTH_CLOCK, useValue: () => now },
        ],
      });

      service = TestBed.inject(AuthService);
      httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
      httpMock.verify();
    });

    function answerFindAccounts(accounts: MockAuthAccount[]): void {
      httpMock
        .expectOne((req) => req.method === 'GET' && req.url === `${baseUrl}/mockAuthAccounts`)
        .flush(accounts);
    }

    function expectResetPatch() {
      return vi.waitFor(() =>
        httpMock.expectOne({ method: 'PATCH', url: `${baseUrl}/mockAuthAccounts/acc-reset` }),
      );
    }

    function expectNoWrites(): void {
      httpMock.expectNone((req) => req.method === 'POST' || req.method === 'PATCH');
    }

    describe('checkPasswordResetToken (CA4)', () => {
      it('should say valid for the active link issued less than 1 hour ago', async () => {
        const status = firstValueFrom(service.checkPasswordResetToken('reset-active'));
        answerFindAccounts([storedAccount]);

        await expect(status).resolves.toBe('valid');
        expectNoWrites();
      });

      it.each([
        { label: 'an unknown token', token: 'reset-unknown', link: {} },
        {
          label: 'a superseded link',
          token: 'reset-active',
          link: { status: 'superseded' as const },
        },
        { label: 'a used link', token: 'reset-active', link: { status: 'used' as const } },
        {
          label: 'a link issued 1 hour ago or more',
          token: 'reset-active',
          link: { issuedAt: '2026-12-06T11:00:00.000Z', expiresAt: '2026-12-06T12:00:00.000Z' },
        },
      ])('should say invalid for $label', async ({ token, link }) => {
        const status = firstValueFrom(service.checkPasswordResetToken(token));
        answerFindAccounts([
          { ...storedAccount, passwordResetLinks: [{ ...activeLink, ...link }] },
        ]);

        await expect(status).resolves.toBe('invalid');
        expectNoWrites();
      });

      it('should say invalid for an empty token without asking the server', async () => {
        await expect(firstValueFrom(service.checkPasswordResetToken(''))).resolves.toBe('invalid');
        httpMock.expectNone(`${baseUrl}/mockAuthAccounts`);
      });

      it('should turn a server error and a lost connection into RESET_CHECK_FAILED', async () => {
        const serverError = firstValueFrom(service.checkPasswordResetToken('reset-active'));
        httpMock
          .expectOne(`${baseUrl}/mockAuthAccounts`)
          .flush('erro', { status: 500, statusText: 'Internal Server Error' });
        await expect(serverError).rejects.toEqual(resetCheckFailed);

        const lostConnection = firstValueFrom(service.checkPasswordResetToken('reset-active'));
        httpMock
          .expectOne(`${baseUrl}/mockAuthAccounts`)
          .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
        await expect(lostConnection).rejects.toEqual(resetCheckFailed);
        expectNoWrites();
      });

      it('should turn a timeout after 15 seconds into RESET_CHECK_FAILED', () => {
        vi.useFakeTimers();
        try {
          let caughtError: unknown;
          service
            .checkPasswordResetToken('reset-active')
            .subscribe({ error: (error: unknown) => (caughtError = error) });
          const findAccounts = httpMock.expectOne(`${baseUrl}/mockAuthAccounts`);

          vi.advanceTimersByTime(14_999);
          expect(caughtError).toBeUndefined();

          vi.advanceTimersByTime(1);
          expect(caughtError).toEqual(resetCheckFailed);
          expect(findAccounts.cancelled).toBe(true);
        } finally {
          vi.useRealTimers();
        }
      });

      it('should let an internal defect through without disguising it', async () => {
        const defect = new TypeError('defeito interno');
        vi.spyOn(TestBed.inject(MockAuthData), 'findUsablePasswordResetLink').mockReturnValue(
          throwError(() => defect),
        );

        await expect(firstValueFrom(service.checkPasswordResetToken('reset-active'))).rejects.toBe(
          defect,
        );
      });
    });

    describe('resetPassword', () => {
      it('should save a new salt and hash with the link as used in a single PATCH, without signing in (CA2)', async () => {
        const result = firstValueFrom(service.resetPassword('reset-active', newPassword));
        answerFindAccounts([storedAccount]);

        const patch = await expectResetPatch();
        const body = patch.request.body as Partial<MockAuthAccount>;
        expect(Object.keys(body).sort()).toEqual([
          'passwordHash',
          'passwordResetLinks',
          'passwordSalt',
        ]);
        expect(body.passwordSalt).not.toBe('sal-antigo');
        expect(body.passwordHash).toBe(await hashPassword(newPassword, body.passwordSalt!));
        expect(body.passwordResetLinks).toEqual([{ ...activeLink, status: 'used' }]);
        expect(JSON.stringify(body)).not.toContain(newPassword);
        patch.flush({ ...storedAccount, ...body });

        await expect(result).resolves.toBe('reset');
        expect(service.isSignedIn()).toBe(false);
        expect(service.currentUser()).toBeNull();
        expect(service.currentAccount()).toBeNull();
        expect(localStorage.getItem(SESSION_KEY)).toBeNull();
        expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
      });

      // TODO #22: a redefinição segue simulada só para as contas de demonstração, que não
      // entram mais pelo login (agora no Supabase); por isso a prova é o que foi gravado.
      it('should save a digest that fits the new password and not the old one, keeping pending e-mail and block (CA3)', async () => {
        const result = firstValueFrom(service.resetPassword('reset-active', newPassword));
        answerFindAccounts([storedAccount]);
        const patch = await expectResetPatch();
        const body = patch.request.body as Partial<MockAuthAccount>;
        const savedAccount = { ...storedAccount, ...body };
        patch.flush(savedAccount);
        await result;

        expect(savedAccount.passwordHash).toBe(
          await hashPassword(newPassword, savedAccount.passwordSalt!),
        );
        expect(savedAccount.passwordHash).not.toBe(
          await hashPassword(oldPassword, savedAccount.passwordSalt!),
        );
        expect(savedAccount.emailConfirmedAt).toBeNull();
        expect(savedAccount.blockedUntil).toBe('2026-12-10T12:00:00.000Z');
      });

      it.each([
        { label: 'an unknown token', token: 'reset-unknown', link: {} },
        {
          label: 'a superseded link',
          token: 'reset-active',
          link: { status: 'superseded' as const },
        },
        { label: 'a used link', token: 'reset-active', link: { status: 'used' as const } },
        {
          label: 'a link that expired with the screen open',
          token: 'reset-active',
          link: { issuedAt: '2026-12-06T11:00:00.000Z', expiresAt: '2026-12-06T12:00:00.000Z' },
        },
      ])('should answer invalid and write nothing for $label (CA4)', async ({ token, link }) => {
        const result = firstValueFrom(service.resetPassword(token, newPassword));
        answerFindAccounts([
          { ...storedAccount, passwordResetLinks: [{ ...activeLink, ...link }] },
        ]);

        await expect(result).resolves.toBe('invalid');
        expectNoWrites();
      });

      it('should turn a server error on the PATCH into RESET_FAILED and allow retrying (CA6)', async () => {
        const failed = firstValueFrom(service.resetPassword('reset-active', newPassword));
        answerFindAccounts([storedAccount]);
        (await expectResetPatch()).flush('erro', {
          status: 500,
          statusText: 'Internal Server Error',
        });
        await expect(failed).rejects.toEqual(resetFailed);

        const retry = firstValueFrom(service.resetPassword('reset-active', newPassword));
        answerFindAccounts([storedAccount]);
        const patch = await expectResetPatch();
        patch.flush({ ...storedAccount, ...(patch.request.body as object) });
        await expect(retry).resolves.toBe('reset');
      });

      it('should turn a failure before the PATCH into RESET_FAILED (CA6)', async () => {
        const serverError = firstValueFrom(service.resetPassword('reset-active', newPassword));
        httpMock
          .expectOne(`${baseUrl}/mockAuthAccounts`)
          .flush('erro', { status: 500, statusText: 'Internal Server Error' });
        await expect(serverError).rejects.toEqual(resetFailed);

        const lostConnection = firstValueFrom(service.resetPassword('reset-active', newPassword));
        httpMock
          .expectOne(`${baseUrl}/mockAuthAccounts`)
          .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
        await expect(lostConnection).rejects.toEqual(resetFailed);
        expectNoWrites();
      });

      it('should turn a lost connection during the PATCH into RESET_UNKNOWN (CA9)', async () => {
        const result = firstValueFrom(service.resetPassword('reset-active', newPassword));
        answerFindAccounts([storedAccount]);
        (await expectResetPatch()).error(new ProgressEvent('error'), {
          status: 0,
          statusText: 'Unknown Error',
        });

        await expect(result).rejects.toEqual(resetUnknown);
      });

      it('should turn a timeout after 15 seconds into RESET_UNKNOWN (CA9)', async () => {
        vi.useFakeTimers();
        try {
          let caughtError: unknown;
          service
            .resetPassword('reset-active', newPassword)
            .subscribe({ error: (error: unknown) => (caughtError = error) });
          answerFindAccounts([storedAccount]);
          const patch = await expectResetPatch();

          vi.advanceTimersByTime(14_000);
          expect(caughtError).toBeUndefined();

          vi.advanceTimersByTime(1_000);
          expect(caughtError).toEqual(resetUnknown);
          expect(patch.cancelled).toBe(true);
        } finally {
          vi.useRealTimers();
        }
      });
    });
  });
});
