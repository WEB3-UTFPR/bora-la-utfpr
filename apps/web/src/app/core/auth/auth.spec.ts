import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NEVER, of, throwError } from 'rxjs';
import { AccountPermissions, AuthService, ResendResult } from './auth';
import { AUTH_API_URL, MockAuthData } from './mock-auth-data';
import { hashPassword } from './password-hash';
import {
  AuthError,
  ConfirmationLink,
  ConfirmationResult,
  MockAuthAccount,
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
});
