import { ErrorHandler, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { AuthService } from '../../../core/auth/auth';
import {
  AuthError,
  MockAuthMessage,
  PasswordResetRequestResult,
} from '../../../core/auth/auth.model';
import { AUTH_ROUTES } from '../auth.routes';
import { ForgotPassword } from './forgot-password';

const REQUEST_DONE_MESSAGE =
  'Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha.';
const REQUEST_FAILED_MESSAGE =
  'Não foi possível enviar o link agora. Verifique sua conexão e toque em "Enviar link" de novo.';
const UNEXPECTED_MESSAGE =
  'Algo deu errado ao enviar o link. Confira o e-mail e toque em "Enviar link" de novo.';

const DEMO_MESSAGE: MockAuthMessage = {
  recipient: 'ana@exemplo.com',
  link: '/auth/reset-password?token=tok-reset-1',
  sentAt: '2026-12-06T10:00:00.000Z',
};

describe('ForgotPassword (US03, Tarefa 3 — Tela "Esqueci minha senha")', () => {
  let fixture: ComponentFixture<ForgotPassword>;
  let element: HTMLElement;
  let simulateDeliveryFailure: ReturnType<typeof signal<boolean>>;
  let setSimulateDeliveryFailure: ReturnType<typeof vi.fn<(value: boolean) => void>>;
  let requestPasswordReset: ReturnType<
    typeof vi.fn<(email: string) => Observable<PasswordResetRequestResult>>
  >;

  beforeEach(async () => {
    simulateDeliveryFailure = signal(false);
    setSimulateDeliveryFailure = vi.fn((value: boolean) => simulateDeliveryFailure.set(value));
    requestPasswordReset = vi.fn<(email: string) => Observable<PasswordResetRequestResult>>();

    await TestBed.configureTestingModule({
      imports: [ForgotPassword],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { requestPasswordReset, simulateDeliveryFailure, setSimulateDeliveryFailure },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ForgotPassword);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  function emailInput(): HTMLInputElement {
    const found = element.querySelector<HTMLInputElement>('#forgot-password-email');
    if (!found) {
      throw new Error('campo "E-mail" não encontrado');
    }
    return found;
  }

  function submitButton(): HTMLButtonElement {
    const found = element.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (!found) {
      throw new Error('botão "Enviar link" não encontrado');
    }
    return found;
  }

  async function typeEmail(value: string): Promise<void> {
    const field = emailInput();
    field.value = value;
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  async function submit(): Promise<void> {
    submitButton().click();
    await fixture.whenStable();
  }

  function text(selector: string): string {
    return element.querySelector(selector)?.textContent?.trim() ?? '';
  }

  function resetLink(): HTMLAnchorElement | null {
    return element.querySelector<HTMLAnchorElement>('[data-testid="reset-demo-message"] a');
  }

  describe('a rota', () => {
    it('serves the screen at /auth/forgot-password', () => {
      expect(AUTH_ROUTES.find((route) => route.path === 'forgot-password')?.component).toBe(
        ForgotPassword,
      );
    });
  });

  describe('a tela', () => {
    it('shows the title, the e-mail field, "Enviar link" and the link back to "Entrar"', () => {
      expect(text('h1')).toBe('Esqueci minha senha');
      expect(text('label[for="forgot-password-email"]')).toBe('E-mail');
      expect(emailInput().type).toBe('email');
      expect(submitButton().textContent?.trim()).toBe('Enviar link');

      const signInLink = element.querySelector<HTMLAnchorElement>('a[href="/auth/sign-in"]');
      expect(signInLink?.textContent?.trim()).toBe('Entrar');
    });
  });

  describe('CA8 — mensagem do campo de e-mail e botão desabilitado', () => {
    it('starts with "Enviar link" disabled and no message', () => {
      expect(submitButton().disabled).toBe(true);
      expect(element.querySelector('#forgot-password-email-error')).toBeNull();
    });

    it('asks for the e-mail when left empty', async () => {
      await typeEmail('   ');

      expect(text('#forgot-password-email-error')).toBe('Informe seu e-mail.');
      expect(emailInput().getAttribute('aria-describedby')).toBe('forgot-password-email-error');
      expect(emailInput().getAttribute('aria-invalid')).toBe('true');
      expect(submitButton().disabled).toBe(true);
    });

    it('asks for a valid e-mail when the format is wrong', async () => {
      await typeEmail('ana@');

      expect(text('#forgot-password-email-error')).toBe('Informe um e-mail válido.');
      expect(submitButton().disabled).toBe(true);
    });

    it('enables "Enviar link" once the e-mail is valid', async () => {
      await typeEmail('ana@exemplo.com');

      expect(element.querySelector('#forgot-password-email-error')).toBeNull();
      expect(submitButton().disabled).toBe(false);
    });
  });

  describe('CA1 e CA5 — pedido concluído', () => {
    it('sends the typed e-mail to the AuthService', async () => {
      requestPasswordReset.mockReturnValue(of({ demoMessage: DEMO_MESSAGE }));
      await typeEmail('ana@exemplo.com');

      await submit();

      expect(requestPasswordReset).toHaveBeenCalledTimes(1);
      expect(requestPasswordReset).toHaveBeenCalledWith('ana@exemplo.com');
    });

    it('shows the single sentence and the "Criar nova senha" link when the account exists (CA1)', async () => {
      requestPasswordReset.mockReturnValue(of({ demoMessage: DEMO_MESSAGE }));
      await typeEmail('ana@exemplo.com');

      await submit();

      expect(text('#forgot-password-done')).toBe(REQUEST_DONE_MESSAGE);
      expect(element.querySelector('#forgot-password-done')?.getAttribute('role')).toBe('status');

      const demo = element.querySelector('[data-testid="reset-demo-message"]');
      expect(demo?.textContent).toContain('ana@exemplo.com');
      expect(resetLink()?.textContent?.trim()).toBe('Criar nova senha');
      expect(resetLink()?.getAttribute('href')).toBe('/auth/reset-password?token=tok-reset-1');
    });

    it('shows the same sentence and no message in the demo mailbox when there is no account (CA5)', async () => {
      requestPasswordReset.mockReturnValue(of({ demoMessage: null }));
      await typeEmail('ninguem@exemplo.com');

      await submit();

      expect(text('#forgot-password-done')).toBe(REQUEST_DONE_MESSAGE);
      expect(element.querySelector('[data-testid="reset-demo-message"]')).toBeNull();
      expect(resetLink()).toBeNull();
      expect(text('[data-testid="reset-demo-empty"]')).toContain('Nenhuma mensagem');
    });

    it('shows no sentence and no link before any request', () => {
      expect(element.querySelector('#forgot-password-done')).toBeNull();
      expect(resetLink()).toBeNull();
    });
  });

  describe('CA1 — caixa de entrada de demonstração', () => {
    it('warns that no real e-mail was sent', () => {
      expect(element.textContent).toContain('demonstração');
      expect(element.textContent).toContain('Nenhum e-mail real foi enviado');
    });

    it('toggles "Simular falha no envio" through the AuthService', async () => {
      const checkbox = element.querySelector<HTMLInputElement>('#forgot-password-simulate-failure');
      expect(checkbox?.checked).toBe(false);
      expect(text('label[for="forgot-password-simulate-failure"]')).toBe('Simular falha no envio');

      checkbox?.click();
      await fixture.whenStable();

      expect(setSimulateDeliveryFailure).toHaveBeenCalledWith(true);
      expect(checkbox?.checked).toBe(true);
    });
  });

  describe('CA6 — falha no envio', () => {
    it('disables "Enviar link" while the request is running', async () => {
      const pending = new Subject<PasswordResetRequestResult>();
      requestPasswordReset.mockReturnValue(pending.asObservable());
      await typeEmail('ana@exemplo.com');

      await submit();

      expect(submitButton().disabled).toBe(true);
      submitButton().click();
      expect(requestPasswordReset).toHaveBeenCalledTimes(1);

      pending.next({ demoMessage: DEMO_MESSAGE });
      pending.complete();
      await fixture.whenStable();

      expect(submitButton().disabled).toBe(false);
    });

    it('shows the failure, keeps the e-mail and allows a new attempt', async () => {
      const failed: AuthError = { code: 'RESET_REQUEST_FAILED', message: REQUEST_FAILED_MESSAGE };
      requestPasswordReset.mockReturnValueOnce(throwError(() => failed));
      await typeEmail('ana@exemplo.com');

      await submit();

      expect(text('#forgot-password-error')).toBe(REQUEST_FAILED_MESSAGE);
      expect(element.querySelector('#forgot-password-error')?.getAttribute('role')).toBe('alert');
      expect(element.querySelector('#forgot-password-done')).toBeNull();
      expect(resetLink()).toBeNull();
      expect(emailInput().value).toBe('ana@exemplo.com');
      expect(submitButton().disabled).toBe(false);

      requestPasswordReset.mockReturnValueOnce(of({ demoMessage: DEMO_MESSAGE }));
      await submit();

      expect(requestPasswordReset).toHaveBeenCalledTimes(2);
      expect(element.querySelector('#forgot-password-error')).toBeNull();
      expect(text('#forgot-password-done')).toBe(REQUEST_DONE_MESSAGE);
    });
  });

  describe('defeito interno', () => {
    it('sends the defect to the ErrorHandler and shows the generic message', async () => {
      const handleError = vi
        .spyOn(TestBed.inject(ErrorHandler), 'handleError')
        .mockImplementation(() => undefined);
      const defect = new Error('defeito interno');
      requestPasswordReset.mockReturnValueOnce(throwError(() => defect));
      await typeEmail('ana@exemplo.com');

      await submit();

      expect(handleError).toHaveBeenCalledWith(defect);
      expect(text('#forgot-password-error')).toBe(UNEXPECTED_MESSAGE);
      expect(emailInput().value).toBe('ana@exemplo.com');
      expect(submitButton().disabled).toBe(false);
    });

    it('does not send the expected failure to the ErrorHandler', async () => {
      const handleError = vi
        .spyOn(TestBed.inject(ErrorHandler), 'handleError')
        .mockImplementation(() => undefined);
      requestPasswordReset.mockReturnValueOnce(
        throwError(() => ({ code: 'RESET_REQUEST_FAILED', message: REQUEST_FAILED_MESSAGE })),
      );
      await typeEmail('ana@exemplo.com');

      await submit();

      expect(handleError).not.toHaveBeenCalled();
    });
  });
});
