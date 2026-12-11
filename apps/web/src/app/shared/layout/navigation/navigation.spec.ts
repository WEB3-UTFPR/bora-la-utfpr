import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Navigation } from './navigation';
import { Component, signal } from '@angular/core';
import { AuthService } from '../../../core/auth/auth';
import { User } from '../../../core/auth/auth.model';

@Component({ selector: 'app-fake-noop', template: '' })
class FakeNoop {}

const SIGNED_IN_USER: User = {
  id: 'user-demo-1',
  firstName: 'Ana',
  lastName: 'Souza',
  authUserId: 'account-1',
  recoveryStreak: 0,
  infractionCount: 0,
  blockCount: 0,
};

describe('Navigation', () => {
  let isSignedIn: ReturnType<typeof signal<boolean>>;
  let currentUser: ReturnType<typeof signal<User | null>>;
  let signOut: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(async () => {
    isSignedIn = signal(false);
    currentUser = signal<User | null>(null);
    signOut = vi.fn<() => void>();

    await TestBed.configureTestingModule({
      imports: [Navigation],
      providers: [
        provideRouter([
          { path: 'auth/sign-up', component: FakeNoop },
          { path: 'auth/sign-in', component: FakeNoop },
          { path: 'trips', component: FakeNoop },
          { path: 'my-trips', component: FakeNoop },
        ]),
        { provide: AuthService, useValue: { isSignedIn, currentUser, signOut } },
      ],
    }).compileComponents();
  });

  function signIn(): void {
    currentUser.set(SIGNED_IN_USER);
    isSignedIn.set(true);
  }

  function linkTexts(compiled: HTMLElement): (string | undefined)[] {
    return Array.from(compiled.querySelectorAll('a')).map((link) => link.textContent?.trim());
  }

  function mainNav(compiled: HTMLElement): HTMLElement | null {
    return compiled.querySelector('nav[aria-label="Navegação principal"]');
  }

  function accountNav(compiled: HTMLElement): HTMLElement | null {
    return compiled.querySelector('nav[aria-label="Conta"]');
  }

  function signOutButton(compiled: HTMLElement): HTMLButtonElement | undefined {
    return Array.from(compiled.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === 'Sair',
    );
  }

  it('should render navigation link for "Criar conta" pointing to /auth/sign-up', () => {
    const fixture = TestBed.createComponent(Navigation);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const nav = compiled.querySelector('nav');
    expect(nav).toBeTruthy();

    const signUp = Array.from(compiled.querySelectorAll('a')).find(
      (link) => link.textContent?.trim() === 'Criar conta',
    );
    expect(signUp?.getAttribute('href')).toBe('/auth/sign-up');
  });

  it('should show "Entrar" and "Criar conta", and no "Sair", to whoever is signed out (US02 CA4)', () => {
    const fixture = TestBed.createComponent(Navigation);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const links = Array.from(compiled.querySelectorAll('a'));
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Caronas',
      'Oferecer carona',
      'Meus veículos',
      'Entrar',
      'Criar conta',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/trips',
      '/trips/new',
      '/vehicles',
      '/auth/sign-in',
      '/auth/sign-up',
    ]);
    expect(linkTexts(accountNav(compiled)!)).toEqual(['Entrar', 'Criar conta']);
    expect(signOutButton(compiled)).toBeUndefined();
  });

  it('should show the first name and "Sair", instead of "Entrar" and "Criar conta", to whoever is signed in (US02 CA1)', () => {
    signIn();
    const fixture = TestBed.createComponent(Navigation);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(accountNav(compiled)?.textContent).toContain('Ana');
    expect(accountNav(compiled)?.textContent).not.toContain('Souza');
    expect(signOutButton(accountNav(compiled)!)).toBeTruthy();
    expect(linkTexts(compiled)).toEqual([
      'Caronas',
      'Oferecer carona',
      'Minhas viagens',
      'Meus veículos',
    ]);
  });

  it('should show "Minhas viagens" pointing to /my-trips only to whoever is signed in (US08)', () => {
    const fixture = TestBed.createComponent(Navigation);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(linkTexts(compiled)).not.toContain('Minhas viagens');

    signIn();
    fixture.detectChanges();

    const myTrips = Array.from(compiled.querySelectorAll('a')).find(
      (link) => link.textContent?.trim() === 'Minhas viagens',
    );
    expect(myTrips?.getAttribute('href')).toBe('/my-trips');

    isSignedIn.set(false);
    currentUser.set(null);
    fixture.detectChanges();
    expect(linkTexts(compiled)).not.toContain('Minhas viagens');
  });

  it('should go back to "Entrar" and "Criar conta" when the session ends', () => {
    signIn();
    const fixture = TestBed.createComponent(Navigation);
    fixture.detectChanges();

    isSignedIn.set(false);
    currentUser.set(null);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(linkTexts(compiled)).toContain('Entrar');
    expect(linkTexts(compiled)).toContain('Criar conta');
    expect(signOutButton(compiled)).toBeUndefined();
  });

  it('should sign out, go to /trips telling the search page the person signed out, when "Sair" is chosen (US02 CA4)', async () => {
    signIn();
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Navigation);
    fixture.detectChanges();

    signOutButton(fixture.nativeElement as HTMLElement)?.click();
    await fixture.whenStable();

    expect(signOut).toHaveBeenCalledTimes(1);
    // Quem já está na busca também vê o aviso: a navegação para a mesma URL não é ignorada.
    expect(navigate).toHaveBeenCalledWith(['/trips'], {
      state: { signedOut: true },
      onSameUrlNavigation: 'reload',
    });
  });

  it('should keep the destinations in the main navigation, apart from the account actions (#43)', () => {
    const fixture = TestBed.createComponent(Navigation);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(linkTexts(mainNav(compiled)!)).toEqual(['Caronas', 'Oferecer carona', 'Meus veículos']);

    signIn();
    fixture.detectChanges();

    const destinations = Array.from(mainNav(compiled)!.querySelectorAll('a'));
    expect(destinations.map((link) => link.getAttribute('href'))).toEqual([
      '/trips',
      '/trips/new',
      '/my-trips',
      '/vehicles',
    ]);
    expect(mainNav(compiled)?.textContent).not.toContain('Ana');
    expect(mainNav(compiled)?.querySelector('button')).toBeNull();
  });

  it('should show a decorative icon next to the label of each destination (#43)', () => {
    signIn();
    const fixture = TestBed.createComponent(Navigation);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const destinations = Array.from(mainNav(compiled)!.querySelectorAll('a'));
    expect(destinations.length).toBe(4);
    for (const link of destinations) {
      const icon = link.querySelector('svg');
      expect(icon?.getAttribute('aria-hidden')).toBe('true');
      expect(link.querySelector('.nav-label')?.textContent?.trim()).toBeTruthy();
    }
  });

  it('should mark only the current destination with aria-current="page"', async () => {
    const router = TestBed.inject(Router);
    const fixture = TestBed.createComponent(Navigation);
    fixture.detectChanges();

    await router.navigateByUrl('/trips');
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const current = Array.from(compiled.querySelectorAll('a[aria-current="page"]'));
    expect(current.map((link) => link.textContent?.trim())).toEqual(['Caronas']);
  });

  it('should mark "Entrar" or "Criar conta" as the active screen, visually and with aria-current (US02 CA15)', async () => {
    const router = TestBed.inject(Router);
    const fixture = TestBed.createComponent(Navigation);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const accountLink = (text: string): HTMLAnchorElement | undefined =>
      Array.from(accountNav(compiled)!.querySelectorAll('a')).find(
        (link) => link.textContent?.trim() === text,
      );

    await router.navigateByUrl('/auth/sign-up');
    fixture.detectChanges();

    expect(accountLink('Criar conta')?.classList).toContain('active');
    expect(accountLink('Criar conta')?.getAttribute('aria-current')).toBe('page');
    expect(accountLink('Entrar')?.classList).not.toContain('active');

    await router.navigateByUrl('/auth/sign-in');
    fixture.detectChanges();

    expect(accountLink('Entrar')?.classList).toContain('active');
    expect(accountLink('Entrar')?.getAttribute('aria-current')).toBe('page');
    expect(accountLink('Criar conta')?.classList).not.toContain('active');
  });
});
