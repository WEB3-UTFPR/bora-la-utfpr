import { TestBed } from '@angular/core/testing';
import { ErrorHandler } from '@angular/core';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom, NEVER, Observable, of, throwError } from 'rxjs';
import { AccountPermissions, AuthService, deriveAccountPermissions, ResendResult } from './auth';
import { AUTH_CLOCK } from './auth-clock';
import { AUTH_API_URL, AUTH_TOKEN_GENERATOR, MockAuthData } from './mock-auth-data';
import { hashPassword } from './password-hash';
import { SESSION_KEY } from './session-store';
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
      providers: [AuthService, { provide: MockAuthData, useValue: mockAuthData }],
    });

    service = TestBed.inject(AuthService);
  });

  afterEach(() => {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  });

  describe('CA1 — Cadastro de conta como passageiro com e-mail pendente', () => {
    it('should create mock account and passenger user profile without persisting password', () => {
      const payload: SignUpPayload = {
        firstName: 'Ana',
        lastName: 'Paula',
        email: 'ana.paula@provedor-publico.com',
        password: 'senhaSegura123',
      };

      const mockAccount: MockAuthAccount = {
        id: 'account-1',
        email: 'ana.paula@provedor-publico.com',
        emailConfirmedAt: null,
        confirmationLinks: [],
        lastMessage: null,
        registrationId: 'reg-1',
      };

      const mockUser: User = {
        id: 'user-1',
        firstName: 'Ana',
        lastName: 'Paula',
        authUserId: 'account-1',
        recoveryStreak: 0,
        infractionCount: 0,
        blockCount: 0,
      };

      const updatedAccount: MockAuthAccount = {
        ...mockAccount,
        confirmationLinks: [
          {
            token: 'tok-1',
            issuedAt: '2026-11-27T12:00:00.000Z',
            expiresAt: '2026-11-28T12:00:00.000Z',
            status: 'active',
          },
        ],
        lastMessage: {
          recipient: 'ana.paula@provedor-publico.com',
          link: '/auth/confirm-email?token=tok-1',
          sentAt: '2026-11-27T12:00:00.000Z',
        },
      };

      mockAuthData.registerOrReconcileAccount.mockReturnValue(
        of({
          status: 'created',
          authAccount: mockAccount,
          user: mockUser,
        }),
      );
      mockAuthData.sendConfirmationMessage.mockReturnValue(of(updatedAccount));

      let result: SignUpResult | undefined;
      service.signUp(payload).subscribe((res) => {
        result = res;
      });

      expect(mockAuthData.registerOrReconcileAccount).toHaveBeenCalledWith({
        firstName: 'Ana',
        lastName: 'Paula',
        email: 'ana.paula@provedor-publico.com',
        password: 'senhaSegura123',
        registrationId: expect.any(String),
      });
      expect(mockAuthData.sendConfirmationMessage).toHaveBeenCalledWith(mockAccount);

      expect(result).toBeDefined();
      expect(result?.user).toEqual(mockUser);
      expect(result?.authAccount).toEqual(updatedAccount);
      expect(result?.deliveryStatus).toBe('delivered');
      expect(service.currentUser()).toEqual(mockUser);
      expect(service.currentAccount()).toEqual(updatedAccount);
      expect(service.lastDeliveryStatus()).toBe('delivered');
      expect(service.isEmailConfirmed()).toBe(false);
    });
  });

  describe('CA10 — Resumo da senha gravado pelo cadastro', () => {
    const baseUrl = 'http://localhost:3000';
    let httpMock: HttpTestingController;

    beforeEach(() => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          { provide: AUTH_API_URL, useValue: baseUrl },
        ],
      });

      service = TestBed.inject(AuthService);
      httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
      httpMock.verify();
    });

    it('should store salt and digest in mockAuthAccounts and keep the password out of both POSTs', async () => {
      let result: SignUpResult | undefined;
      service
        .signUp({
          firstName: 'Ana',
          lastName: 'Paula',
          email: 'ana.paula@provedor-publico.com',
          password: 'senhaSegura123',
        })
        .subscribe((res) => {
          result = res;
        });

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([]);

      const postAccount = await vi.waitFor(() =>
        httpMock.expectOne({ method: 'POST', url: `${baseUrl}/mockAuthAccounts` }),
      );
      const accountBody = postAccount.request.body as MockAuthAccount & { password?: unknown };
      expect(accountBody.passwordSalt).toEqual(expect.any(String));
      expect(accountBody.passwordHash).toBe(
        await hashPassword('senhaSegura123', accountBody.passwordSalt!),
      );
      expect(accountBody.password).toBeUndefined();
      expect(JSON.stringify(accountBody)).not.toContain('senhaSegura123');
      postAccount.flush(accountBody);

      const postUser = httpMock.expectOne({ method: 'POST', url: `${baseUrl}/users` });
      const userBody = postUser.request.body as Record<string, unknown>;
      expect(userBody['password']).toBeUndefined();
      expect(userBody['passwordHash']).toBeUndefined();
      expect(userBody['passwordSalt']).toBeUndefined();
      expect(JSON.stringify(userBody)).not.toContain('senhaSegura123');
      postUser.flush(userBody);

      const sendMessage = httpMock.expectOne(`${baseUrl}/mockAuthAccounts/${accountBody.id}`);
      expect(sendMessage.request.method).toBe('PATCH');
      sendMessage.flush({ ...accountBody, ...sendMessage.request.body });

      expect(result?.deliveryStatus).toBe('delivered');
      expect(result?.authAccount.passwordHash).toBe(accountBody.passwordHash);
    });
  });

  describe('CA11 — Falha no primeiro envio simulado', () => {
    it('should keep account pending and return failed deliveryStatus when simulated failure is enabled', () => {
      const payload: SignUpPayload = {
        firstName: 'Ana',
        lastName: 'Paula',
        email: 'ana@exemplo.com',
        password: 'senhaSegura123',
      };

      const mockAccount: MockAuthAccount = {
        id: 'account-2',
        email: 'ana@exemplo.com',
        emailConfirmedAt: null,
        confirmationLinks: [],
        lastMessage: null,
        registrationId: 'reg-2',
      };

      const mockUser: User = {
        id: 'user-2',
        firstName: 'Ana',
        lastName: 'Paula',
        authUserId: 'account-2',
        recoveryStreak: 0,
        infractionCount: 0,
        blockCount: 0,
      };

      mockAuthData.registerOrReconcileAccount.mockReturnValue(
        of({
          status: 'created',
          authAccount: mockAccount,
          user: mockUser,
        }),
      );

      service.setSimulateDeliveryFailure(true);

      let result: SignUpResult | undefined;
      service.signUp(payload).subscribe((res) => {
        result = res;
      });

      expect(mockAuthData.sendConfirmationMessage).not.toHaveBeenCalled();
      expect(result?.deliveryStatus).toBe('failed');
      expect(result?.authAccount.emailConfirmedAt).toBeNull();
      expect(result?.authAccount.lastMessage).toBeNull();
      expect(service.currentAccount()).toEqual(mockAccount);
      expect(service.lastDeliveryStatus()).toBe('failed');
      expect(service.isEmailConfirmed()).toBe(false);
    });
  });

  describe('CA13 — Falha de rede durante o envio', () => {
    it('should normalize network failures into standard AuthError with Portuguese message', () => {
      const payload: SignUpPayload = {
        firstName: 'Ana',
        lastName: 'Paula',
        email: 'ana@exemplo.com',
        password: 'senhaSegura123',
      };

      mockAuthData.registerOrReconcileAccount.mockReturnValue(
        throwError(() => new Error('Failed to fetch')),
      );

      let caughtError: AuthError | undefined;
      service.signUp(payload).subscribe({
        next: () => {
          throw new Error('Should have failed');
        },
        error: (err: AuthError) => {
          caughtError = err;
        },
      });

      expect(caughtError).toBeDefined();
      expect(caughtError?.code).toBe('NETWORK_ERROR');
      expect(caughtError?.message).toContain('Não foi possível concluir o cadastro');
    });
  });

  describe('CA12 — Retomar uma tentativa com resultado desconhecido', () => {
    const payload: SignUpPayload = {
      firstName: 'Ana',
      lastName: 'Paula',
      email: 'ana@exemplo.com',
      password: 'senhaSegura123',
    };

    it('should report an unknown outcome on timeout without claiming failure or success', () => {
      vi.useFakeTimers();
      try {
        mockAuthData.registerOrReconcileAccount.mockReturnValue(NEVER);

        let result: SignUpResult | undefined;
        let caughtError: AuthError | undefined;
        service.signUp(payload).subscribe({
          next: (res) => {
            result = res;
          },
          error: (err: AuthError) => {
            caughtError = err;
          },
        });

        vi.advanceTimersByTime(14_999);
        expect(caughtError).toBeUndefined();
        expect(result).toBeUndefined();

        vi.advanceTimersByTime(1);
        expect(result).toBeUndefined();
        expect(caughtError).toBeDefined();
        expect(caughtError?.code).toBe('UNKNOWN_OUTCOME');
        expect(caughtError?.message).toContain('Não foi possível confirmar');
        expect(caughtError?.message).not.toContain('falhou');
        expect(caughtError?.message).not.toContain('concluído com sucesso');
        expect(service.currentUser()).toBeNull();
        expect(service.currentAccount()).toBeNull();
        expect(service.lastDeliveryStatus()).toBe('unknown');
        expect(mockAuthData.registerOrReconcileAccount).toHaveBeenCalledTimes(1);
      } finally {
        vi.useRealTimers();
      }
    });

    it('should propagate a data-layer unknown result without claiming failure or success', () => {
      mockAuthData.registerOrReconcileAccount.mockReturnValue(
        throwError(
          () =>
            ({
              code: 'UNKNOWN_OUTCOME',
              message:
                'Não foi possível confirmar se o cadastro foi concluído. Tente novamente e, se a conta já existir, siga a orientação de acesso ou reenvio.',
            }) satisfies AuthError,
        ),
      );

      let caughtError: AuthError | undefined;
      service.signUp(payload).subscribe({
        error: (err: AuthError) => {
          caughtError = err;
        },
      });

      expect(caughtError?.code).toBe('UNKNOWN_OUTCOME');
      expect(caughtError?.message).toContain('Não foi possível confirmar');
      expect(service.lastDeliveryStatus()).toBe('unknown');
      expect(service.currentAccount()).toBeNull();
      expect(service.currentUser()).toBeNull();
    });

    it('should allow retry after unknown outcome and reuse existing-account guidance without duplication', () => {
      mockAuthData.registerOrReconcileAccount.mockReturnValueOnce(
        throwError(
          () =>
            ({
              code: 'UNKNOWN_OUTCOME',
              message: 'Não foi possível confirmar se o cadastro foi concluído.',
            }) satisfies AuthError,
        ),
      );

      let firstError: AuthError | undefined;
      service.signUp(payload).subscribe({
        error: (err: AuthError) => {
          firstError = err;
        },
      });
      expect(firstError?.code).toBe('UNKNOWN_OUTCOME');

      const firstCallPayload = mockAuthData.registerOrReconcileAccount.mock.calls[0][0] as {
        registrationId?: string;
      };
      expect(firstCallPayload.registrationId).toEqual(expect.any(String));

      const pendingAccount: MockAuthAccount = {
        id: 'acc-existing',
        email: 'ana@exemplo.com',
        emailConfirmedAt: null,
        confirmationLinks: [],
        lastMessage: null,
        registrationId: 'reg-existing',
      };
      const existingUser: User = {
        id: 'user-existing',
        firstName: 'Ana',
        lastName: 'Paula',
        authUserId: 'acc-existing',
        recoveryStreak: 0,
        infractionCount: 0,
        blockCount: 0,
      };

      mockAuthData.registerOrReconcileAccount.mockReturnValueOnce(
        of({
          status: 'existing-pending',
          authAccount: pendingAccount,
          user: existingUser,
        }),
      );

      let secondError: AuthError | undefined;
      service.signUp(payload).subscribe({
        error: (err: AuthError) => {
          secondError = err;
        },
      });

      const secondCallPayload = mockAuthData.registerOrReconcileAccount.mock.calls[1][0] as {
        registrationId?: string;
      };
      expect(secondCallPayload.registrationId).toBe(firstCallPayload.registrationId);

      expect(secondError?.code).toBe('EMAIL_ALREADY_EXISTS_PENDING');
      expect(service.currentAccount()).toEqual(pendingAccount);
      expect(service.currentUser()).toEqual(existingUser);
      expect(mockAuthData.sendConfirmationMessage).not.toHaveBeenCalled();
      expect(mockAuthData.createAccount).not.toHaveBeenCalled();
      expect(mockAuthData.createUser).not.toHaveBeenCalled();
    });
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

  describe('CA7 — Impedir a duplicação de uma conta existente', () => {
    const payload: SignUpPayload = {
      firstName: 'Ana',
      lastName: 'Paula',
      email: '  ANA@EXEMPLO.COM  ',
      password: 'senhaSegura123',
    };

    const existingUser: User = {
      id: 'user-existing',
      firstName: 'Ana',
      lastName: 'Paula',
      authUserId: 'acc-existing',
      recoveryStreak: 0,
      infractionCount: 0,
      blockCount: 0,
    };

    it('should guide access to existing account without creating a duplicate when account is already confirmed', () => {
      const confirmedAccount: MockAuthAccount = {
        id: 'acc-existing',
        email: 'ana@exemplo.com',
        emailConfirmedAt: '2026-11-27T12:00:00.000Z',
        confirmationLinks: [],
        lastMessage: null,
        registrationId: 'reg-existing',
      };

      mockAuthData.registerOrReconcileAccount.mockReturnValue(
        of({
          status: 'existing-confirmed',
          authAccount: confirmedAccount,
          user: existingUser,
        }),
      );

      let caughtError: AuthError | undefined;
      service.signUp(payload).subscribe({
        error: (err: AuthError) => {
          caughtError = err;
        },
      });

      expect(mockAuthData.sendConfirmationMessage).not.toHaveBeenCalled();
      expect(caughtError?.code).toBe('EMAIL_ALREADY_EXISTS');
      expect(caughtError?.message).toContain('Acesse sua conta existente');
      expect(caughtError?.fieldErrors?.['email']).toBeDefined();
      expect(service.currentAccount()).toBeNull();
    });

    it('should expose pending existing account for resend and guide access without creating a duplicate', () => {
      const pendingAccount: MockAuthAccount = {
        id: 'acc-existing',
        email: 'ana@exemplo.com',
        emailConfirmedAt: null,
        confirmationLinks: [],
        lastMessage: null,
        registrationId: 'reg-existing',
      };

      mockAuthData.registerOrReconcileAccount.mockReturnValue(
        of({
          status: 'existing-pending',
          authAccount: pendingAccount,
          user: existingUser,
        }),
      );

      let caughtError: AuthError | undefined;
      service.signUp(payload).subscribe({
        error: (err: AuthError) => {
          caughtError = err;
        },
      });

      expect(mockAuthData.sendConfirmationMessage).not.toHaveBeenCalled();
      expect(caughtError?.code).toBe('EMAIL_ALREADY_EXISTS_PENDING');
      expect(caughtError?.message).toContain('Acesse sua conta existente');
      expect(caughtError?.message).toContain('reenvio');
      expect(service.currentAccount()).toEqual(pendingAccount);
      expect(service.currentUser()).toEqual(existingUser);
      expect(service.isEmailConfirmed()).toBe(false);
    });
  });

  describe('US02 — Entrar com e-mail e senha (CA1, CA5, CA6, CA7)', () => {
    const now = new Date('2026-12-06T12:00:00.000Z');
    const password = 'demo1234';
    const salt = 'sal-demo-motorista';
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
      id: 'user-demo-1',
      firstName: 'Marina',
      lastName: 'Demo',
      authUserId: 'auth-demo-driver',
      recoveryStreak: 0,
      infractionCount: 0,
      blockCount: 0,
    };

    let confirmedAccount: MockAuthAccount;
    let signInData: {
      findAccountByEmail: ReturnType<typeof vi.fn>;
      findUserByAuthUserId: ReturnType<typeof vi.fn>;
      registerOrReconcileAccount: ReturnType<typeof vi.fn>;
      sendConfirmationMessage: ReturnType<typeof vi.fn>;
      confirmEmail: ReturnType<typeof vi.fn>;
      resendConfirmationByToken: ReturnType<typeof vi.fn>;
    };

    beforeAll(async () => {
      confirmedAccount = {
        id: 'auth-demo-driver',
        email: 'motorista@demo.boralautfpr.com.br',
        emailConfirmedAt: '2026-11-27T12:00:00.000Z',
        confirmationLinks: [],
        lastMessage: null,
        registrationId: 'reg-auth-demo-driver',
        passwordSalt: salt,
        passwordHash: await hashPassword(password, salt),
        blockedUntil: null,
      };
    });

    beforeEach(() => {
      signInData = {
        findAccountByEmail: vi.fn(),
        findUserByAuthUserId: vi.fn(),
        registerOrReconcileAccount: vi.fn(),
        sendConfirmationMessage: vi.fn(),
        confirmEmail: vi.fn(),
        resendConfirmationByToken: vi.fn(),
      };

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          AuthService,
          { provide: MockAuthData, useValue: signInData },
          { provide: AUTH_CLOCK, useValue: () => now },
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
      throw new Error('A entrada deveria ter falhado.');
    }

    async function signInAs(account: MockAuthAccount, user: User): Promise<void> {
      signInData.findAccountByEmail.mockReturnValueOnce(of(account));
      signInData.findUserByAuthUserId.mockReturnValueOnce(of(user));
      await firstValueFrom(service.signIn({ email: account.email, password, rememberMe: false }));
    }

    function expectSignedOut(): void {
      expect(service.currentAccount()).toBeNull();
      expect(service.currentUser()).toBeNull();
      expect(service.isSignedIn()).toBe(false);
    }

    it('should sign in with the right e-mail and password and fill the account and profile signals (CA1)', async () => {
      signInData.findAccountByEmail.mockReturnValue(of(confirmedAccount));
      signInData.findUserByAuthUserId.mockReturnValue(of(driverUser));

      const result: User = await firstValueFrom(
        service.signIn({
          email: '  Motorista@Demo.BoraLaUTFPR.com.br ',
          password,
          rememberMe: true,
        }),
      );

      expect(signInData.findAccountByEmail).toHaveBeenCalledWith(
        'motorista@demo.boralautfpr.com.br',
      );
      expect(signInData.findUserByAuthUserId).toHaveBeenCalledWith('auth-demo-driver');
      // A tela recebe só o perfil: nada da conta (resumo, sal, links) sai do serviço.
      expect(result).toEqual(driverUser);
      expect(JSON.stringify(result)).not.toContain(confirmedAccount.passwordHash);
      expect(JSON.stringify(result)).not.toContain(salt);
      expect(service.currentAccount()).toEqual(confirmedAccount);
      expect(service.currentUser()).toEqual(driverUser);
      expect(service.isSignedIn()).toBe(true);
      expect(service.isBlocked()).toBe(false);
      expect(service.canDrive()).toBe(true);
      expect(service.permissions()).toEqual({
        searchTrips: { allowed: true, reason: null },
        requestRide: { allowed: true, reason: null },
        offerRide: { allowed: true, reason: null },
      } satisfies AccountPermissions);
      expect(JSON.stringify(service.currentAccount())).not.toContain(password);
      expect(JSON.stringify(service.currentUser())).not.toContain(password);
      expect(JSON.stringify(result)).not.toContain(password);
    });

    it('should give the same INVALID_CREDENTIALS for an unknown e-mail, a wrong password and an account without a password digest (CA5)', async () => {
      // Conta criada pela US01 antes desta história: sem resumo da senha.
      const accountWithoutDigest: MockAuthAccount = { ...confirmedAccount };
      delete accountWithoutDigest.passwordHash;
      delete accountWithoutDigest.passwordSalt;

      signInData.findAccountByEmail.mockReturnValueOnce(of(null));
      const unknownEmail = await captureError(
        service.signIn({ email: 'ninguem@exemplo.com', password, rememberMe: false }),
      );

      signInData.findAccountByEmail.mockReturnValueOnce(of(confirmedAccount));
      const wrongPassword = await captureError(
        service.signIn({
          email: confirmedAccount.email,
          password: 'senhaErrada',
          rememberMe: false,
        }),
      );

      signInData.findAccountByEmail.mockReturnValueOnce(of(accountWithoutDigest));
      const withoutDigest = await captureError(
        service.signIn({ email: confirmedAccount.email, password, rememberMe: false }),
      );

      expect(unknownEmail).toEqual(invalidCredentials);
      expect(wrongPassword).toEqual(invalidCredentials);
      expect(withoutDigest).toEqual(invalidCredentials);
      expect(signInData.findUserByAuthUserId).not.toHaveBeenCalled();
      expectSignedOut();
    });

    it('should turn a network failure and a server error into SIGN_IN_FAILED without filling the signals (CA7)', async () => {
      signInData.findAccountByEmail.mockReturnValueOnce(
        throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' })),
      );
      const networkFailure = await captureError(
        service.signIn({ email: confirmedAccount.email, password, rememberMe: false }),
      );

      signInData.findAccountByEmail.mockReturnValueOnce(of(confirmedAccount));
      signInData.findUserByAuthUserId.mockReturnValueOnce(
        throwError(
          () => new HttpErrorResponse({ status: 500, statusText: 'Internal Server Error' }),
        ),
      );
      const serverError = await captureError(
        service.signIn({ email: confirmedAccount.email, password, rememberMe: false }),
      );

      expect(networkFailure).toEqual(signInFailed);
      expect(serverError).toEqual(signInFailed);
      expectSignedOut();
    });

    it('should turn a timeout into SIGN_IN_FAILED after 15 seconds (CA7)', () => {
      vi.useFakeTimers();
      try {
        signInData.findAccountByEmail.mockReturnValue(NEVER);

        let caughtError: unknown;
        service
          .signIn({ email: confirmedAccount.email, password, rememberMe: false })
          .subscribe({ error: (error: unknown) => (caughtError = error) });

        vi.advanceTimersByTime(14_999);
        expect(caughtError).toBeUndefined();

        vi.advanceTimersByTime(1);
        expect(caughtError).toEqual(signInFailed);
        expectSignedOut();
      } finally {
        vi.useRealTimers();
      }
    });

    it('should treat an account without a profile as SIGN_IN_FAILED without filling the signals', async () => {
      signInData.findAccountByEmail.mockReturnValue(of(confirmedAccount));
      signInData.findUserByAuthUserId.mockReturnValue(of(null));

      const error = await captureError(
        service.signIn({ email: confirmedAccount.email, password, rememberMe: false }),
      );

      expect(error).toEqual(signInFailed);
      expectSignedOut();
    });

    it('should let an internal defect through without disguising it', async () => {
      const defect = new TypeError('defeito interno');
      signInData.findAccountByEmail.mockReturnValue(throwError(() => defect));

      const error = await captureError(
        service.signIn({ email: confirmedAccount.email, password, rememberMe: false }),
      );

      expect(error).toBe(defect);
      expectSignedOut();
    });

    it('should limit a pending account to trip search and keep it off driving (CA6)', async () => {
      const pendingAccount: MockAuthAccount = { ...confirmedAccount, emailConfirmedAt: null };
      signInData.findAccountByEmail.mockReturnValue(of(pendingAccount));
      signInData.findUserByAuthUserId.mockReturnValue(of(driverUser));

      await firstValueFrom(
        service.signIn({ email: confirmedAccount.email, password, rememberMe: false }),
      );

      expect(service.isSignedIn()).toBe(true);
      expect(service.isBlocked()).toBe(false);
      expect(service.canDrive()).toBe(false);
      expect(service.permissions()).toEqual({
        searchTrips: { allowed: true, reason: null },
        requestRide: { allowed: false, reason: 'Confirme seu e-mail para solicitar caronas.' },
        offerRide: { allowed: false, reason: 'Confirme seu e-mail para oferecer caronas.' },
      } satisfies AccountPermissions);
    });

    it('should limit a blocked account to trip search with the suspension reason (CA6)', async () => {
      // Sem "Z": a data é lida no horário local, o mesmo usado na mensagem.
      const blockedAccount: MockAuthAccount = {
        ...confirmedAccount,
        blockedUntil: '2026-12-20T18:30:00',
      };
      signInData.findAccountByEmail.mockReturnValue(of(blockedAccount));
      signInData.findUserByAuthUserId.mockReturnValue(of(driverUser));

      await firstValueFrom(
        service.signIn({ email: confirmedAccount.email, password, rememberMe: false }),
      );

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

    it('should give the suspension reason when the account is both pending and blocked (CA6)', () => {
      service.currentAccount.set({
        ...confirmedAccount,
        emailConfirmedAt: null,
        blockedUntil: '2026-12-20T18:30:00',
      });

      expect(service.permissions().offerRide.reason).toContain('Sua conta está suspensa até');
      expect(service.permissions().requestRide.reason).toContain('Sua conta está suspensa até');
    });

    it('should allow requesting and offering again once the block has expired, and when it is absent or null (CA6)', async () => {
      const allAllowed: AccountPermissions = {
        searchTrips: { allowed: true, reason: null },
        requestRide: { allowed: true, reason: null },
        offerRide: { allowed: true, reason: null },
      };
      const withoutBlock: MockAuthAccount = { ...confirmedAccount };
      delete withoutBlock.blockedUntil;
      await signInAs(confirmedAccount, driverUser);

      for (const account of [
        { ...confirmedAccount, blockedUntil: '2026-12-06T11:59:59.000Z' },
        { ...confirmedAccount, blockedUntil: now.toISOString() },
        { ...confirmedAccount, blockedUntil: null },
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
    });

    it('should format the suspension date as DD/MM/AAAA HH:mm in local time', () => {
      const permissions = deriveAccountPermissions(true, new Date(2027, 0, 5, 8, 7));

      expect(permissions.requestRide.reason).toBe(
        'Sua conta está suspensa até 05/01/2027 08:07. Enquanto isso, você só pode consultar viagens.',
      );
      expect(permissions.offerRide.allowed).toBe(false);
      expect(permissions.searchTrips).toEqual({ allowed: true, reason: null });
    });

    describe('só conta como conectado quem conferiu a senha ou acabou de criar a própria conta', () => {
      const otherUser: User = {
        id: 'user-other',
        firstName: 'Bruno',
        lastName: 'Outro',
        authUserId: 'auth-other',
        recoveryStreak: 0,
        infractionCount: 0,
        blockCount: 0,
      };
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
      const signUpPayload: SignUpPayload = {
        firstName: 'Bruno',
        lastName: 'Outro',
        email: 'bruno@exemplo.com',
        password: 'qualquerSenha1',
      };

      it('should not sign in when the sign-up falls on a pending e-mail, whatever the password', async () => {
        signInData.registerOrReconcileAccount.mockReturnValue(
          of({ status: 'existing-pending', authAccount: otherPendingAccount, user: otherUser }),
        );

        const error = await captureError(service.signUp(signUpPayload));

        expect((error as AuthError).code).toBe('EMAIL_ALREADY_EXISTS_PENDING');
        // O fluxo da US01 (caixa de demonstração e reenvio) ainda enxerga a conta.
        expect(service.currentAccount()).toEqual(otherPendingAccount);
        expect(service.isSignedIn()).toBe(false);
        expect(service.canDrive()).toBe(false);
      });

      it('should leave the signed-in person when the sign-up falls on someone else pending e-mail', async () => {
        await signInAs(confirmedAccount, driverUser);
        signInData.registerOrReconcileAccount.mockReturnValue(
          of({ status: 'existing-pending', authAccount: otherPendingAccount, user: otherUser }),
        );

        await captureError(service.signUp(signUpPayload));

        expect(service.isSignedIn()).toBe(false);
        expect(service.canDrive()).toBe(false);
      });

      it('should sign in right after creating one own account', async () => {
        signInData.registerOrReconcileAccount.mockReturnValue(
          of({ status: 'created', authAccount: otherPendingAccount, user: otherUser }),
        );
        signInData.sendConfirmationMessage.mockReturnValue(of(otherPendingAccount));

        await firstValueFrom(service.signUp(signUpPayload));

        expect(service.isSignedIn()).toBe(true);
        expect(service.canDrive()).toBe(false);
      });

      it('should sign in right after creating one own account even when the delivery fails', async () => {
        signInData.registerOrReconcileAccount.mockReturnValue(
          of({ status: 'created', authAccount: otherPendingAccount, user: otherUser }),
        );
        signInData.sendConfirmationMessage.mockReturnValue(
          throwError(() => new HttpErrorResponse({ status: 500 })),
        );

        await firstValueFrom(service.signUp(signUpPayload));

        expect(service.lastDeliveryStatus()).toBe('failed');
        expect(service.isSignedIn()).toBe(true);
      });

      it('should not connect anyone by confirming an e-mail without signing in', async () => {
        signInData.confirmEmail.mockReturnValue(
          of({ status: 'confirmed', account: otherConfirmedAccount }),
        );

        await firstValueFrom(service.confirmEmail('tok-other'));

        expect(service.currentAccount()).toEqual(otherConfirmedAccount);
        expect(service.isSignedIn()).toBe(false);
        expect(service.canDrive()).toBe(false);
      });

      it('should not mix the signed-in profile with another account confirmed by token', async () => {
        await signInAs(confirmedAccount, driverUser);
        signInData.confirmEmail.mockReturnValue(
          of({ status: 'confirmed', account: otherConfirmedAccount }),
        );

        await firstValueFrom(service.confirmEmail('tok-other'));

        expect(service.isSignedIn()).toBe(false);
        expect(service.canDrive()).toBe(false);
      });

      it('should keep the person signed in and let her drive after confirming her own e-mail', async () => {
        const ownPendingAccount: MockAuthAccount = { ...confirmedAccount, emailConfirmedAt: null };
        await signInAs(ownPendingAccount, driverUser);
        expect(service.canDrive()).toBe(false);
        signInData.confirmEmail.mockReturnValue(
          of({ status: 'confirmed', account: confirmedAccount }),
        );

        await firstValueFrom(service.confirmEmail('tok-own'));

        expect(service.isSignedIn()).toBe(true);
        expect(service.canDrive()).toBe(true);
      });

      it('should not mix the signed-in profile with another account resent by token', async () => {
        await signInAs(confirmedAccount, driverUser);

        for (const account of [otherPendingAccount, otherConfirmedAccount]) {
          signInData.resendConfirmationByToken.mockReturnValueOnce(of(account));

          await firstValueFrom(service.resendConfirmation('tok-other'));

          expect(service.currentAccount()).toEqual(account);
          expect(service.isSignedIn()).toBe(false);
          expect(service.canDrive()).toBe(false);
        }
      });
    });
  });
  describe('US02 — Lembrar ou esquecer a sessão, e sair (CA2, CA3, CA4)', () => {
    const password = 'demo1234';
    const salt = 'sal-demo-motorista';
    const driverUser: User = {
      id: 'user-demo-1',
      firstName: 'Marina',
      lastName: 'Demo',
      authUserId: 'auth-demo-driver',
      recoveryStreak: 0,
      infractionCount: 0,
      blockCount: 0,
    };
    const storedSession = { accountId: 'auth-demo-driver', userId: 'user-demo-1' };

    let account: MockAuthAccount;
    let sessionData: {
      findAccountByEmail: ReturnType<typeof vi.fn>;
      findAccountById: ReturnType<typeof vi.fn>;
      findUserByAuthUserId: ReturnType<typeof vi.fn>;
      registerOrReconcileAccount: ReturnType<typeof vi.fn>;
      sendConfirmationMessage: ReturnType<typeof vi.fn>;
    };
    let errorHandler: { handleError: ReturnType<typeof vi.fn> };

    beforeAll(async () => {
      account = {
        id: 'auth-demo-driver',
        email: 'motorista@demo.boralautfpr.com.br',
        emailConfirmedAt: '2026-11-27T12:00:00.000Z',
        confirmationLinks: [],
        lastMessage: null,
        registrationId: 'reg-auth-demo-driver',
        passwordSalt: salt,
        passwordHash: await hashPassword(password, salt),
        blockedUntil: null,
      };
    });

    beforeEach(() => {
      sessionData = {
        findAccountByEmail: vi.fn(),
        findAccountById: vi.fn(),
        findUserByAuthUserId: vi.fn(),
        registerOrReconcileAccount: vi.fn(),
        sendConfirmationMessage: vi.fn(),
      };
      errorHandler = { handleError: vi.fn() };

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          AuthService,
          { provide: MockAuthData, useValue: sessionData },
          { provide: ErrorHandler, useValue: errorHandler },
        ],
      });

      service = TestBed.inject(AuthService);
    });

    function rawSession(storage: Storage): string | null {
      return storage.getItem(SESSION_KEY);
    }

    async function signIn(rememberMe: boolean): Promise<void> {
      sessionData.findAccountByEmail.mockReturnValueOnce(of(account));
      sessionData.findUserByAuthUserId.mockReturnValueOnce(of(driverUser));
      await firstValueFrom(service.signIn({ email: account.email, password, rememberMe }));
    }

    function expectSignedOut(): void {
      expect(service.currentAccount()).toBeNull();
      expect(service.currentUser()).toBeNull();
      expect(service.isSignedIn()).toBe(false);
    }

    function expectNoSessionStored(): void {
      expect(rawSession(localStorage)).toBeNull();
      expect(rawSession(sessionStorage)).toBeNull();
    }

    describe('signIn grava a sessão conforme "Lembrar de mim"', () => {
      it('should keep the session in localStorage when "remember me" is checked (CA2)', async () => {
        await signIn(true);

        expect(JSON.parse(rawSession(localStorage) ?? 'null')).toEqual(storedSession);
        expect(rawSession(sessionStorage)).toBeNull();
      });

      it('should keep the session in sessionStorage when "remember me" is unchecked (CA3)', async () => {
        await signIn(false);

        expect(JSON.parse(rawSession(sessionStorage) ?? 'null')).toEqual(storedSession);
        expect(rawSession(localStorage)).toBeNull();
      });

      it('should store neither the password nor its digest or salt (CA10)', async () => {
        await signIn(true);

        const raw = rawSession(localStorage) ?? '';
        expect(Object.keys(JSON.parse(raw)).sort()).toEqual(['accountId', 'userId']);
        expect(raw).not.toContain(password);
        expect(raw).not.toContain(account.passwordHash);
        expect(raw).not.toContain(salt);
      });

      it('should store nothing when the sign-in fails', async () => {
        sessionData.findAccountByEmail.mockReturnValueOnce(of(null));

        await expect(
          firstValueFrom(service.signIn({ email: account.email, password, rememberMe: true })),
        ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });

        expectNoSessionStored();
      });

      it('should not store a session when the person creates her account', async () => {
        sessionData.registerOrReconcileAccount.mockReturnValue(
          of({ status: 'created', authAccount: account, user: driverUser }),
        );
        sessionData.sendConfirmationMessage.mockReturnValue(of(account));

        await firstValueFrom(
          service.signUp({ firstName: 'Marina', lastName: 'Demo', email: account.email, password }),
        );

        expect(service.isSignedIn()).toBe(true);
        expectNoSessionStored();
      });
    });

    describe('restoreSession retoma a pessoa ao abrir o app', () => {
      it('should bring back the remembered person after reopening the app (CA2)', async () => {
        localStorage.setItem(SESSION_KEY, JSON.stringify(storedSession));
        sessionData.findAccountById.mockReturnValue(of(account));
        sessionData.findUserByAuthUserId.mockReturnValue(of(driverUser));

        await firstValueFrom(service.restoreSession(), { defaultValue: undefined });

        expect(sessionData.findAccountById).toHaveBeenCalledWith('auth-demo-driver');
        expect(sessionData.findUserByAuthUserId).toHaveBeenCalledWith('auth-demo-driver');
        expect(service.currentAccount()).toEqual(account);
        expect(service.currentUser()).toEqual(driverUser);
        expect(service.isSignedIn()).toBe(true);
        expect(service.canDrive()).toBe(true);
        expect(JSON.parse(rawSession(localStorage) ?? 'null')).toEqual(storedSession);
      });

      it('should keep the person connected after reloading the tab without "remember me" (CA3)', async () => {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(storedSession));
        sessionData.findAccountById.mockReturnValue(of(account));
        sessionData.findUserByAuthUserId.mockReturnValue(of(driverUser));

        await firstValueFrom(service.restoreSession(), { defaultValue: undefined });

        expect(service.isSignedIn()).toBe(true);
        expect(JSON.parse(rawSession(sessionStorage) ?? 'null')).toEqual(storedSession);
      });

      it('should stay signed out without asking the server when there is no session', async () => {
        await firstValueFrom(service.restoreSession(), { defaultValue: undefined });

        expect(sessionData.findAccountById).not.toHaveBeenCalled();
        expectSignedOut();
      });

      it('should discard a damaged session without error and stay signed out', async () => {
        for (const damaged of ['{nao-e-json', JSON.stringify({ accountId: 'auth-demo-driver' })]) {
          localStorage.setItem(SESSION_KEY, damaged);
          sessionStorage.setItem(SESSION_KEY, damaged);

          await expect(
            firstValueFrom(service.restoreSession(), { defaultValue: undefined }),
          ).resolves.toBeUndefined();

          expect(sessionData.findAccountById).not.toHaveBeenCalled();
          expectNoSessionStored();
          expectSignedOut();
        }
      });

      it('should bring back the remembered person when the session of the tab is damaged', async () => {
        sessionStorage.setItem(SESSION_KEY, '{nao-e-json');
        localStorage.setItem(SESSION_KEY, JSON.stringify(storedSession));
        sessionData.findAccountById.mockReturnValue(of(account));
        sessionData.findUserByAuthUserId.mockReturnValue(of(driverUser));

        await firstValueFrom(service.restoreSession(), { defaultValue: undefined });

        expect(sessionData.findAccountById).toHaveBeenCalledWith('auth-demo-driver');
        expect(service.isSignedIn()).toBe(true);
        expect(rawSession(sessionStorage)).toBeNull();
        expect(JSON.parse(rawSession(localStorage) ?? 'null')).toEqual(storedSession);
      });

      it('should discard the session of a deleted account without error and stay signed out', async () => {
        localStorage.setItem(SESSION_KEY, JSON.stringify(storedSession));
        sessionData.findAccountById.mockReturnValue(of(null));

        await expect(
          firstValueFrom(service.restoreSession(), { defaultValue: undefined }),
        ).resolves.toBeUndefined();

        expect(sessionData.findUserByAuthUserId).not.toHaveBeenCalled();
        expectNoSessionStored();
        expectSignedOut();
      });

      it('should discard the session when the profile is missing or belongs to someone else', async () => {
        for (const user of [
          null,
          { ...driverUser, id: 'user-outro' },
          { ...driverUser, authUserId: 'auth-outro' },
        ]) {
          localStorage.setItem(SESSION_KEY, JSON.stringify(storedSession));
          sessionData.findAccountById.mockReturnValueOnce(of(account));
          sessionData.findUserByAuthUserId.mockReturnValueOnce(of(user));

          await firstValueFrom(service.restoreSession(), { defaultValue: undefined });

          expectNoSessionStored();
          expectSignedOut();
        }
      });

      it('should keep the session but stay signed out, without error, on a network or server failure', async () => {
        localStorage.setItem(SESSION_KEY, JSON.stringify(storedSession));
        sessionData.findAccountById.mockReturnValueOnce(
          throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' })),
        );
        sessionData.findAccountById.mockReturnValueOnce(of(account));
        sessionData.findUserByAuthUserId.mockReturnValueOnce(
          throwError(() => new HttpErrorResponse({ status: 500 })),
        );

        for (let attempt = 0; attempt < 2; attempt++) {
          await expect(
            firstValueFrom(service.restoreSession(), { defaultValue: undefined }),
          ).resolves.toBeUndefined();

          expect(JSON.parse(rawSession(localStorage) ?? 'null')).toEqual(storedSession);
          expectSignedOut();
        }
        expect(errorHandler.handleError).not.toHaveBeenCalled();
      });

      it('should give up after 5 seconds without blocking the start of the app, keeping the session', () => {
        vi.useFakeTimers();
        try {
          localStorage.setItem(SESSION_KEY, JSON.stringify(storedSession));
          sessionData.findAccountById.mockReturnValue(NEVER);

          let completed = false;
          let caught: unknown;
          service.restoreSession().subscribe({
            complete: () => (completed = true),
            error: (error: unknown) => (caught = error),
          });

          vi.advanceTimersByTime(4_999);
          expect(completed).toBe(false);

          vi.advanceTimersByTime(1);
          expect(completed).toBe(true);
          expect(caught).toBeUndefined();
          expect(JSON.parse(rawSession(localStorage) ?? 'null')).toEqual(storedSession);
          expectSignedOut();
        } finally {
          vi.useRealTimers();
        }
      });

      it('should report an internal defect to the ErrorHandler without breaking the start of the app', async () => {
        const defect = new TypeError('defeito interno');
        localStorage.setItem(SESSION_KEY, JSON.stringify(storedSession));
        sessionData.findAccountById.mockReturnValue(throwError(() => defect));

        await expect(
          firstValueFrom(service.restoreSession(), { defaultValue: undefined }),
        ).resolves.toBeUndefined();

        expect(errorHandler.handleError).toHaveBeenCalledWith(defect);
        expect(JSON.parse(rawSession(localStorage) ?? 'null')).toEqual(storedSession);
        expectSignedOut();
      });
    });

    describe('signOut encerra a sessão', () => {
      it('should empty both drawers and the signals even with "remember me" (CA4)', async () => {
        await signIn(true);
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(storedSession));
        expect(service.isSignedIn()).toBe(true);

        service.signOut();

        expectNoSessionStored();
        expectSignedOut();
        expect(service.canDrive()).toBe(false);
      });

      it('should not come back after signing out and reopening the app (CA4)', async () => {
        await signIn(true);

        service.signOut();
        await firstValueFrom(service.restoreSession(), { defaultValue: undefined });

        expect(sessionData.findAccountById).not.toHaveBeenCalled();
        expectSignedOut();
      });

      it('should forget the delivery status of the last confirmation message', async () => {
        await signIn(true);
        service.lastDeliveryStatus.set('delivered');

        service.signOut();

        expect(service.lastDeliveryStatus()).toBeNull();
      });

      it('should keep the pending sign-up of this device, so a retry still reuses its registration id (US01 CA12)', async () => {
        const signUpPayload = {
          firstName: 'Ana',
          lastName: 'Paula',
          email: 'ana@exemplo.com',
          password: 'senhaSegura123',
        };
        const unknownOutcome: AuthError = {
          code: 'UNKNOWN_OUTCOME',
          message: 'Não foi possível confirmar se o cadastro foi concluído.',
        };
        sessionData.registerOrReconcileAccount.mockReturnValue(throwError(() => unknownOutcome));

        await expect(firstValueFrom(service.signUp(signUpPayload))).rejects.toMatchObject({
          code: 'UNKNOWN_OUTCOME',
        });
        await signIn(true);
        service.signOut();
        await expect(firstValueFrom(service.signUp(signUpPayload))).rejects.toMatchObject({
          code: 'UNKNOWN_OUTCOME',
        });

        const [first, second] = sessionData.registerOrReconcileAccount.mock.calls.map(
          ([call]) => (call as { registrationId: string }).registrationId,
        );
        expect(second).toBe(first);
      });

      it('should not leave the person signed in when the same account and profile are set again', async () => {
        await signIn(false);

        service.signOut();
        // Os fluxos da US01 ainda podem pôr conta e perfil nos sinais; sem o crachá, ninguém entra.
        service.currentAccount.set(account);
        service.currentUser.set(driverUser);

        expect(service.isSignedIn()).toBe(false);
      });
    });
  });

  describe('US02 — Do cadastro à entrada, ponta a ponta (CA10, CA2, CA3)', () => {
    const baseUrl = 'http://localhost:3000';
    const email = 'ana.paula@provedor-publico.com';
    const password = 'senhaDoCadastro123';
    let httpMock: HttpTestingController;
    // O que o json-server guardou: os corpos capturados dos POSTs/PATCH do cadastro.
    let storedAccount: MockAuthAccount;
    let storedUser: User;

    // Um app novo: novo injector, sem nada na memória; só o navegador (as gavetas) sobra.
    function openApp(): void {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          { provide: AUTH_API_URL, useValue: baseUrl },
        ],
      });

      service = TestBed.inject(AuthService);
      httpMock = TestBed.inject(HttpTestingController);
    }

    // Fechar o navegador: a gaveta da aba some; a de "Lembrar de mim" fica.
    function closeBrowser(): void {
      sessionStorage.removeItem(SESSION_KEY);
    }

    async function signUpThroughUs01(): Promise<void> {
      openApp();
      const done = firstValueFrom(
        service.signUp({ firstName: 'Ana', lastName: 'Paula', email, password }),
      );

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([]);
      const postAccount = await vi.waitFor(() =>
        httpMock.expectOne({ method: 'POST', url: `${baseUrl}/mockAuthAccounts` }),
      );
      const accountBody = postAccount.request.body as MockAuthAccount;
      postAccount.flush(accountBody);

      const postUser = httpMock.expectOne({ method: 'POST', url: `${baseUrl}/users` });
      storedUser = postUser.request.body as User;
      postUser.flush(storedUser);

      const sendMessage = httpMock.expectOne({
        method: 'PATCH',
        url: `${baseUrl}/mockAuthAccounts/${accountBody.id}`,
      });
      storedAccount = { ...accountBody, ...(sendMessage.request.body as object) };
      sendMessage.flush(storedAccount);

      await done;
      httpMock.verify();
    }

    // A pessoa abre o app de novo, na tela de entrada, e digita e-mail e senha.
    function signInOnFreshApp(typedPassword: string, rememberMe: boolean): Promise<User> {
      openApp();
      return firstValueFrom(service.signIn({ email, password: typedPassword, rememberMe }));
    }

    function answerFindAccountByEmail(): void {
      const findAccount = httpMock.expectOne(
        (req) => req.method === 'GET' && req.url === `${baseUrl}/mockAuthAccounts`,
      );
      expect(findAccount.request.params.get('email')).toBe(email);
      findAccount.flush([storedAccount]);
    }

    async function answerFindUser(): Promise<void> {
      const findUser = await vi.waitFor(() =>
        httpMock.expectOne((req) => req.method === 'GET' && req.url === `${baseUrl}/users`),
      );
      expect(findUser.request.params.get('authUserId')).toBe(storedAccount.id);
      findUser.flush([storedUser]);
    }

    async function signIn(rememberMe: boolean): Promise<User> {
      const result = signInOnFreshApp(password, rememberMe);
      answerFindAccountByEmail();
      await answerFindUser();
      const user = await result;
      httpMock.verify();
      return user;
    }

    // Reabrir o app: novo injector e o restoreSession() do provideAppInitializer.
    async function reopenApp(): Promise<void> {
      openApp();
      const done = firstValueFrom(service.restoreSession(), { defaultValue: undefined });

      const pending = httpMock.match(
        (req) =>
          req.method === 'GET' && req.url === `${baseUrl}/mockAuthAccounts/${storedAccount.id}`,
      );
      if (pending.length === 1) {
        pending[0].flush(storedAccount);
        await answerFindUser();
      }

      await done;
      httpMock.verify();
    }

    function expectSignedInAsAna(): void {
      expect(service.isSignedIn()).toBe(true);
      expect(service.currentUser()).toEqual(storedUser);
      expect(service.currentAccount()?.id).toBe(storedAccount.id);
    }

    function expectSignedOut(): void {
      expect(service.isSignedIn()).toBe(false);
      expect(service.currentUser()).toBeNull();
      expect(service.currentAccount()).toBeNull();
    }

    beforeEach(async () => {
      await signUpThroughUs01();
    });

    it('should let the account created by sign-up enter with the same password (CA10)', async () => {
      const user = await signIn(false);

      expect(user).toEqual(storedUser);
      expectSignedInAsAna();
    });

    it('should refuse another password for the account created by sign-up (CA10)', async () => {
      const result = signInOnFreshApp('outraSenha456', true);
      answerFindAccountByEmail();

      await expect(result).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
      httpMock.verify();
      expectSignedOut();
      expect(localStorage.getItem(SESSION_KEY)).toBeNull();
      expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
    });

    it('should keep the password out of the profile and in clear text nowhere on the server (CA10)', () => {
      const profile = JSON.stringify(storedUser);
      expect(profile).not.toContain(password);
      expect(profile).not.toContain('password');

      expect(JSON.stringify(storedAccount)).not.toContain(password);
      expect(storedAccount.passwordHash).toEqual(expect.any(String));
      expect(storedAccount.passwordHash).not.toBe(password);
    });

    it('should store neither the password nor its digest or salt in the browser session (CA10)', async () => {
      await signIn(true);

      const raw = localStorage.getItem(SESSION_KEY) ?? '';
      expect(JSON.parse(raw)).toEqual({ accountId: storedAccount.id, userId: storedUser.id });
      expect(raw).not.toContain(password);
      expect(raw).not.toContain(storedAccount.passwordHash!);
      expect(raw).not.toContain(storedAccount.passwordSalt!);
    });

    it('should keep the person connected after closing and reopening the app with "remember me" (CA2)', async () => {
      await signIn(true);

      closeBrowser();
      await reopenApp();

      expectSignedInAsAna();
    });

    it('should ask the person to enter again after closing and reopening the app without "remember me" (CA3)', async () => {
      await signIn(false);

      closeBrowser();
      await reopenApp();

      expectSignedOut();
      expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    });

    it('should keep the person connected when the tab reloads without "remember me" (CA3)', async () => {
      await signIn(false);

      await reopenApp();

      expectSignedInAsAna();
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
    const ana: User = {
      id: 'user-ana',
      firstName: 'Ana',
      lastName: 'Paula',
      authUserId: 'acc-reset',
      recoveryStreak: 0,
      infractionCount: 0,
      blockCount: 0,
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

      it('should let the new password in and refuse the old one, keeping pending e-mail and block (CA3)', async () => {
        const result = firstValueFrom(service.resetPassword('reset-active', newPassword));
        answerFindAccounts([storedAccount]);
        const patch = await expectResetPatch();
        const savedAccount = { ...storedAccount, ...(patch.request.body as object) };
        patch.flush(savedAccount);
        await result;

        const oldAttempt = firstValueFrom(
          service.signIn({ email: 'ana@exemplo.com', password: oldPassword, rememberMe: false }),
        );
        answerFindAccounts([savedAccount]);
        await expect(oldAttempt).rejects.toEqual({
          code: 'INVALID_CREDENTIALS',
          message: 'E-mail ou senha incorretos. Confira e tente de novo.',
        });

        const newAttempt = firstValueFrom(
          service.signIn({ email: 'ana@exemplo.com', password: newPassword, rememberMe: false }),
        );
        answerFindAccounts([savedAccount]);
        const findUser = await vi.waitFor(() =>
          httpMock.expectOne((req) => req.method === 'GET' && req.url === `${baseUrl}/users`),
        );
        findUser.flush([ana]);

        await expect(newAttempt).resolves.toEqual(ana);
        expect(service.isSignedIn()).toBe(true);
        expect(service.isEmailConfirmed()).toBe(false);
        expect(service.isBlocked()).toBe(true);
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
