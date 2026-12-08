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
    expect(signOutButton(compiled)).toBeUndefined();
  });

  it('should show the first name and "Sair", instead of "Entrar" and "Criar conta", to whoever is signed in (US02 CA1)', () => {
    signIn();
    const fixture = TestBed.createComponent(Navigation);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('nav')?.textContent).toContain('Ana');
    expect(compiled.querySelector('nav')?.textContent).not.toContain('Souza');
    expect(signOutButton(compiled)).toBeTruthy();
    expect(linkTexts(compiled)).toEqual([
      'Caronas',
      'Oferecer carona',
      'Meus veículos',
      'Minhas viagens',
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

  it('should sign out, go to /trips telling the search page the person signed out, and close the menu when "Sair" is chosen (US02 CA4)', async () => {
    signIn();
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Navigation);
    fixture.detectChanges();
    let emitted = false;
    fixture.componentInstance.linkSelected.subscribe(() => {
      emitted = true;
    });

    signOutButton(fixture.nativeElement as HTMLElement)?.click();
    await fixture.whenStable();

    expect(signOut).toHaveBeenCalledTimes(1);
    // Quem já está na busca também vê o aviso: a navegação para a mesma URL não é ignorada.
    expect(navigate).toHaveBeenCalledWith(['/trips'], {
      state: { signedOut: true },
      onSameUrlNavigation: 'reload',
    });
    expect(emitted).toBe(true);
  });

  it('should emit linkSelected when onLinkClick is called', () => {
    const fixture = TestBed.createComponent(Navigation);
    fixture.detectChanges();

    let emitted = false;
    fixture.componentInstance.linkSelected.subscribe(() => {
      emitted = true;
    });

    // Call the method directly to avoid triggering RouterLink navigation
    fixture.componentInstance.onLinkClick();
    fixture.detectChanges();

    expect(emitted).toBe(true);
  });
});
