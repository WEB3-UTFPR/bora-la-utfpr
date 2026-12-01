import { TestBed } from '@angular/core/testing';
import { NEVER, of, throwError } from 'rxjs';
import { AccountPermissions, AuthService } from './auth';
import { MockAuthData } from './mock-auth-data';
import {
  AuthError,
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
    sendConfirmationMessage: ReturnType<typeof vi.fn>;
    confirmEmail: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockAuthData = {
      createAccount: vi.fn(),
      createUser: vi.fn(),
      sendConfirmationMessage: vi.fn(),
      confirmEmail: vi.fn(),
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

      mockAuthData.createAccount.mockReturnValue(of(mockAccount));
      mockAuthData.createUser.mockReturnValue(of(mockUser));
      mockAuthData.sendConfirmationMessage.mockReturnValue(of(updatedAccount));

      let result: SignUpResult | undefined;
      service.signUp(payload).subscribe((res) => {
        result = res;
      });

      expect(mockAuthData.createAccount).toHaveBeenCalledWith({
        email: 'ana.paula@provedor-publico.com',
      });
      expect(mockAuthData.createUser).toHaveBeenCalledWith({
        firstName: 'Ana',
        lastName: 'Paula',
        authUserId: 'account-1',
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

      mockAuthData.createAccount.mockReturnValue(of(mockAccount));
      mockAuthData.createUser.mockReturnValue(of(mockUser));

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

      mockAuthData.createAccount.mockReturnValue(throwError(() => new Error('Failed to fetch')));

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
});
