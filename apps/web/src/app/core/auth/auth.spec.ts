import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AuthService } from './auth';
import { MockAuthData } from './mock-auth-data';
import { AuthError, MockAuthAccount, SignUpPayload, SignUpResult, User } from './auth.model';

describe('AuthService', () => {
  let service: AuthService;
  let mockAuthData: {
    createAccount: ReturnType<typeof vi.fn>;
    createUser: ReturnType<typeof vi.fn>;
    sendConfirmationMessage: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockAuthData = {
      createAccount: vi.fn(),
      createUser: vi.fn(),
      sendConfirmationMessage: vi.fn(),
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
});
