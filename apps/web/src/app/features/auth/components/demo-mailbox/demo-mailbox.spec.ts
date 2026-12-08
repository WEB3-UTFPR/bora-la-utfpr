import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { DemoMailbox } from './demo-mailbox';
import { AuthService, ResendResult } from '../../../../core/auth/auth';
import { AuthError, MockAuthAccount, SignUpDeliveryStatus } from '../../../../core/auth/auth.model';

describe('DemoMailbox (CA2 & CA11 — Painel de demonstração de e-mail)', () => {
  let fixture: ComponentFixture<DemoMailbox>;
  let element: HTMLElement;
  let currentAccountSignal: ReturnType<typeof signal<MockAuthAccount | null>>;
  let lastDeliveryStatusSignal: ReturnType<typeof signal<SignUpDeliveryStatus | null>>;
  let simulateDeliveryFailureSignal: ReturnType<typeof signal<boolean>>;
  let authServiceMock: {
    currentAccount: ReturnType<typeof signal<MockAuthAccount | null>>;
    lastDeliveryStatus: ReturnType<typeof signal<SignUpDeliveryStatus | null>>;
    simulateDeliveryFailure: ReturnType<typeof signal<boolean>>;
    setSimulateDeliveryFailure: ReturnType<typeof vi.fn>;
    resendConfirmation: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    currentAccountSignal = signal<MockAuthAccount | null>(null);
    lastDeliveryStatusSignal = signal<SignUpDeliveryStatus | null>(null);
    simulateDeliveryFailureSignal = signal<boolean>(false);

    authServiceMock = {
      currentAccount: currentAccountSignal,
      lastDeliveryStatus: lastDeliveryStatusSignal,
      simulateDeliveryFailure: simulateDeliveryFailureSignal,
      setSimulateDeliveryFailure: vi.fn((value: boolean) => {
        simulateDeliveryFailureSignal.set(value);
      }),
      resendConfirmation: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [DemoMailbox],
      providers: [provideRouter([]), { provide: AuthService, useValue: authServiceMock }],
    }).compileComponents();

    fixture = TestBed.createComponent(DemoMailbox);
    element = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('should display demonstration notice stating no real email is sent', () => {
    expect(element.textContent).toContain('demonstração');
    expect(element.textContent).toContain('Nenhum e-mail real foi enviado');
  });

  it('should display recipient, navigable link to /auth/confirm-email and success status on delivered message (CA2)', () => {
    currentAccountSignal.set({
      id: 'acc-1',
      email: 'maria@exemplo.com',
      emailConfirmedAt: null,
      confirmationLinks: [
        {
          token: 'token-abc-123',
          issuedAt: '2026-11-27T10:00:00.000Z',
          expiresAt: '2026-11-28T10:00:00.000Z',
          status: 'active',
        },
      ],
      lastMessage: {
        recipient: 'maria@exemplo.com',
        link: '/auth/confirm-email?token=token-abc-123',
        sentAt: '2026-11-27T10:00:00.000Z',
      },
      registrationId: 'reg-1',
    });
    lastDeliveryStatusSignal.set('delivered');
    fixture.detectChanges();

    const successPanel = element.querySelector('[data-testid="delivery-success"]');
    expect(successPanel).toBeTruthy();
    expect(element.querySelector('[data-testid="delivery-failure"]')).toBeNull();
    expect(successPanel?.textContent).toContain('maria@exemplo.com');

    const link = successPanel?.querySelector<HTMLAnchorElement>('a');
    expect(link).toBeTruthy();
    expect(link?.getAttribute('href')).toBe('/auth/confirm-email?token=token-abc-123');
  });

  it('should allow toggling simulated delivery failure', () => {
    const checkbox = element.querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(checkbox).toBeTruthy();
    expect(checkbox?.checked).toBe(false);

    checkbox?.click();
    fixture.detectChanges();

    expect(authServiceMock.setSimulateDeliveryFailure).toHaveBeenCalledWith(true);
    expect(simulateDeliveryFailureSignal()).toBe(true);
  });

  it('should display distinct failure message and pending account state when delivery fails (CA11)', () => {
    currentAccountSignal.set({
      id: 'acc-2',
      email: 'joao@exemplo.com',
      emailConfirmedAt: null,
      confirmationLinks: [],
      lastMessage: null,
      registrationId: 'reg-2',
    });
    lastDeliveryStatusSignal.set('failed');
    fixture.detectChanges();

    const failurePanel = element.querySelector('[data-testid="delivery-failure"]');
    expect(failurePanel).toBeTruthy();
    expect(failurePanel?.getAttribute('role')).toBe('alert');
    expect(element.querySelector('[data-testid="delivery-success"]')).toBeNull();
    expect(failurePanel?.textContent).toContain('Falha no envio simulado');
    expect(failurePanel?.textContent).toContain('pendente');
    expect(failurePanel?.querySelector('a')).toBeNull();
  });

  describe('CA5 & CA11 — Reenvio da confirmação', () => {
    const pendingAccount: MockAuthAccount = {
      id: 'acc-resend',
      email: 'joao@exemplo.com',
      emailConfirmedAt: null,
      confirmationLinks: [],
      lastMessage: null,
      registrationId: 'reg-resend',
    };

    const deliveredAccount: MockAuthAccount = {
      ...pendingAccount,
      confirmationLinks: [
        {
          token: 'tok-old',
          issuedAt: '2026-11-27T12:00:00.000Z',
          expiresAt: '2026-11-28T12:00:00.000Z',
          status: 'active',
        },
      ],
      lastMessage: {
        recipient: 'joao@exemplo.com',
        link: '/auth/confirm-email?token=tok-old',
        sentAt: '2026-11-27T12:00:00.000Z',
      },
    };

    const resentAccount: MockAuthAccount = {
      ...deliveredAccount,
      confirmationLinks: [
        { ...deliveredAccount.confirmationLinks[0], status: 'superseded' },
        {
          token: 'tok-new',
          issuedAt: '2026-11-28T13:00:00.000Z',
          expiresAt: '2026-11-29T13:00:00.000Z',
          status: 'active',
        },
      ],
      lastMessage: {
        recipient: 'joao@exemplo.com',
        link: '/auth/confirm-email?token=tok-new',
        sentAt: '2026-11-28T13:00:00.000Z',
      },
    };

    it('should request a new link after the initial delivery failure and show the new message (CA11/CA5)', () => {
      currentAccountSignal.set(pendingAccount);
      lastDeliveryStatusSignal.set('failed');
      authServiceMock.resendConfirmation.mockImplementation(() => {
        currentAccountSignal.set(resentAccount);
        lastDeliveryStatusSignal.set('delivered');
        return of<ResendResult>({ status: 'sent', account: resentAccount });
      });
      fixture.detectChanges();

      const button = element.querySelector<HTMLButtonElement>('[data-testid="resend-mailbox"]');
      expect(button).toBeTruthy();
      expect(button?.textContent).toContain('Solicitar novo link');

      button?.click();
      fixture.detectChanges();

      expect(authServiceMock.resendConfirmation).toHaveBeenCalledTimes(1);
      const successPanel = element.querySelector('[data-testid="delivery-success"]');
      expect(successPanel?.textContent).toContain('joao@exemplo.com');
      expect(successPanel?.querySelector('a')?.getAttribute('href')).toBe(
        '/auth/confirm-email?token=tok-new',
      );
      expect(element.querySelector('[data-testid="delivery-failure"]')).toBeNull();
    });

    it('should keep the previous message when the resend fails and allow retrying (CA11)', () => {
      currentAccountSignal.set(deliveredAccount);
      lastDeliveryStatusSignal.set('delivered');
      const resendError: AuthError = {
        code: 'DELIVERY_FAILED',
        message: 'Não foi possível enviar o novo link de confirmação. Tente novamente.',
      };
      authServiceMock.resendConfirmation
        .mockReturnValueOnce(throwError(() => resendError))
        .mockImplementationOnce(() => {
          currentAccountSignal.set(resentAccount);
          lastDeliveryStatusSignal.set('delivered');
          return of<ResendResult>({ status: 'sent', account: resentAccount });
        });
      fixture.detectChanges();

      const button = element.querySelector<HTMLButtonElement>('[data-testid="resend-mailbox"]');
      button?.click();
      fixture.detectChanges();

      const errorPanel = element.querySelector('[data-testid="resend-error"]');
      expect(errorPanel).toBeTruthy();
      expect(errorPanel?.getAttribute('role')).toBe('alert');
      expect(errorPanel?.textContent).toContain('Não foi possível enviar o novo link');

      const previousLink = element.querySelector<HTMLAnchorElement>(
        '[data-testid="delivery-success"] a',
      );
      expect(previousLink?.getAttribute('href')).toBe('/auth/confirm-email?token=tok-old');

      const retryButton = element.querySelector<HTMLButtonElement>(
        '[data-testid="resend-mailbox"]',
      );
      expect(retryButton?.disabled).toBe(false);
      retryButton?.click();
      fixture.detectChanges();

      expect(authServiceMock.resendConfirmation).toHaveBeenCalledTimes(2);
      expect(element.querySelector('[data-testid="resend-error"]')).toBeNull();
      expect(
        element.querySelector('[data-testid="delivery-success"] a')?.getAttribute('href'),
      ).toBe('/auth/confirm-email?token=tok-new');
    });
  });
});
