import { ErrorHandler } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { AuthService } from '../../../core/auth/auth';
import {
  AuthError,
  PasswordResetStatus,
  PasswordResetTokenStatus,
} from '../../../core/auth/auth.model';
import { AUTH_ROUTES } from '../auth.routes';
import { ResetPassword } from './reset-password';

const INVALID_LINK_MESSAGE = 'Este link não vale mais. Peça um novo link para criar sua senha.';
const SUCCESS_MESSAGE = 'Senha alterada. Entre com a nova senha.';
const CHECK_FAILED_MESSAGE =
  'Não foi possível conferir o link agora. Verifique sua conexão e tente de novo.';
const RESET_FAILED_MESSAGE =
  'Não foi possível salvar a nova senha. Sua senha anterior continua valendo. Toque em "Salvar nova senha" de novo.';
const RESET_UNKNOWN_MESSAGE =
  'Não conseguimos confirmar se a senha foi alterada. Tente entrar com a nova senha. Se não funcionar, peça outro link.';
const UNEXPECTED_CHECK_MESSAGE =
  'Algo deu errado ao conferir o link. Toque em "Tentar de novo" para conferir outra vez.';
const UNEXPECTED_RESET_MESSAGE =
  'Algo deu errado ao salvar a nova senha. Toque em "Salvar nova senha" de novo.';

