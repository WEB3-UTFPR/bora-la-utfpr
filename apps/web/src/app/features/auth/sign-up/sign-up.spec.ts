import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router, Routes } from '@angular/router';
import { Component, signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of, Subject, throwError } from 'rxjs';
import { SignUp } from './sign-up';
import { AuthService } from '../../../core/auth/auth';
import { AUTH_API_URL } from '../../../core/auth/mock-auth-data';
import { SUPABASE_CLIENT } from '../../../core/auth/supabase-client';
import {
  createFakeSupabase,
  FakeSupabase,
  supabaseSession,
  supabaseUser,
} from '../../../core/auth/testing/supabase-client.stub';
import {
  AuthError,
  MockAuthAccount,
  SignUpDeliveryStatus,
  SignUpResult,
  User,
} from '../../../core/auth/auth.model';

@Component({ template: '' })
class TripsStub {}

const routes: Routes = [
  { path: 'trips', component: TripsStub },
  { path: 'auth/sign-in', component: TripsStub },
];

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
      providers: [provideRouter(routes), { provide: AuthService, useValue: authServiceMock }],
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

  describe('#22 CA6 — Já conectado depois de criar a conta', () => {
    it('should go to the trip search after creating the account', async () => {
      component.form.setValue({
        firstName: 'Lucas',
        lastName: 'Menezes',
        email: 'lucas.menezes@provedor-publico.com',
        password: 'senhaForte123',
        confirmPassword: 'senhaForte123',
      });
      authServiceMock.signUp.mockReturnValue(of({} as unknown as SignUpResult));

      component.onSubmit();
      await fixture.whenStable();

      expect(TestBed.inject(Router).url).toBe('/trips');
    });

    it('should stay on the page, with the fields kept, when the sign-up fails (CA3)', async () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
      component.form.setValue({
        firstName: 'Lucas',
        lastName: 'Menezes',
        email: 'lucas.menezes@provedor-publico.com',
        password: 'senhaForte123',
        confirmPassword: 'senhaForte123',
      });
      authServiceMock.signUp.mockReturnValue(
        throwError(
          (): AuthError => ({
            code: 'NETWORK_ERROR',
            message:
              'Não foi possível concluir o cadastro devido a uma falha de conexão. Verifique sua internet e tente novamente.',
          }),
        ),
      );

      component.onSubmit();
      await fixture.whenStable();

      expect(navigate).not.toHaveBeenCalled();
      expect(element.querySelector('#sign-up-error')?.textContent).toContain(
        'Não foi possível concluir o cadastro',
      );
      expect(component.form.controls.email.value).toBe('lucas.menezes@provedor-publico.com');
    });
  });

  describe('#22 CA7 — E-mail já cadastrado', () => {
    beforeEach(() => {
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
    });

    it('should show "Este e-mail já está cadastrado." in the e-mail field, with the way to sign in', () => {
      component.onSubmit();
      fixture.detectChanges();

      const fieldError = element.querySelector('#email-error');
      expect(fieldError?.textContent).toContain('Este e-mail já está cadastrado.');
      expect(fieldError?.querySelector('a')?.getAttribute('href')).toBe('/auth/sign-in');
      expect(element.querySelector('#sign-up-error')?.textContent).toContain(
        'Acesse sua conta existente',
      );
      expect(element.querySelector('[data-testid="resend-mailbox"]')).toBeNull();
    });

    it('should drop the e-mail field error on the next attempt', () => {
      component.onSubmit();
      fixture.detectChanges();

      authServiceMock.signUp.mockReturnValue(new Subject<SignUpResult>().asObservable());
      component.form.controls.email.setValue('ana.nova@exemplo.com');
      component.onSubmit();
      fixture.detectChanges();

      expect(element.querySelector('#email-error')).toBeNull();
    });
  });
});

describe('SignUp (#22 — criar conta pelo Supabase, com o AuthService de verdade)', () => {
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
  let httpMock: HttpTestingController;
  let supabase: FakeSupabase;

  beforeEach(async () => {
    supabase = createFakeSupabase();

    await TestBed.configureTestingModule({
      imports: [SignUp],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AUTH_API_URL, useValue: baseUrl },
        { provide: SUPABASE_CLIENT, useValue: supabase.client },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SignUp);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create the account in Supabase, create the linked profile and enter the trip search connected (CA6)', async () => {
    supabase.auth.signUp.mockImplementationOnce(async ({ email, options }) => {
      const user = supabaseUser({ id: 'sb-lucas', email, user_metadata: options?.data ?? {} });
      return { data: { user, session: supabaseSession(user, 'token-lucas') }, error: null };
    });

    component.form.setValue(formData);
    component.onSubmit();

    const findProfile = await vi.waitFor(() =>
      httpMock.expectOne((request) => request.url === `${baseUrl}/users`),
    );
    expect(findProfile.request.params.get('authUserId')).toBe('sb-lucas');
    findProfile.flush([]);

    const createProfile = httpMock.expectOne({ method: 'POST', url: `${baseUrl}/users` });
    const profile = createProfile.request.body as User;
    expect(profile).toEqual(
      expect.objectContaining({ firstName: 'Lucas', lastName: 'Menezes', authUserId: 'sb-lucas' }),
    );
    expect(JSON.stringify(profile)).not.toContain(formData.password);
    createProfile.flush(profile);
    await fixture.whenStable();

    const authService = TestBed.inject(AuthService);
    expect(supabase.auth.signUp).toHaveBeenCalledWith({
      email: formData.email,
      password: formData.password,
      options: { data: { firstName: 'Lucas', lastName: 'Menezes' } },
    });
    expect(authService.isSignedIn()).toBe(true);
    expect(authService.currentUser()).toEqual(profile);
    expect(authService.accessToken()).toBe('token-lucas');
    expect(TestBed.inject(Router).url).toBe('/trips');
    // Nada é gravado nas contas simuladas do json-server.
    httpMock.expectNone(`${baseUrl}/mockAuthAccounts`);
  });
});
