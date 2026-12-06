import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should redirect / to /trips inside the common layout with the header links (ID18)', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();
    httpMock.expectOne('http://localhost:3000/places').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(router.url).toBe('/trips');
    const compiled = fixture.nativeElement as HTMLElement;
    const links = Array.from(compiled.querySelectorAll<HTMLAnchorElement>('header nav a'));
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Caronas',
      'Oferecer carona',
      'Meus veículos',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/trips',
      '/trips/new',
      '/vehicles',
    ]);
    expect(compiled.querySelector('h1')?.textContent).toContain('Encontrar caronas');
  });

  it('should render /vehicles inside the same common layout (ID18)', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/vehicles');
    fixture.detectChanges();
    await fixture.whenStable();
    httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const links = Array.from(compiled.querySelectorAll<HTMLAnchorElement>('header nav a'));
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Caronas',
      'Oferecer carona',
      'Meus veículos',
    ]);
    expect(compiled.querySelector('h1')?.textContent).toContain('Meus veículos');
  });

  it('should open the offer-a-ride screen at /trips/new from the header link, not the trip detail (US05)', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/trips');
    fixture.detectChanges();
    await fixture.whenStable();
    httpMock.expectOne('http://localhost:3000/places').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const offerLink = Array.from(compiled.querySelectorAll<HTMLAnchorElement>('header nav a')).find(
      (link) => link.textContent?.trim() === 'Oferecer carona',
    );
    expect(offerLink?.getAttribute('href')).toBe('/trips/new');
    offerLink?.click();
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1').flush([]);
    httpMock.expectNone('http://localhost:3000/trips/new');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(router.url).toBe('/trips/new');
    expect(compiled.querySelector('h1')?.textContent).toContain('Oferecer carona');
  });

  it('should navigate to /vehicles and display the empty state orientation when the user has no vehicles (CA4)', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/vehicles');
    fixture.detectChanges();
    await fixture.whenStable();
    const req = httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1');
    req.flush([]);

    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Meus veículos');
    expect(compiled.textContent).toContain(
      'Cadastre ao menos um veículo primeiro para poder oferecer viagens como motorista.',
    );
  });
});
