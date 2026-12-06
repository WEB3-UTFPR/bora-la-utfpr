import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of, Subject, throwError } from 'rxjs';
import { SignUp } from './sign-up';
import { AuthService, ResendResult } from '../../../core/auth/auth';
import { AUTH_CLOCK } from '../../../core/auth/auth-clock';
import {
  AUTH_API_URL,
  AUTH_TOKEN_GENERATOR,
  MockAuthData,
} from '../../../core/auth/mock-auth-data';
import {
  AuthError,
  MockAuthAccount,
  SignUpDeliveryStatus,
  SignUpResult,
  User,
} from '../../../core/auth/auth.model';

interface PermissionMap {
  searchTrips: { allowed: boolean; reason: string | null };
  requestRide: { allowed: boolean; reason: string | null };
  offerRide: { allowed: boolean; reason: string | null };
}

describe('SignUp (Tarefa 3, 4, 5 & 6 — Cadastro, Envio, E-mail e Permissões)', () => {
  let fixture: ComponentFixture<SignUp>;
  let component: SignUp;
  let element: HTMLElement;
  let currentAccountSignal: ReturnType<typeof signal<MockAuthAccount | null>>;
  let lastDeliveryStatusSignal: ReturnType<typeof signal<SignUpDeliveryStatus | null>>;
  let simulateDeliveryFailureSignal: ReturnType<typeof signal<boolean>>;
  let permissionsSignal: ReturnType<typeof signal<PermissionMap>>;
  let authServiceMock: {
    signUp: ReturnType<typeof vi.fn>;
    currentAccount: ReturnType<typeof signal<MockAuthAccount | null>>;
    lastDeliveryStatus: ReturnType<typeof signal<SignUpDeliveryStatus | null>>;
    simulateDeliveryFailure: ReturnType<typeof signal<boolean>>;
    permissions: ReturnType<typeof signal<PermissionMap>>;
    setSimulateDeliveryFailure: ReturnType<typeof vi.fn>;
    resendConfirmation: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    currentAccountSignal = signal<MockAuthAccount | null>(null);
    lastDeliveryStatusSignal = signal<SignUpDeliveryStatus | null>(null);
    simulateDeliveryFailureSignal = signal<boolean>(false);
    permissionsSignal = signal<PermissionMap>({
      searchTrips: { allowed: true, reason: null },
      requestRide: { allowed: false, reason: 'Confirme seu e-mail para solicitar caronas.' },
      offerRide: { allowed: false, reason: 'Confirme seu e-mail para oferecer caronas.' },
    });

    authServiceMock = {
      signUp: vi.fn(),
      currentAccount: currentAccountSignal,
      lastDeliveryStatus: lastDeliveryStatusSignal,
      simulateDeliveryFailure: simulateDeliveryFailureSignal,
      permissions: permissionsSignal,
      setSimulateDeliveryFailure: vi.fn((value: boolean) => {
        simulateDeliveryFailureSignal.set(value);
      }),
      resendConfirmation: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [SignUp],
      providers: [provideRouter([]), { provide: AuthService, useValue: authServiceMock }],
    }).compileComponents();

    fixture = TestBed.createComponent(SignUp);
    component = fixture.componentInstance;
    element = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('should render page identifying destination as "Criar conta"', () => {
    const heading = element.querySelector('h1');
    expect(heading).toBeTruthy();
    expect(heading?.textContent?.trim()).toBe('Criar conta');
  });

  describe('CA6 — Validação dos campos e envio impedido', () => {
    it('should initialize form as invalid and submit button disabled', () => {
      expect(component.form.valid).toBe(false);

      const submitButton = element.querySelector<HTMLButtonElement>('button[type="submit"]');
      expect(submitButton).toBeTruthy();
      expect(submitButton?.disabled).toBe(true);
    });

    it('should validate required fields when empty', () => {
      const { firstName, lastName, email, password, confirmPassword } = component.form.controls;

      expect(firstName.hasError('required')).toBe(true);
      expect(lastName.hasError('required')).toBe(true);
      expect(email.hasError('required')).toBe(true);
      expect(password.hasError('required')).toBe(true);
      expect(confirmPassword.hasError('required')).toBe(true);
    });

    it('should display error message when required field is touched and empty', () => {
      component.form.controls.firstName.markAsTouched();
      fixture.detectChanges();

      const errorMsg = element.querySelector('#firstName-error');
      expect(errorMsg).toBeTruthy();
      expect(errorMsg?.textContent?.trim()).toContain('O nome é obrigatório.');
    });

    it('should reject invalid email formats and show message', () => {
      const emailControl = component.form.controls.email;

      emailControl.setValue('email-invalido');
      emailControl.markAsTouched();
      fixture.detectChanges();

      expect(emailControl.hasError('email')).toBe(true);
      const errorMsg = element.querySelector('#email-error');
      expect(errorMsg?.textContent?.trim()).toContain('Informe um e-mail válido.');
    });

    it('should reject password with less than 8 characters and show message', () => {
      const passwordControl = component.form.controls.password;

      passwordControl.setValue('1234567');
      passwordControl.markAsTouched();
      fixture.detectChanges();

      expect(passwordControl.hasError('minlength')).toBe(true);
      const errorMsg = element.querySelector('#password-error');
      expect(errorMsg?.textContent?.trim()).toContain('A senha deve ter no mínimo 8 caracteres.');
    });

    it('should accept 8+ characters password with letters, numbers and symbols without extra rules', () => {
      const passwordControl = component.form.controls.password;

      passwordControl.setValue('abc!123#');
      expect(passwordControl.hasError('minlength')).toBe(false);
      expect(passwordControl.valid).toBe(true);
    });

    it('should reject mismatched confirmPassword and show message', () => {
      component.form.controls.password.setValue('senha12345');
      component.form.controls.confirmPassword.setValue('senhaDiferente');
      component.form.controls.confirmPassword.markAsTouched();
      fixture.detectChanges();

      expect(component.form.hasError('passwordMismatch')).toBe(true);
      const errorMsg = element.querySelector('#confirmPassword-error');
      expect(errorMsg?.textContent?.trim()).toContain('As senhas não conferem.');
    });

    it('should enable submit button when all fields are valid and passwords match', () => {
      component.form.setValue({
        firstName: 'Maria',
        lastName: 'Silva',
        email: 'maria.silva@exemplo.com',
        password: 'senhaSegura!123',
        confirmPassword: 'senhaSegura!123',
      });
      fixture.detectChanges();

      expect(component.form.valid).toBe(true);
      const submitButton = element.querySelector<HTMLButtonElement>('button[type="submit"]');
      expect(submitButton?.disabled).toBe(false);
    });

    it('should mark all controls as touched when trying to submit invalid form', () => {
      component.onSubmit();
      fixture.detectChanges();

      expect(component.form.controls.firstName.touched).toBe(true);
      expect(component.form.controls.lastName.touched).toBe(true);
      expect(element.querySelector('#firstName-error')).toBeTruthy();
      expect(element.querySelector('#lastName-error')).toBeTruthy();
    });
  });

  describe('CA8 — Abandono do fluxo antes do envio', () => {
    it('should discard form state on component destruction without side effects or emissions', () => {
      component.form.setValue({
        firstName: 'Carlos',
        lastName: 'Ferreira',
        email: 'carlos@exemplo.com',
        password: 'senhaValida123',
        confirmPassword: 'senhaValida123',
      });
      fixture.detectChanges();

      expect(() => fixture.destroy()).not.toThrow();
    });
  });

  describe('CA1 & CA13 — Tarefa 4: Envio do cadastro, bloqueio de cliques e preservação dos campos', () => {
    const validFormData = {
      firstName: 'Lucas',
      lastName: 'Menezes',
      email: 'lucas.menezes@provedor-publico.com',
      password: 'senhaForte123',
      confirmPassword: 'senhaForte123',
    };

    beforeEach(() => {
      component.form.setValue(validFormData);
      fixture.detectChanges();
    });

    it('should submit valid data including non-institutional email to AuthService.signUp', () => {
      const mockResult: SignUpResult = {
        user: {
          id: 'u-1',
          firstName: 'Lucas',
          lastName: 'Menezes',
          authUserId: 'a-1',
          recoveryStreak: 0,
          infractionCount: 0,
          blockCount: 0,
        },
        authAccount: {
          id: 'a-1',
          email: 'lucas.menezes@provedor-publico.com',
          emailConfirmedAt: null,
          confirmationLinks: [],
          lastMessage: null,
          registrationId: 'r-1',
        },
        deliveryStatus: 'delivered',
      };

      authServiceMock.signUp.mockReturnValue(of(mockResult));

      component.onSubmit();

      expect(authServiceMock.signUp).toHaveBeenCalledTimes(1);
      expect(authServiceMock.signUp).toHaveBeenCalledWith({
        firstName: 'Lucas',
        lastName: 'Menezes',
        email: 'lucas.menezes@provedor-publico.com',
        password: 'senhaForte123',
      });
      expect(component.isLoading()).toBe(false);
      expect(component.errorMessage()).toBeNull();
    });

    it('should disable submit button and prevent additional clicks while request is in flight', () => {
      const subject = new Subject<SignUpResult>();
      authServiceMock.signUp.mockReturnValue(subject.asObservable());

      const submitButton = element.querySelector<HTMLButtonElement>('button[type="submit"]');

      // Trigger first submission
      component.onSubmit();
      fixture.detectChanges();

      expect(component.isLoading()).toBe(true);
      expect(submitButton?.disabled).toBe(true);
      expect(submitButton?.textContent).toContain('Criando conta...');
      expect(authServiceMock.signUp).toHaveBeenCalledTimes(1);

      // Attempt second submission while loading
      component.onSubmit();
      expect(authServiceMock.signUp).toHaveBeenCalledTimes(1);

      // Request completes
      subject.next({
        user: {} as unknown as SignUpResult['user'],
        authAccount: {} as unknown as SignUpResult['authAccount'],
        deliveryStatus: 'delivered',
      });
      subject.complete();
      fixture.detectChanges();

      expect(component.isLoading()).toBe(false);
      expect(submitButton?.disabled).toBe(false);
      expect(submitButton?.textContent).toContain('Criar conta');
    });

    it('should preserve filled fields and show error alert on network failure, enabling retry', () => {
      const networkError: AuthError = {
        code: 'NETWORK_ERROR',
        message: 'Falha de conexão com o servidor. Tente novamente.',
      };

      authServiceMock.signUp.mockReturnValue(throwError(() => networkError));

      component.onSubmit();
      fixture.detectChanges();

      // Form values must remain completely preserved
      expect(component.form.value).toEqual(validFormData);
      expect(component.isLoading()).toBe(false);

      // Error banner must be visible and accessible
      const errorAlert = element.querySelector('#sign-up-error');
      expect(errorAlert).toBeTruthy();
      expect(errorAlert?.getAttribute('role')).toBe('alert');
      expect(errorAlert?.textContent?.trim()).toContain('Falha de conexão com o servidor.');

      // Button should be re-enabled for another attempt
      const submitButton = element.querySelector<HTMLButtonElement>('button[type="submit"]');
      expect(submitButton?.disabled).toBe(false);

      // Retry submission with success
      authServiceMock.signUp.mockReturnValue(of({} as unknown as SignUpResult));
      component.onSubmit();
      fixture.detectChanges();

      expect(authServiceMock.signUp).toHaveBeenCalledTimes(2);
      expect(component.errorMessage()).toBeNull();
      expect(element.querySelector('#sign-up-error')).toBeNull();
    });
  });

  describe('CA2 & CA11 — Tarefa 5: Resultado do envio simulado na demonstração', () => {
    const validFormData = {
      firstName: 'Lucas',
      lastName: 'Menezes',
      email: 'lucas.menezes@provedor-publico.com',
      password: 'senhaForte123',
      confirmPassword: 'senhaForte123',
    };

    beforeEach(() => {
      component.form.setValue(validFormData);
      fixture.detectChanges();
    });

    it('should show simulated email with recipient, navigable link and notice after sign-up (CA2)', () => {
      const account: MockAuthAccount = {
        id: 'a-1',
        email: 'lucas.menezes@provedor-publico.com',
        emailConfirmedAt: null,
        confirmationLinks: [
          {
            token: 'tok-99',
            issuedAt: '2026-11-27T12:00:00.000Z',
            expiresAt: '2026-11-28T12:00:00.000Z',
            status: 'active',
          },
        ],
        lastMessage: {
          recipient: 'lucas.menezes@provedor-publico.com',
          link: '/auth/confirm-email?token=tok-99',
          sentAt: '2026-11-27T12:00:00.000Z',
        },
        registrationId: 'r-1',
      };

      authServiceMock.signUp.mockImplementation(() => {
        currentAccountSignal.set(account);
        lastDeliveryStatusSignal.set('delivered');
        return of({
          user: {
            id: 'u-1',
            firstName: 'Lucas',
            lastName: 'Menezes',
            authUserId: 'a-1',
            recoveryStreak: 0,
            infractionCount: 0,
            blockCount: 0,
          },
          authAccount: account,
          deliveryStatus: 'delivered',
        });
      });

      component.onSubmit();
      fixture.detectChanges();

      const successPanel = element.querySelector('[data-testid="delivery-success"]');
      expect(successPanel).toBeTruthy();
      expect(successPanel?.textContent).toContain('lucas.menezes@provedor-publico.com');
      expect(element.textContent).toContain('Nenhum e-mail real foi enviado');
      const link = successPanel?.querySelector<HTMLAnchorElement>('a');
      expect(link?.getAttribute('href')).toBe('/auth/confirm-email?token=tok-99');
    });

    it('should keep account pending with distinct failure message when delivery failure is provoked (CA11)', () => {
      const pendingAccount: MockAuthAccount = {
        id: 'a-2',
        email: 'lucas.menezes@provedor-publico.com',
        emailConfirmedAt: null,
        confirmationLinks: [],
        lastMessage: null,
        registrationId: 'r-2',
      };

      const failureCheckbox = element.querySelector<HTMLInputElement>(
        'app-demo-mailbox input[type="checkbox"]',
      );
      expect(failureCheckbox).toBeTruthy();
      failureCheckbox?.click();
      fixture.detectChanges();

      authServiceMock.signUp.mockImplementation(() => {
        currentAccountSignal.set(pendingAccount);
        lastDeliveryStatusSignal.set('failed');
        return of({
          user: {
            id: 'u-2',
            firstName: 'Lucas',
            lastName: 'Menezes',
            authUserId: 'a-2',
            recoveryStreak: 0,
            infractionCount: 0,
            blockCount: 0,
          },
          authAccount: pendingAccount,
          deliveryStatus: 'failed',
        });
      });

      component.onSubmit();
      fixture.detectChanges();

      const failurePanel = element.querySelector('[data-testid="delivery-failure"]');
      expect(failurePanel).toBeTruthy();
      expect(element.querySelector('[data-testid="delivery-success"]')).toBeNull();
      expect(failurePanel?.textContent).toContain('pendente');
      expect(failurePanel?.querySelector('a')).toBeNull();
    });
  });

  describe('CA3 — Demonstração das permissões da conta pendente', () => {
    const validFormData = {
      firstName: 'Lucas',
      lastName: 'Menezes',
      email: 'lucas.menezes@provedor-publico.com',
      password: 'senhaForte123',
      confirmPassword: 'senhaForte123',
    };

    beforeEach(() => {
      component.form.setValue(validFormData);
      fixture.detectChanges();
    });

    it('should show trip search allowed and ride request/offer blocked with explanations after sign-up', () => {
      const pendingAccount: MockAuthAccount = {
        id: 'a-3',
        email: validFormData.email,
        emailConfirmedAt: null,
        confirmationLinks: [],
        lastMessage: null,
        registrationId: 'r-3',
      };

      authServiceMock.signUp.mockImplementation(() => {
        currentAccountSignal.set(pendingAccount);
        permissionsSignal.set({
          searchTrips: { allowed: true, reason: null },
          requestRide: {
            allowed: false,
            reason: 'Confirme seu e-mail para solicitar caronas.',
          },
          offerRide: { allowed: false, reason: 'Confirme seu e-mail para oferecer caronas.' },
        });
        return of({
          user: {
            id: 'u-3',
            firstName: validFormData.firstName,
            lastName: validFormData.lastName,
            authUserId: pendingAccount.id,
            recoveryStreak: 0,
            infractionCount: 0,
            blockCount: 0,
          },
          authAccount: pendingAccount,
          deliveryStatus: 'delivered',
        });
      });

      component.onSubmit();
      fixture.detectChanges();

      const panel = element.querySelector('[data-testid="account-permissions"]');
      expect(panel).toBeTruthy();
      expect(panel?.textContent).toContain('Permissões da conta');
      expect(panel?.textContent).toContain('Consultar viagens');
      expect(panel?.textContent).toContain('Permitido');
      expect(panel?.textContent).toContain('Solicitar carona');
      expect(panel?.textContent).toContain('Impedido');
      expect(panel?.textContent).toContain('Confirme seu e-mail para solicitar caronas.');
      expect(panel?.textContent).toContain('Oferecer carona');
      expect(panel?.textContent).toContain('Confirme seu e-mail para oferecer caronas.');

      expect(element.querySelector('app-demo-mailbox')).toBeTruthy();
      expect(element.textContent).toContain('Nenhum e-mail real foi enviado');
    });
  });

  describe('CA11 — Recuperar a confirmação por reenvio sem repetir o cadastro', () => {
    it('should request a new link after the failed first delivery without submitting the form again', () => {
      component.form.setValue({
        firstName: 'Lucas',
        lastName: 'Menezes',
        email: 'lucas.menezes@provedor-publico.com',
        password: 'senhaForte123',
        confirmPassword: 'senhaForte123',
      });
      fixture.detectChanges();

      const pendingAccount: MockAuthAccount = {
        id: 'a-resend',
        email: 'lucas.menezes@provedor-publico.com',
        emailConfirmedAt: null,
        confirmationLinks: [],
        lastMessage: null,
        registrationId: 'r-resend',
      };

      const resentAccount: MockAuthAccount = {
        ...pendingAccount,
        confirmationLinks: [
          {
            token: 'tok-new',
            issuedAt: '2026-11-28T13:00:00.000Z',
            expiresAt: '2026-11-29T13:00:00.000Z',
            status: 'active',
          },
        ],
        lastMessage: {
          recipient: 'lucas.menezes@provedor-publico.com',
          link: '/auth/confirm-email?token=tok-new',
          sentAt: '2026-11-28T13:00:00.000Z',
        },
      };

      authServiceMock.signUp.mockImplementation(() => {
        currentAccountSignal.set(pendingAccount);
        lastDeliveryStatusSignal.set('failed');
        return of({
          user: {
            id: 'u-resend',
            firstName: 'Lucas',
            lastName: 'Menezes',
            authUserId: pendingAccount.id,
            recoveryStreak: 0,
            infractionCount: 0,
            blockCount: 0,
          },
          authAccount: pendingAccount,
          deliveryStatus: 'failed',
        });
      });

      component.onSubmit();
      fixture.detectChanges();

      expect(element.querySelector('[data-testid="delivery-failure"]')).toBeTruthy();
      expect(element.querySelector('[data-testid="resend-mailbox"]')).toBeTruthy();

      authServiceMock.resendConfirmation.mockImplementation(() => {
        currentAccountSignal.set(resentAccount);
        lastDeliveryStatusSignal.set('delivered');
        return of<ResendResult>({ status: 'sent', account: resentAccount });
      });

      const resendButton = element.querySelector<HTMLButtonElement>(
        '[data-testid="resend-mailbox"]',
      );
      resendButton?.click();
      fixture.detectChanges();

      expect(authServiceMock.signUp).toHaveBeenCalledTimes(1);
      expect(authServiceMock.resendConfirmation).toHaveBeenCalledTimes(1);
      const successPanel = element.querySelector('[data-testid="delivery-success"]');
      expect(successPanel?.querySelector('a')?.getAttribute('href')).toBe(
        '/auth/confirm-email?token=tok-new',
      );
    });
  });

  describe('CA12 — Tarefa 10: Resultado desconhecido', () => {
    const validFormData = {
      firstName: 'Lucas',
      lastName: 'Menezes',
      email: 'lucas.menezes@provedor-publico.com',
      password: 'senhaForte123',
      confirmPassword: 'senhaForte123',
    };

    it('should end loading and show an uncertainty message without claiming creation or failure', () => {
      component.form.setValue(validFormData);
      fixture.detectChanges();

      const unknownError: AuthError = {
        code: 'UNKNOWN_OUTCOME',
        message:
          'Não foi possível confirmar se o cadastro foi concluído. Verifique sua conexão e tente novamente. Se a conta já existir, siga a orientação de acesso ou reenvio.',
      };
      authServiceMock.signUp.mockReturnValue(throwError(() => unknownError));

      component.onSubmit();
      fixture.detectChanges();

      expect(component.isLoading()).toBe(false);
      expect(component.unknownOutcomeMessage()).toContain('Não foi possível confirmar');
      expect(element.querySelector('[data-testid="sign-up-unknown"]')?.textContent).toContain(
        'Não foi possível confirmar',
      );
      expect(element.querySelector('#sign-up-error')).toBeNull();
      expect(element.querySelector('[data-testid="delivery-success"]')).toBeNull();
      expect(element.querySelector('[data-testid="delivery-failure"]')).toBeNull();

      const submitButton = element.querySelector<HTMLButtonElement>('button[type="submit"]');
      expect(submitButton?.disabled).toBe(false);
      expect(component.form.value).toEqual(validFormData);
    });
  });

  describe('CA7 — Tarefa 9: Impedir duplicação de conta existente', () => {
    it('should display access guidance when email is already registered and confirmed, without offering resend', () => {
      component.form.setValue({
        firstName: 'Ana',
        lastName: 'Paula',
        email: '  ANA@EXEMPLO.COM  ',
        password: 'senhaForte123',
        confirmPassword: 'senhaForte123',
      });
      fixture.detectChanges();

      const duplicateError: AuthError = {
        code: 'EMAIL_ALREADY_EXISTS',
        message:
          'Já existe uma conta cadastrada com este e-mail. Acesse sua conta existente para continuar.',
        fieldErrors: { email: 'Este e-mail já está cadastrado.' },
      };
      authServiceMock.signUp.mockReturnValue(throwError(() => duplicateError));

      component.onSubmit();
      fixture.detectChanges();

      const errorAlert = element.querySelector('#sign-up-error');
      expect(errorAlert?.textContent).toContain('Acesse sua conta existente');
      expect(element.querySelector('[data-testid="resend-mailbox"]')).toBeNull();
    });

    it('should display access guidance and offer resend when existing account is pending confirmation', () => {
      const pendingAccount: MockAuthAccount = {
        id: 'acc-pending',
        email: 'ana@exemplo.com',
        emailConfirmedAt: null,
        confirmationLinks: [],
        lastMessage: null,
        registrationId: 'reg-pending',
      };

      component.form.setValue({
        firstName: 'Ana',
        lastName: 'Paula',
        email: '  ANA@EXEMPLO.COM  ',
        password: 'senhaForte123',
        confirmPassword: 'senhaForte123',
      });
      fixture.detectChanges();

      const duplicatePendingError: AuthError = {
        code: 'EMAIL_ALREADY_EXISTS_PENDING',
        message:
          'Já existe uma conta cadastrada com este e-mail, aguardando confirmação. Acesse sua conta existente ou solicite o reenvio do link de confirmação.',
        fieldErrors: { email: 'Este e-mail já está cadastrado.' },
      };

      authServiceMock.signUp.mockImplementation(() => {
        currentAccountSignal.set(pendingAccount);
        lastDeliveryStatusSignal.set(null);
        return throwError(() => duplicatePendingError);
      });

      component.onSubmit();
      fixture.detectChanges();

      const errorAlert = element.querySelector('#sign-up-error');
      expect(errorAlert?.textContent).toContain('Acesse sua conta existente');
      expect(errorAlert?.textContent).toContain('reenvio');

      const resendButton = element.querySelector<HTMLButtonElement>(
        '[data-testid="resend-mailbox"]',
      );
      expect(resendButton).toBeTruthy();

      const resentAccount: MockAuthAccount = {
        ...pendingAccount,
        confirmationLinks: [
          {
            token: 'tok-resent',
            issuedAt: '2026-11-28T13:00:00.000Z',
            expiresAt: '2026-11-29T13:00:00.000Z',
            status: 'active',
          },
        ],
        lastMessage: {
          recipient: 'ana@exemplo.com',
          link: '/auth/confirm-email?token=tok-resent',
          sentAt: '2026-11-28T13:00:00.000Z',
        },
      };

      authServiceMock.resendConfirmation.mockImplementation(() => {
        currentAccountSignal.set(resentAccount);
        lastDeliveryStatusSignal.set('delivered');
        return of<ResendResult>({ status: 'sent', account: resentAccount });
      });

      resendButton?.click();
      fixture.detectChanges();

      expect(authServiceMock.resendConfirmation).toHaveBeenCalledTimes(1);
      expect(element.querySelector('[data-testid="delivery-success"]')).toBeTruthy();
      expect(element.querySelector('#sign-up-error')).toBeNull();
    });
  });
});

