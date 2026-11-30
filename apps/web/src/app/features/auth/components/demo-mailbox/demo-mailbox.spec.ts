import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { DemoMailbox } from './demo-mailbox';
import { AuthService } from '../../../../core/auth/auth';
import { MockAuthAccount, SignUpDeliveryStatus } from '../../../../core/auth/auth.model';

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
});
