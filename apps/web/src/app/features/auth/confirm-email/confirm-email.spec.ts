import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ConfirmEmail } from './confirm-email';
import { AccountPermissions, AuthService } from '../../../core/auth/auth';
import { AUTH_CLOCK } from '../../../core/auth/auth-clock';
import { AUTH_TOKEN_GENERATOR } from '../../../core/auth/mock-auth-data';
import { ConfirmationLink, MockAuthAccount } from '../../../core/auth/auth.model';

describe('ConfirmEmail (Tarefa 7 — Interpretar o estado do link)', () => {
  const baseUrl = 'http://localhost:3000';
  const fixedNow = new Date('2026-11-27T12:00:00.000Z');

  let fixture: ComponentFixture<ConfirmEmail>;
  let element: HTMLElement;
  let httpMock: HttpTestingController;
  let authService: AuthService;
  let generatedToken: string;

  const activeLink: ConfirmationLink = {
    token: 'tok-active',
    issuedAt: '2026-11-27T11:00:00.000Z',
    expiresAt: '2026-11-28T11:00:00.000Z',
    status: 'active',
  };

  const accountWith = (
    linkOverrides: Partial<ConfirmationLink> = {},
    accountOverrides: Partial<MockAuthAccount> = {},
  ): MockAuthAccount => ({
    id: 'account-7',
    email: 'ana@exemplo.com',
    emailConfirmedAt: null,
    confirmationLinks: [{ ...activeLink, ...linkOverrides }],
    lastMessage: null,
    registrationId: 'reg-7',
    ...accountOverrides,
  });

  beforeEach(async () => {
    generatedToken = 'tok-new';

    await TestBed.configureTestingModule({
      imports: [ConfirmEmail],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AUTH_CLOCK, useValue: () => fixedNow },
        { provide: AUTH_TOKEN_GENERATOR, useValue: () => generatedToken },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ConfirmEmail);
    element = fixture.nativeElement;
    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    // Timeout e troca de token cancelam a requisição anterior de propósito.
    httpMock.verify({ ignoreCancelled: true });
  });

  function render(token: string): void {
    fixture.componentRef.setInput('token', token);
    fixture.detectChanges();
  }

  function flushConfirmation(account: MockAuthAccount): void {
    httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([account]);

    const patchRequest = httpMock.expectOne(`${baseUrl}/mockAuthAccounts/${account.id}`);
    expect(patchRequest.request.method).toBe('PATCH');
    patchRequest.flush({ ...account, ...patchRequest.request.body });
  }

  it('should confirm an active link end-to-end and update permissions without granting a driver role (CA4)', () => {
    const account = accountWith();
    render('tok-active');

    const getRequest = httpMock.expectOne(`${baseUrl}/mockAuthAccounts`);
    expect(getRequest.request.method).toBe('GET');
    getRequest.flush([account]);

    const patchRequest = httpMock.expectOne(`${baseUrl}/mockAuthAccounts/account-7`);
    expect(patchRequest.request.method).toBe('PATCH');
    // O corpo inteiro prova que a confirmação só grava e-mail e link, sem papel de motorista.
    expect(patchRequest.request.body).toEqual({
      emailConfirmedAt: fixedNow.toISOString(),
      confirmationLinks: [{ ...activeLink, status: 'used' }],
    });
    patchRequest.flush({ ...account, ...patchRequest.request.body });

    fixture.detectChanges();

    const success = element.querySelector('[data-testid="confirmation-success"]');
    expect(success).toBeTruthy();
    expect(success?.textContent).toContain('E-mail confirmado');

    expect(authService.permissions()).toEqual({
      searchTrips: { allowed: true, reason: null },
      requestRide: { allowed: true, reason: null },
      offerRide: { allowed: true, reason: null },
    } satisfies AccountPermissions);

    const permissionsPanel = element.querySelector('[data-testid="account-permissions"]');
    expect(permissionsPanel).toBeTruthy();
    expect(permissionsPanel?.textContent).toContain('Solicitar carona');
    expect(permissionsPanel?.textContent).toContain('Permitido');
  });

  it('should show "E-mail já confirmado" when reopening a used link without writing (CA10)', () => {
    const usedLink: ConfirmationLink = {
      ...activeLink,
      token: 'tok-used',
      status: 'used',
    };
    const account = accountWith(usedLink, {
      emailConfirmedAt: '2026-11-27T10:00:00.000Z',
    });

    render('tok-used');

    httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([account]);
    httpMock.expectNone(`${baseUrl}/mockAuthAccounts/account-7`);

    fixture.detectChanges();

    const alreadyConfirmed = element.querySelector(
      '[data-testid="confirmation-already-confirmed"]',
    );
    expect(alreadyConfirmed).toBeTruthy();
    expect(alreadyConfirmed?.textContent).toContain('E-mail já confirmado');
    expect(element.querySelector('[data-testid="confirmation-success"]')).toBeNull();
    expect(element.querySelector('[data-testid="confirmation-invalid"]')).toBeNull();
    expect(element.querySelector('a')).toBeNull();
    expect(element.textContent).not.toContain(account.email);
  });

  it.each([
    {
      label: 'an unknown token',
      token: 'tok-unknown',
      account: accountWith(),
    },
    {
      label: 'a link issued exactly 24 hours ago',
      token: 'tok-active',
      account: accountWith({
        issuedAt: '2026-11-26T12:00:00.000Z',
        expiresAt: '2026-11-27T12:00:00.000Z',
      }),
    },
    {
      label: 'a link older than 24 hours',
      token: 'tok-active',
      account: accountWith({
        issuedAt: '2026-11-26T11:00:00.000Z',
        expiresAt: '2026-11-27T11:00:00.000Z',
      }),
    },
  ])(
    'should guide to request another link for $label without revealing account state (CA9/CA10)',
    ({ token, account }) => {
      render(token);

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([account]);
      httpMock.expectNone(`${baseUrl}/mockAuthAccounts/account-7`);

      fixture.detectChanges();

      const invalid = element.querySelector('[data-testid="confirmation-invalid"]');
      expect(invalid).toBeTruthy();
      expect(invalid?.textContent).toContain('Solicite outro link');
      expect(element.querySelector('[data-testid="account-permissions"]')).toBeNull();
      expect(element.textContent).not.toContain(account.email);
    },
  );

  it('should treat a missing token as invalid without calling the service', () => {
    fixture.detectChanges();

    expect(httpMock.match(`${baseUrl}/mockAuthAccounts`)).toHaveLength(0);

    const invalid = element.querySelector('[data-testid="confirmation-invalid"]');
    expect(invalid).toBeTruthy();
    expect(invalid?.textContent).toContain('Solicite outro link');
    expect(element.querySelector('[data-testid="account-permissions"]')).toBeNull();
  });

  it('should distinguish a network failure from an invalid link and allow retrying (CA4)', () => {
    const account = accountWith();
    render('tok-active');

    httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).error(new ProgressEvent('error'));

    fixture.detectChanges();

    const errorPanel = element.querySelector('[data-testid="confirmation-error"]');
    expect(errorPanel).toBeTruthy();
    expect(errorPanel?.textContent).toContain('Não foi possível confirmar o e-mail');
    expect(element.querySelector('[data-testid="confirmation-invalid"]')).toBeNull();

    const retryButton = element.querySelector<HTMLButtonElement>(
      '[data-testid="confirmation-retry"]',
    );
    expect(retryButton).toBeTruthy();
    retryButton?.click();

    flushConfirmation(account);
    fixture.detectChanges();

    expect(element.querySelector('[data-testid="confirmation-success"]')).toBeTruthy();
    expect(element.querySelector('[data-testid="confirmation-error"]')).toBeNull();
  });

  it('should leave loading and allow retrying after the 15-second timeout', () => {
    vi.useFakeTimers();
    try {
      render('tok-active');

      expect(element.textContent).toContain('Confirmando seu e-mail');

      vi.advanceTimersByTime(15_000);
      fixture.detectChanges();

      expect(element.querySelector('[data-testid="confirmation-loading"]')).toBeNull();
      const errorPanel = element.querySelector('[data-testid="confirmation-error"]');
      expect(errorPanel?.textContent).toContain('15 segundos');
      expect(element.querySelector('[data-testid="confirmation-retry"]')).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('should discard the previous result and confirm the new token when the query parameter changes', () => {
    const secondAccount = accountWith(
      { token: 'tok-second' },
      { id: 'account-8', email: 'bia@exemplo.com' },
    );

    render('tok-first');
    const firstRequests = httpMock.match(`${baseUrl}/mockAuthAccounts`);
    expect(firstRequests).toHaveLength(1);

    fixture.componentRef.setInput('token', 'tok-second');
    fixture.detectChanges();

    expect(firstRequests[0].cancelled).toBe(true);
    const secondRequests = httpMock
      .match(`${baseUrl}/mockAuthAccounts`)
      .filter((request) => !request.cancelled);
    expect(secondRequests).toHaveLength(1);
    secondRequests[0].flush([secondAccount]);

    const patchRequest = httpMock.expectOne(`${baseUrl}/mockAuthAccounts/account-8`);
    expect(patchRequest.request.method).toBe('PATCH');
    patchRequest.flush({ ...secondAccount, ...patchRequest.request.body });

    fixture.detectChanges();

    const success = element.querySelector('[data-testid="confirmation-success"]');
    expect(success).toBeTruthy();
    expect(authService.currentAccount()?.id).toBe('account-8');
  });

  describe('CA5, CA9 & CA11 — Recuperação por reenvio', () => {
    const expiredAccount = (): MockAuthAccount =>
      accountWith({
        issuedAt: '2026-11-26T12:00:00.000Z',
        expiresAt: '2026-11-27T12:00:00.000Z',
      });

    it('should publish a new link for an expired one, show the new message and accept the new link (CA5/CA9)', () => {
      const account = expiredAccount();
      render('tok-active');

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([account]);
      httpMock.expectNone(`${baseUrl}/mockAuthAccounts/account-7`);
      fixture.detectChanges();

      expect(element.querySelector('[data-testid="confirmation-invalid"]')).toBeTruthy();

      element.querySelector<HTMLButtonElement>('[data-testid="resend-confirmation"]')?.click();
      fixture.detectChanges();

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([account]);
      const resendPatch = httpMock.expectOne(`${baseUrl}/mockAuthAccounts/account-7`);
      expect(resendPatch.request.method).toBe('PATCH');

      const resendBody = resendPatch.request.body as {
        confirmationLinks: ConfirmationLink[];
        lastMessage: { recipient: string; link: string; sentAt: string };
      };
      expect(resendBody.confirmationLinks).toEqual([
        { ...account.confirmationLinks[0], status: 'superseded' },
        {
          token: 'tok-new',
          issuedAt: fixedNow.toISOString(),
          expiresAt: '2026-11-28T12:00:00.000Z',
          status: 'active',
        },
      ]);
      expect(resendBody.lastMessage).toEqual({
        recipient: account.email,
        link: '/auth/confirm-email?token=tok-new',
        sentAt: fixedNow.toISOString(),
      });
      resendPatch.flush({ ...account, ...resendBody });
      fixture.detectChanges();

      const resendSent = element.querySelector('[data-testid="resend-sent"]');
      expect(resendSent).toBeTruthy();
      expect(resendSent?.textContent).toContain('Novo link de confirmação enviado');
      const messageLink = element.querySelector<HTMLAnchorElement>(
        '[data-testid="delivery-success"] a',
      );
      expect(messageLink?.getAttribute('href')).toBe('/auth/confirm-email?token=tok-new');

      const updatedAccount: MockAuthAccount = { ...account, ...resendBody };
      fixture.componentRef.setInput('token', 'tok-new');
      fixture.detectChanges();

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([updatedAccount]);
      const confirmPatch = httpMock.expectOne(`${baseUrl}/mockAuthAccounts/account-7`);
      expect(confirmPatch.request.body.emailConfirmedAt).toBe(fixedNow.toISOString());
      confirmPatch.flush({ ...updatedAccount, ...confirmPatch.request.body });
      fixture.detectChanges();

      expect(element.querySelector('[data-testid="confirmation-success"]')).toBeTruthy();
    });

    it('should report a resend failure, keep the previous link untouched and allow retrying (CA11)', () => {
      const account = expiredAccount();
      render('tok-active');

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([account]);
      fixture.detectChanges();

      authService.setSimulateDeliveryFailure(true);

      element.querySelector<HTMLButtonElement>('[data-testid="resend-confirmation"]')?.click();
      fixture.detectChanges();

      expect(httpMock.match(`${baseUrl}/mockAuthAccounts`)).toHaveLength(0);
      expect(httpMock.match(`${baseUrl}/mockAuthAccounts/account-7`)).toHaveLength(0);
      const errorPanel = element.querySelector('[data-testid="resend-error"]');
      expect(errorPanel).toBeTruthy();
      expect(errorPanel?.getAttribute('role')).toBe('alert');
      expect(errorPanel?.textContent).toContain('Não foi possível reenviar');
      expect(element.querySelector('[data-testid="confirmation-invalid"]')).toBeTruthy();
      expect(element.querySelector('[data-testid="resend-sent"]')).toBeNull();

      authService.setSimulateDeliveryFailure(false);
      const retryButton = element.querySelector<HTMLButtonElement>(
        '[data-testid="resend-confirmation"]',
      );
      expect(retryButton?.disabled).toBe(false);
      retryButton?.click();
      fixture.detectChanges();

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([account]);
      const resendPatch = httpMock.expectOne(`${baseUrl}/mockAuthAccounts/account-7`);
      resendPatch.flush({ ...account, ...resendPatch.request.body });
      fixture.detectChanges();

      expect(element.querySelector('[data-testid="resend-error"]')).toBeNull();
      expect(element.querySelector('[data-testid="resend-sent"]')).toBeTruthy();
    });
  });
});
