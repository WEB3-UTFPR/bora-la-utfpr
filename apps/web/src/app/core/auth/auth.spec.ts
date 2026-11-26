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
  };

  beforeEach(() => {
    mockAuthData = {
      createAccount: vi.fn(),
      createUser: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: MockAuthData, useValue: mockAuthData },
      ],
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

      mockAuthData.createAccount.mockReturnValue(of(mockAccount));
      mockAuthData.createUser.mockReturnValue(of(mockUser));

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

      expect(result).toBeDefined();
      expect(result?.user).toEqual(mockUser);
      expect(result?.authAccount).toEqual(mockAccount);
      expect(service.currentUser()).toEqual(mockUser);
      expect(service.currentAccount()).toEqual(mockAccount);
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

      mockAuthData.createAccount.mockReturnValue(
        throwError(() => new Error('Failed to fetch'))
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
      expect(caughtError?.message).toContain(
        'Não foi possível concluir o cadastro'
      );
    });
  });
});
