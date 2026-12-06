import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Navigation } from './navigation';
import { Component } from '@angular/core';

@Component({ selector: 'app-fake-noop', template: '' })
class FakeNoop {}

describe('Navigation', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Navigation],
      providers: [provideRouter([{ path: 'auth/sign-up', component: FakeNoop }])],
    }).compileComponents();
  });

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

  it('should only link to features that already exist (US07, US05, US04 and US01)', () => {
    const fixture = TestBed.createComponent(Navigation);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const links = Array.from(compiled.querySelectorAll('a'));
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Caronas',
      'Oferecer carona',
      'Meus veículos',
      'Criar conta',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/trips',
      '/trips/new',
      '/vehicles',
      '/auth/sign-up',
    ]);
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