describe('ResetPassword (US03, Tarefa 4 — Tela "Criar nova senha")', () => {
  let fixture: ComponentFixture<ResetPassword>;
  let element: HTMLElement;
  let checkPasswordResetToken: ReturnType<
    typeof vi.fn<(token: string) => Observable<PasswordResetTokenStatus>>
  >;
  let resetPassword: ReturnType<
    typeof vi.fn<(token: string, newPassword: string) => Observable<PasswordResetStatus>>
  >;
  let signIn: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    checkPasswordResetToken = vi.fn<(token: string) => Observable<PasswordResetTokenStatus>>();
    resetPassword =
      vi.fn<(token: string, newPassword: string) => Observable<PasswordResetStatus>>();
    signIn = vi.fn();

    await TestBed.configureTestingModule({
      imports: [ResetPassword],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { checkPasswordResetToken, resetPassword, signIn },
        },
      ],
    }).compileComponents();
  });

  async function open(token = 'tok-reset-1'): Promise<void> {
    fixture = TestBed.createComponent(ResetPassword);
    element = fixture.nativeElement;
    fixture.componentRef.setInput('token', token);
    await fixture.whenStable();
  }

  async function openValid(): Promise<void> {
    checkPasswordResetToken.mockReturnValue(of('valid'));
    await open();
  }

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
      throw new Error('botão "Salvar nova senha" não encontrado');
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

  async function fillValid(): Promise<void> {
    await type('reset-password-password', 'novasenha123');
    await type('reset-password-confirm', 'novasenha123');
  }

  async function submit(): Promise<void> {
    submitButton().click();
    await fixture.whenStable();
  }

  function text(selector: string): string {
    return element.querySelector(selector)?.textContent?.trim() ?? '';
  }

  function form(): HTMLFormElement | null {
    return element.querySelector('form');
  }

  function buttonByText(label: string): HTMLButtonElement | undefined {
    return Array.from(element.querySelectorAll<HTMLButtonElement>('button')).find(
      (button) => button.textContent?.trim() === label,
    );
  }

  describe('a rota', () => {
    it('serves the screen at /auth/reset-password', () => {
      expect(AUTH_ROUTES.find((route) => route.path === 'reset-password')?.component).toBe(
        ResetPassword,
      );
    });
  });

  describe('conferência do link ao abrir', () => {
    it('checks the token received by the URL', async () => {
      await openValid();

      expect(checkPasswordResetToken).toHaveBeenCalledWith('tok-reset-1');
    });

    it('shows a loading state and no form while the link is being checked', async () => {
      const pending = new Subject<PasswordResetTokenStatus>();
      checkPasswordResetToken.mockReturnValue(pending.asObservable());

      await open();

      expect(element.querySelector('[data-testid="reset-password-checking"]')).not.toBeNull();
      expect(form()).toBeNull();

      pending.next('valid');
      pending.complete();
      await fixture.whenStable();

      expect(element.querySelector('[data-testid="reset-password-checking"]')).toBeNull();
      expect(form()).not.toBeNull();
    });

    it('shows the title, both fields and "Salvar nova senha" for a valid link', async () => {
      await openValid();

      expect(text('h1')).toBe('Criar nova senha');
      expect(text('label[for="reset-password-password"]')).toBe('Nova senha');
      expect(text('label[for="reset-password-confirm"]')).toBe('Confirmar nova senha');
      expect(input('reset-password-password').type).toBe('password');
      expect(input('reset-password-confirm').type).toBe('password');
      expect(submitButton().textContent?.trim()).toBe('Salvar nova senha');
    });
  });

  describe('CA4 — link inválido', () => {
    it('hides the form and points to /auth/forgot-password', async () => {
      checkPasswordResetToken.mockReturnValue(of('invalid'));

      await open('tok-vencido');

      expect(form()).toBeNull();
      expect(text('#reset-password-invalid')).toContain(INVALID_LINK_MESSAGE);
      const link = element.querySelector<HTMLAnchorElement>(
        '#reset-password-invalid a[href="/auth/forgot-password"]',
      );
      expect(link).not.toBeNull();
      expect(resetPassword).not.toHaveBeenCalled();
    });

    it('switches to the guidance when the link expires with the screen open', async () => {
      await openValid();
      resetPassword.mockReturnValue(of('invalid'));
      await fillValid();

      await submit();

      expect(form()).toBeNull();
      expect(text('#reset-password-invalid')).toContain(INVALID_LINK_MESSAGE);
      expect(
        element.querySelector('#reset-password-invalid a[href="/auth/forgot-password"]'),
      ).not.toBeNull();
    });
  });

  describe('falha ao conferir o link (ajuste da Tarefa 2)', () => {
    it('shows the failure, neither the form nor the invalid guidance, and checks again', async () => {
      const failed: AuthError = { code: 'RESET_CHECK_FAILED', message: CHECK_FAILED_MESSAGE };
      checkPasswordResetToken.mockReturnValueOnce(throwError(() => failed));

      await open();

      expect(text('#reset-password-check-error')).toContain(CHECK_FAILED_MESSAGE);
      expect(element.querySelector('#reset-password-check-error [role="alert"]')).not.toBeNull();
      expect(form()).toBeNull();
      expect(element.querySelector('#reset-password-invalid')).toBeNull();

      checkPasswordResetToken.mockReturnValueOnce(of('valid'));
      buttonByText('Tentar de novo')?.click();
      await fixture.whenStable();

      expect(checkPasswordResetToken).toHaveBeenCalledTimes(2);
      expect(checkPasswordResetToken).toHaveBeenLastCalledWith('tok-reset-1');
      expect(element.querySelector('#reset-password-check-error')).toBeNull();
      expect(form()).not.toBeNull();
    });

    it('sends an internal defect to the ErrorHandler and shows the generic message', async () => {
      const handleError = vi
        .spyOn(TestBed.inject(ErrorHandler), 'handleError')
        .mockImplementation(() => undefined);
      const defect = new Error('defeito interno');
      checkPasswordResetToken.mockReturnValueOnce(throwError(() => defect));

      await open();

      expect(handleError).toHaveBeenCalledWith(defect);
      expect(text('#reset-password-check-error')).toContain(UNEXPECTED_CHECK_MESSAGE);
      expect(form()).toBeNull();
      expect(buttonByText('Tentar de novo')).toBeDefined();
    });
  });

  describe('CA8 — mensagens dos campos e botão desabilitado', () => {
    beforeEach(async () => {
      await openValid();
    });

    it('starts with "Salvar nova senha" disabled and no messages', () => {
      expect(submitButton().disabled).toBe(true);
      expect(element.querySelector('#reset-password-password-error')).toBeNull();
      expect(element.querySelector('#reset-password-confirm-error')).toBeNull();
    });

    it('asks for the new password when left empty', async () => {
      await type('reset-password-password', '');

      expect(text('#reset-password-password-error')).toBe('Informe a nova senha.');
      expect(input('reset-password-password').getAttribute('aria-describedby')).toBe(
        'reset-password-password-error',
      );
      expect(input('reset-password-password').getAttribute('aria-invalid')).toBe('true');
      expect(submitButton().disabled).toBe(true);
    });

    it('requires at least 8 characters', async () => {
      await type('reset-password-password', 'curta12');

      expect(text('#reset-password-password-error')).toBe(
        'A senha deve ter no mínimo 8 caracteres.',
      );
      expect(submitButton().disabled).toBe(true);
    });

    it('asks to confirm the new password when the confirmation is left empty', async () => {
      await type('reset-password-password', 'novasenha123');
      await type('reset-password-confirm', '');

      expect(text('#reset-password-confirm-error')).toBe('Confirme a nova senha.');
      expect(submitButton().disabled).toBe(true);
    });

    it('says the passwords do not match', async () => {
      await type('reset-password-password', 'novasenha123');
      await type('reset-password-confirm', 'outrasenha123');

      expect(text('#reset-password-confirm-error')).toBe('As senhas não conferem.');
      expect(input('reset-password-confirm').getAttribute('aria-invalid')).toBe('true');
      expect(submitButton().disabled).toBe(true);
    });

    it('enables "Salvar nova senha" once both fields are valid and equal', async () => {
      await fillValid();

      expect(element.querySelector('#reset-password-password-error')).toBeNull();
      expect(element.querySelector('#reset-password-confirm-error')).toBeNull();
      expect(submitButton().disabled).toBe(false);
    });
  });

  describe('CA2 — senha alterada', () => {
    it('sends the token and the new password, shows the success and the sign-in link without signing in', async () => {
      await openValid();
      resetPassword.mockReturnValue(of('reset'));
      await fillValid();

      await submit();

      expect(resetPassword).toHaveBeenCalledTimes(1);
      expect(resetPassword).toHaveBeenCalledWith('tok-reset-1', 'novasenha123');
      expect(text('#reset-password-done')).toContain(SUCCESS_MESSAGE);
      expect(element.querySelector('#reset-password-done [role="status"]')).not.toBeNull();
      expect(element.querySelector('#reset-password-done a[href="/auth/sign-in"]')).not.toBeNull();
      expect(form()).toBeNull();
      expect(signIn).not.toHaveBeenCalled();
    });
  });

  describe('CA6 — falha ao salvar', () => {
    it('disables "Salvar nova senha" while saving', async () => {
      await openValid();
      const pending = new Subject<PasswordResetStatus>();
      resetPassword.mockReturnValue(pending.asObservable());
      await fillValid();

      await submit();

      expect(submitButton().disabled).toBe(true);
      submitButton().click();
      expect(resetPassword).toHaveBeenCalledTimes(1);

      pending.error({ code: 'RESET_FAILED', message: RESET_FAILED_MESSAGE } satisfies AuthError);
      await fixture.whenStable();

      expect(submitButton().disabled).toBe(false);
    });

    it('shows the failure, keeps the fields and allows a new attempt', async () => {
      await openValid();
      const failed: AuthError = { code: 'RESET_FAILED', message: RESET_FAILED_MESSAGE };
      resetPassword.mockReturnValueOnce(throwError(() => failed));
      await fillValid();

      await submit();

      expect(text('#reset-password-error')).toBe(RESET_FAILED_MESSAGE);
      expect(element.querySelector('#reset-password-error')?.getAttribute('role')).toBe('alert');
      expect(input('reset-password-password').value).toBe('novasenha123');
      expect(input('reset-password-confirm').value).toBe('novasenha123');
      expect(submitButton().disabled).toBe(false);

      resetPassword.mockReturnValueOnce(of('reset'));
      await submit();

      expect(resetPassword).toHaveBeenCalledTimes(2);
      expect(element.querySelector('#reset-password-error')).toBeNull();
      expect(text('#reset-password-done')).toContain(SUCCESS_MESSAGE);
    });
  });

  describe('CA9 — resposta perdida', () => {
    it('leaves the loading state and shows the message without claiming success or failure', async () => {
      await openValid();
      const unknown: AuthError = { code: 'RESET_UNKNOWN', message: RESET_UNKNOWN_MESSAGE };
      resetPassword.mockReturnValueOnce(throwError(() => unknown));
      await fillValid();

      await submit();

      expect(text('#reset-password-unknown')).toBe(RESET_UNKNOWN_MESSAGE);
      expect(element.querySelector('#reset-password-unknown')?.getAttribute('role')).toBe('status');
      expect(element.querySelector('#reset-password-done')).toBeNull();
      expect(element.querySelector('#reset-password-error')).toBeNull();
      expect(submitButton().disabled).toBe(false);
      expect(signIn).not.toHaveBeenCalled();
    });
  });

  describe('defeito interno ao salvar', () => {
    it('sends the defect to the ErrorHandler and shows the generic message', async () => {
      const handleError = vi
        .spyOn(TestBed.inject(ErrorHandler), 'handleError')
        .mockImplementation(() => undefined);
      await openValid();
      const defect = new Error('defeito interno');
      resetPassword.mockReturnValueOnce(throwError(() => defect));
      await fillValid();

      await submit();

      expect(handleError).toHaveBeenCalledWith(defect);
      expect(text('#reset-password-error')).toBe(UNEXPECTED_RESET_MESSAGE);
      expect(input('reset-password-password').value).toBe('novasenha123');
      expect(submitButton().disabled).toBe(false);
    });

    it('does not send the expected failures to the ErrorHandler', async () => {
      const handleError = vi
        .spyOn(TestBed.inject(ErrorHandler), 'handleError')
        .mockImplementation(() => undefined);
      await openValid();
      resetPassword.mockReturnValueOnce(
        throwError(() => ({ code: 'RESET_FAILED', message: RESET_FAILED_MESSAGE })),
      );
      await fillValid();

      await submit();

      expect(handleError).not.toHaveBeenCalled();
    });
  });
});
