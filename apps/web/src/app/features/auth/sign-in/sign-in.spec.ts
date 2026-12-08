import { ErrorHandler, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { AuthService } from '../../../core/auth/auth';
import { AuthError, SignInPayload, User } from '../../../core/auth/auth.model';
import { AUTH_ROUTES } from '../auth.routes';
import { SignIn } from './sign-in';

const INVALID_CREDENTIALS_MESSAGE = 'E-mail ou senha incorretos. Confira e tente de novo.';
const SIGN_IN_FAILED_MESSAGE =
  'Não foi possível entrar agora. Verifique sua conexão e toque em "Acessar plataforma" de novo.';
const UNEXPECTED_MESSAGE =
  'Algo deu errado ao entrar. Confira os dados e toque em "Acessar plataforma" de novo.';

const SIGNED_IN_USER: User = {
  id: 'user-demo-1',
  firstName: 'Ana',
  lastName: 'Souza',
  authUserId: 'account-1',
  recoveryStreak: 0,
  infractionCount: 0,
  blockCount: 0,
};

describe('SignIn (US02, Tarefa 4 — Tela de entrada)', () => {
  let fixture: ComponentFixture<SignIn>;
  let element: HTMLElement;
  let router: Router;
  let canDrive: ReturnType<typeof signal<boolean>>;
  let signIn: ReturnType<typeof vi.fn<(payload: SignInPayload) => Observable<User>>>;

  beforeEach(async () => {
    canDrive = signal(false);
    signIn = vi.fn<(payload: SignInPayload) => Observable<User>>();

    await TestBed.configureTestingModule({
      imports: [SignIn],
      providers: [provideRouter([]), { provide: AuthService, useValue: { signIn, canDrive } }],
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    fixture = TestBed.createComponent(SignIn);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  function input(id: string): HTMLInputElement {
    const found = element.querySelector<HTMLInputElement>(`#${id}`);
    if (!found) {
      throw new Error(`campo #${id} não encontrado`);
    }
    return found;
  }

  function submitButton(): HTMLButtonElement {
    const found = element.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (!found) {
      throw new Error('botão "Acessar plataforma" não encontrado');
    }
    return found;
  }

  async function type(id: string, value: string): Promise<void> {
    const field = input(id);
    field.value = value;
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  async function fillValidForm(): Promise<void> {
    await type('sign-in-email', 'ana@exemplo.com');
    await type('sign-in-password', 'senha-secreta');
  }

  async function submit(): Promise<void> {
    submitButton().click();
    await fixture.whenStable();
  }

  function alertText(): string {
    return element.querySelector('#sign-in-error')?.textContent?.trim() ?? '';
  }

  describe('a rota', () => {
    it('serves the screen at /auth/sign-in', () => {
      expect(AUTH_ROUTES.find((route) => route.path === 'sign-in')?.component).toBe(SignIn);
    });
  });

  describe('a tela', () => {
    it('shows the fields, "Lembrar de mim" unchecked, the button and the link to "Criar conta"', () => {
      expect(element.querySelector('h1')?.textContent?.trim()).toBe('Entrar');
      expect(element.querySelector('label[for="sign-in-email"]')?.textContent?.trim()).toBe(
        'E-mail',
      );
      expect(element.querySelector('label[for="sign-in-password"]')?.textContent?.trim()).toBe(
        'Senha de acesso',
      );
      expect(input('sign-in-password').type).toBe('password');
      expect(element.querySelector('label[for="sign-in-remember-me"]')?.textContent?.trim()).toBe(
        'Lembrar de mim neste aparelho',
      );
      expect(input('sign-in-remember-me').checked).toBe(false);
      expect(submitButton().textContent?.trim()).toBe('Acessar plataforma');

      const signUpLink = element.querySelector<HTMLAnchorElement>('a[href="/auth/sign-up"]');
      expect(signUpLink?.textContent?.trim()).toBe('Criar conta');
    });
  });

  describe('US03 CA7 — "Esqueci minha senha?"', () => {
    function forgotPasswordLink(): HTMLAnchorElement | undefined {
      return [...element.querySelectorAll<HTMLAnchorElement>('a')].find(
        (link) => link.textContent?.trim() === 'Esqueci minha senha?',
      );
    }

    it('shows the link to /auth/forgot-password below the password field', () => {
      const link = forgotPasswordLink();

      expect(link?.getAttribute('href')).toBe('/auth/forgot-password');
      const passwordField = input('sign-in-password');
      expect(
        passwordField.compareDocumentPosition(link!) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        link!.compareDocumentPosition(input('sign-in-remember-me')) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it('goes to /auth/forgot-password when tapped', async () => {
      forgotPasswordLink()?.click();
      await fixture.whenStable();

      expect(router.navigateByUrl).toHaveBeenCalledTimes(1);
      const [target] = vi.mocked(router.navigateByUrl).mock.calls[0];
      expect(target instanceof UrlTree ? router.serializeUrl(target) : target).toBe(
        '/auth/forgot-password',
      );
    });
  });

  describe('CA9 — mensagens de cada campo e botão desabilitado', () => {
    it('starts with "Acessar plataforma" disabled and no message', () => {
      expect(submitButton().disabled).toBe(true);
      expect(element.querySelector('#sign-in-email-error')).toBeNull();
      expect(element.querySelector('#sign-in-password-error')).toBeNull();
    });

    it('asks for the e-mail and the password when left empty', async () => {
      await type('sign-in-email', '   ');
      await type('sign-in-password', '');

      expect(element.querySelector('#sign-in-email-error')?.textContent?.trim()).toBe(
        'Informe seu e-mail.',
      );
      expect(element.querySelector('#sign-in-password-error')?.textContent?.trim()).toBe(
        'Informe sua senha.',
      );
      expect(input('sign-in-email').getAttribute('aria-describedby')).toBe('sign-in-email-error');
      expect(input('sign-in-password').getAttribute('aria-describedby')).toBe(
        'sign-in-password-error',
      );
      expect(submitButton().disabled).toBe(true);
    });

    it('asks for a valid e-mail when the format is wrong', async () => {
      await type('sign-in-email', 'ana@');
      await type('sign-in-password', 'senha-secreta');

      expect(element.querySelector('#sign-in-email-error')?.textContent?.trim()).toBe(
        'Informe um e-mail válido.',
      );
      expect(submitButton().disabled).toBe(true);
    });

    it('enables "Acessar plataforma" once both fields are valid', async () => {
      await fillValidForm();

      expect(element.querySelector('#sign-in-email-error')).toBeNull();
      expect(element.querySelector('#sign-in-password-error')).toBeNull();
      expect(submitButton().disabled).toBe(false);
    });
  });

  describe('envio', () => {
    it('sends e-mail, password and "Lembrar de mim" to the AuthService', async () => {
      signIn.mockReturnValue(of(SIGNED_IN_USER));
      await fillValidForm();
      input('sign-in-remember-me').click();
      await fixture.whenStable();

      await submit();

      expect(signIn).toHaveBeenCalledTimes(1);
      expect(signIn).toHaveBeenCalledWith({
        email: 'ana@exemplo.com',
        password: 'senha-secreta',
        rememberMe: true,
      });
    });
  });

  describe('CA5 — e-mail ou senha incorretos', () => {
    it('shows the single message, keeps the fields and allows a new attempt', async () => {
      const invalid: AuthError = {
        code: 'INVALID_CREDENTIALS',
        message: INVALID_CREDENTIALS_MESSAGE,
      };
      signIn.mockReturnValueOnce(throwError(() => invalid));
      await fillValidForm();

      await submit();

      expect(alertText()).toBe(INVALID_CREDENTIALS_MESSAGE);
      expect(input('sign-in-email').value).toBe('ana@exemplo.com');
      expect(input('sign-in-password').value).toBe('senha-secreta');
      expect(submitButton().disabled).toBe(false);
      expect(router.navigateByUrl).not.toHaveBeenCalled();

      signIn.mockReturnValueOnce(of(SIGNED_IN_USER));
      await submit();

      expect(signIn).toHaveBeenCalledTimes(2);
      expect(alertText()).toBe('');
    });
  });

  describe('CA7 — falha no serviço de acesso', () => {
    it('disables "Acessar plataforma" while signing in', async () => {
      const pending = new Subject<User>();
      signIn.mockReturnValue(pending.asObservable());
      await fillValidForm();

      await submit();

      expect(submitButton().disabled).toBe(true);
      submitButton().click();
      expect(signIn).toHaveBeenCalledTimes(1);

      pending.next(SIGNED_IN_USER);
      pending.complete();
      await fixture.whenStable();
    });

    it('shows the failure, keeps the fields and allows a new attempt', async () => {
      const failed: AuthError = { code: 'SIGN_IN_FAILED', message: SIGN_IN_FAILED_MESSAGE };
      signIn.mockReturnValueOnce(throwError(() => failed));
      await fillValidForm();

      await submit();

      expect(alertText()).toBe(SIGN_IN_FAILED_MESSAGE);
      expect(element.querySelector('#sign-in-error')?.getAttribute('role')).toBe('alert');
      expect(input('sign-in-email').value).toBe('ana@exemplo.com');
      expect(input('sign-in-password').value).toBe('senha-secreta');
      expect(submitButton().disabled).toBe(false);

      signIn.mockReturnValueOnce(of(SIGNED_IN_USER));
      await submit();

      expect(signIn).toHaveBeenCalledTimes(2);
    });
  });

  describe('defeito interno', () => {
    it('sends the defect to the ErrorHandler and shows the generic message', async () => {
      const handleError = vi
        .spyOn(TestBed.inject(ErrorHandler), 'handleError')
        .mockImplementation(() => undefined);
      const defect = new Error('defeito interno');
      signIn.mockReturnValueOnce(throwError(() => defect));
      await fillValidForm();

      await submit();

      expect(handleError).toHaveBeenCalledWith(defect);
      expect(alertText()).toBe(UNEXPECTED_MESSAGE);
      expect(alertText()).not.toContain('defeito interno');
      expect(input('sign-in-email').value).toBe('ana@exemplo.com');
      expect(submitButton().disabled).toBe(false);
    });

    it('does not send expected AuthService errors to the ErrorHandler', async () => {
      const handleError = vi
        .spyOn(TestBed.inject(ErrorHandler), 'handleError')
        .mockImplementation(() => undefined);
      signIn.mockReturnValueOnce(
        throwError(() => ({ code: 'SIGN_IN_FAILED', message: SIGN_IN_FAILED_MESSAGE })),
      );
      await fillValidForm();

      await submit();

      expect(handleError).not.toHaveBeenCalled();
    });
  });

  describe('CA1 — ida depois de entrar', () => {
    async function signInWith(returnUrl: string | undefined): Promise<void> {
      canDrive.set(true);
      signIn.mockReturnValue(of(SIGNED_IN_USER));
      fixture.componentRef.setInput('returnUrl', returnUrl);
      await fillValidForm();
      await submit();
    }

    it('goes to /trips when there is no returnUrl', async () => {
      await signInWith(undefined);

      expect(router.navigateByUrl).toHaveBeenCalledWith('/trips');
    });

    it('goes back to the internal returnUrl kept by the guard', async () => {
      await signInWith('/trips/new?from=menu');

      expect(router.navigateByUrl).toHaveBeenCalledWith('/trips/new?from=menu');
    });

    it.each([
      'https://malicioso.example/roubo',
      '//malicioso.example/roubo',
      '/\\malicioso.example/roubo',
      'javascript:alert(1)',
      'vehicles',
      '',
    ])(
      'ignores the returnUrl "%s", which is not an internal path, and goes to /trips',
      async (url) => {
        await signInWith(url);

        expect(router.navigateByUrl).toHaveBeenCalledWith('/trips');
      },
    );

    async function signInWithoutDriving(returnUrl: string): Promise<void> {
      signIn.mockReturnValue(of(SIGNED_IN_USER));
      canDrive.set(false);
      fixture.componentRef.setInput('returnUrl', returnUrl);
      await fillValidForm();
      await submit();
    }

    it.each(['/vehicles', '/trips/new', '/trips/new?from=menu'])(
      'goes to /trips when the account cannot drive (pending or blocked), even with returnUrl "%s"',
      async (url) => {
        await signInWithoutDriving(url);

        expect(router.navigateByUrl).toHaveBeenCalledWith('/trips');
      },
    );

    // US04 CA11: quem tocou em "Solicitar carona" volta para a viagem e lá vê o botão
    // desligado com o motivo (e-mail pendente ou conta bloqueada).
    it.each(['e-mail pendente', 'conta bloqueada'])(
      'goes back to the trip detail in returnUrl even when the account cannot drive (%s)',
      async () => {
        await signInWithoutDriving('/trips/trip-1');

        expect(router.navigateByUrl).toHaveBeenCalledWith('/trips/trip-1');
      },
    );

    it('still ignores a returnUrl that is not an internal path when the account cannot drive', async () => {
      await signInWithoutDriving('//malicioso.example/trips/trip-1');

      expect(router.navigateByUrl).toHaveBeenCalledWith('/trips');
    });

    it('does not navigate when the screen was left while signing in', async () => {
      const pending = new Subject<User>();
      signIn.mockReturnValue(pending.asObservable());
      canDrive.set(true);
      fixture.componentRef.setInput('returnUrl', '/vehicles');
      await fillValidForm();
      await submit();

      fixture.destroy();
      pending.next(SIGNED_IN_USER);
      pending.complete();

      expect(router.navigateByUrl).not.toHaveBeenCalled();
    });
  });
});
