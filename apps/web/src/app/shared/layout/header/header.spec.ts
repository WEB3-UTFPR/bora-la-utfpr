import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Header } from './header';

describe('Header', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should render header with brand and navigation', () => {
    const fixture = TestBed.createComponent(Header);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const header = compiled.querySelector('header');
    expect(header).toBeTruthy();

    const navigation = compiled.querySelector('app-navigation');
    expect(navigation).toBeTruthy();
  });

  it('should show the brand "Bora Lá" with the "UTFPR" badge, read as "Bora Lá UTFPR" (#43)', () => {
    const fixture = TestBed.createComponent(Header);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const brand = compiled.querySelector('.app-brand');
    expect(brand?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Bora Lá UTFPR');
    expect(brand?.querySelector('.brand-badge')?.textContent?.trim()).toBe('UTFPR');
  });

  it('should not render a hamburger button: the mobile menu is the bottom bar (#43)', () => {
    const fixture = TestBed.createComponent(Header);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('button[aria-label="Abrir menu"]')).toBeNull();
  });
});
