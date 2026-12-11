import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppShell } from './app-shell';
import { ServerStatusService } from '../../../core/api/server-status.service';
import { Component } from '@angular/core';

@Component({
  selector: 'app-fake-sign-up',
  template: '<p>Criar conta page</p>',
})
class FakeSignUp {}

@Component({
  selector: 'app-fake-confirm',
  template: '<p>Confirmar e-mail</p>',
})
class FakeConfirmEmail {}

describe('AppShell — Estrutura e navegação', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppShell],
      providers: [
        provideRouter([
          { path: 'auth/sign-up', component: FakeSignUp },
          { path: 'auth/confirm-email', component: FakeConfirmEmail },
        ]),
      ],
    }).compileComponents();
  });

  it('should render a single main navigation and no drawer or hamburger (#43)', () => {
    const fixture = TestBed.createComponent(AppShell);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelectorAll('nav[aria-label="Navegação principal"]').length).toBe(1);
    expect(compiled.querySelector('p-drawer')).toBeNull();
    expect(compiled.querySelector('button[aria-label="Abrir menu"]')).toBeNull();
  });

  it('should render header, main with router-outlet, and footer in sequence', () => {
    const fixture = TestBed.createComponent(AppShell);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const header = compiled.querySelector('app-header');
    const main = compiled.querySelector('main');
    const footer = compiled.querySelector('app-footer');

    expect(header).toBeTruthy();
    expect(main).toBeTruthy();
    expect(footer).toBeTruthy();

    const children = Array.from(compiled.querySelectorAll('app-header, main, app-footer'));
    expect(children[0]).toBe(header);
    expect(children[1]).toBe(main);
    expect(children[2]).toBe(footer);

    expect(main?.querySelector('router-outlet')).toBeTruthy();
  });
});

describe('AppShell — Aviso de sem conexão (CA8)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppShell],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should show "Você está sem conexão" when the window fires offline', () => {
    const fixture = TestBed.createComponent(AppShell);
    window.dispatchEvent(new Event('online'));
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).not.toContain('Você está sem conexão');

    window.dispatchEvent(new Event('offline'));
    fixture.detectChanges();

    const notice = compiled.querySelector('[role="status"]');
    expect(notice?.textContent?.trim()).toBe('Você está sem conexão');
  });

  it('should hide the notice when the window fires online', () => {
    const fixture = TestBed.createComponent(AppShell);
    window.dispatchEvent(new Event('offline'));
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Você está sem conexão');

    window.dispatchEvent(new Event('online'));
    fixture.detectChanges();

    expect(compiled.textContent).not.toContain('Você está sem conexão');
  });
});

describe('AppShell — Aviso de servidor indisponível (#39)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppShell],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should show the notice when the server is marked unavailable', () => {
    const fixture = TestBed.createComponent(AppShell);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.server-notice')).toBeNull();

    TestBed.inject(ServerStatusService).markUnavailable();
    fixture.detectChanges();

    expect(compiled.querySelector('.server-notice')?.textContent?.trim()).toBe(
      'Servidor indisponível no momento. Tente de novo em instantes.',
    );
  });
});