describe('SignUp (CA12 — Tarefa 10: retomada integrada com AuthService e MockAuthData)', () => {
  const baseUrl = 'http://localhost:3000';
  const formData = {
    firstName: 'Lucas',
    lastName: 'Menezes',
    email: 'lucas.menezes@provedor-publico.com',
    password: 'senhaForte123',
    confirmPassword: 'senhaForte123',
  };

  let fixture: ComponentFixture<SignUp>;
  let component: SignUp;
  let element: HTMLElement;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SignUp],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        AuthService,
        MockAuthData,
        { provide: AUTH_API_URL, useValue: baseUrl },
        { provide: AUTH_CLOCK, useValue: () => new Date('2026-11-27T12:00:00.000Z') },
        { provide: AUTH_TOKEN_GENERATOR, useValue: () => 'tok-resumed' },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SignUp);
    component = fixture.componentInstance;
    element = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  function fillAndSubmit(): void {
    component.form.setValue(formData);
    fixture.detectChanges();
    component.onSubmit();
    fixture.detectChanges();
  }

  it('should end loading with uncertainty on a lost response, then resume after leaving the page without duplicating the account', async () => {
    fillAndSubmit();

    httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([]);

    // O resumo da senha é calculado (Web Crypto) antes do POST da conta.
    const postAccount = await vi.waitFor(() => httpMock.expectOne(`${baseUrl}/mockAuthAccounts`));
    expect(postAccount.request.method).toBe('POST');
    expect(postAccount.request.body.email).toBe(formData.email);
    const persistedAccount: MockAuthAccount = postAccount.request.body;
    postAccount.flush(persistedAccount);

    httpMock
      .expectOne(`${baseUrl}/users`)
      .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

    fixture.detectChanges();

    expect(component.isLoading()).toBe(false);
    expect(element.querySelector('[data-testid="sign-up-unknown"]')?.textContent).toContain(
      'Não foi possível confirmar',
    );
    expect(element.querySelector('[data-testid="delivery-success"]')).toBeNull();
    expect(element.querySelector('[data-testid="delivery-failure"]')).toBeNull();
    expect(element.querySelector('button[type="submit"]')?.hasAttribute('disabled')).toBe(false);

    fixture.destroy();

    fixture = TestBed.createComponent(SignUp);
    component = fixture.componentInstance;
    element = fixture.nativeElement;
    fixture.detectChanges();

    fillAndSubmit();

    httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([persistedAccount]);
    httpMock.expectOne(`${baseUrl}/users`).flush([]);

    const postUser = httpMock.expectOne(`${baseUrl}/users`);
    expect(postUser.request.method).toBe('POST');
    expect(postUser.request.body.authUserId).toBe(persistedAccount.id);
    const existingUser: User = postUser.request.body;
    postUser.flush(existingUser);

    fixture.detectChanges();

    httpMock.expectNone(`${baseUrl}/mockAuthAccounts`);

    expect(element.querySelector('#sign-up-error')?.textContent).toContain(
      'Acesse sua conta existente',
    );
    expect(element.querySelector('#sign-up-error')?.textContent).toContain('reenvio');

    const resendButton = element.querySelector<HTMLButtonElement>('[data-testid="resend-mailbox"]');
    expect(resendButton).toBeTruthy();

    resendButton?.click();
    fixture.detectChanges();

    const resendRequest = httpMock.expectOne(`${baseUrl}/mockAuthAccounts/${persistedAccount.id}`);
    expect(resendRequest.request.method).toBe('PATCH');
    resendRequest.flush({
      ...persistedAccount,
      ...resendRequest.request.body,
    });
    fixture.detectChanges();

    expect(element.querySelector('[data-testid="delivery-success"]')?.textContent).toContain(
      formData.email,
    );
  });
});
