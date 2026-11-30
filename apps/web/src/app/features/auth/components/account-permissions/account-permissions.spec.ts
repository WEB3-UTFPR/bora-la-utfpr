import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AuthService } from '../../../../core/auth/auth';
import { MockAuthAccount } from '../../../../core/auth/auth.model';
import { MockAuthData } from '../../../../core/auth/mock-auth-data';
import { AccountPermissions } from './account-permissions';

describe('AccountPermissions (CA3)', () => {
  let fixture: ComponentFixture<AccountPermissions>;
  let element: HTMLElement;
  let authService: AuthService;

  const pendingAccount: MockAuthAccount = {
    id: 'account-4',
    email: 'ana@exemplo.com',
    emailConfirmedAt: null,
    confirmationLinks: [],
    lastMessage: null,
    registrationId: 'reg-4',
  };

  beforeEach(async () => {
    const mockAuthData = {
      createAccount: vi.fn(),
      createUser: vi.fn(),
      sendConfirmationMessage: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [AccountPermissions],
      providers: [AuthService, { provide: MockAuthData, useValue: mockAuthData }],
    }).compileComponents();

    authService = TestBed.inject(AuthService);
    fixture = TestBed.createComponent(AccountPermissions);
    element = fixture.nativeElement;
  });

  it('should show trip search allowed and ride request/offer blocked with the same reasons as the service', () => {
    authService.currentAccount.set(pendingAccount);
    fixture.detectChanges();

    const panel = element.querySelector('[data-testid="account-permissions"]');
    expect(panel).toBeTruthy();
    expect(panel?.textContent).toContain('Permissões da conta');

    const search = element.querySelector('[data-testid="permission-searchTrips"]');
    expect(search?.textContent).toContain('Consultar viagens');
    expect(search?.textContent).toContain('Permitido');

    const request = element.querySelector('[data-testid="permission-requestRide"]');
    expect(request?.textContent).toContain('Solicitar carona');
    expect(request?.textContent).toContain('Impedido');
    expect(request?.textContent).toContain(authService.permissions().requestRide.reason);

    const offer = element.querySelector('[data-testid="permission-offerRide"]');
    expect(offer?.textContent).toContain('Oferecer carona');
    expect(offer?.textContent).toContain('Impedido');
    expect(offer?.textContent).toContain(authService.permissions().offerRide.reason);

    expect(panel?.querySelector('a')).toBeNull();
  });

  it('should mirror confirmed permissions without presenting a driver role', () => {
    authService.currentAccount.set({
      ...pendingAccount,
      emailConfirmedAt: '2026-11-30T12:00:00.000Z',
    });
    fixture.detectChanges();

    const panel = element.querySelector('[data-testid="account-permissions"]');
    expect(panel?.textContent).not.toContain('Confirme seu e-mail');
    expect(panel?.textContent).not.toContain('Motorista');

    const permissions = authService.permissions();
    for (const key of ['searchTrips', 'requestRide', 'offerRide'] as const) {
      const item = element.querySelector(`[data-testid="permission-${key}"]`);
      expect(item?.textContent).toContain(permissions[key].allowed ? 'Permitido' : 'Impedido');
    }
  });
});
