import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CancelReasonDialog, CancelReasonDialogResult } from './cancel-reason-dialog';

/** Texto da tabela "Mensagens exibidas" da spec da US11. */
const INVALID_REASON_MESSAGE = 'Informe um motivo com pelo menos três palavras.';

@Component({
  imports: [CancelReasonDialog],
  template: `
    <app-cancel-reason-dialog
      header="Cancelar pedido"
      [(visible)]="visible"
      [offerOnlyToday]="offerOnlyToday()"
      (confirmed)="results.push($event)"
    />
  `,
})
class Host {
  readonly visible = signal(true);
  readonly offerOnlyToday = signal(false);
  readonly results: CancelReasonDialogResult[] = [];
}

async function render(
  setup: (host: Host) => void = () => undefined,
): Promise<ComponentFixture<Host>> {
  const fixture = TestBed.createComponent(Host);
  setup(fixture.componentInstance);
  await settle(fixture);
  return fixture;
}

async function settle(fixture: ComponentFixture<Host>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

function root(fixture: ComponentFixture<Host>): HTMLElement {
  return fixture.nativeElement as HTMLElement;
}

function reasonField(fixture: ComponentFixture<Host>): HTMLTextAreaElement | null {
  return root(fixture).querySelector<HTMLTextAreaElement>('textarea');
}

function button(fixture: ComponentFixture<Host>, label: string): HTMLButtonElement | undefined {
  return Array.from(root(fixture).querySelectorAll('button')).find(
    (candidate) => candidate.textContent?.trim() === label,
  );
}

async function type(fixture: ComponentFixture<Host>, text: string): Promise<void> {
  const field = reasonField(fixture)!;
  field.value = text;
  field.dispatchEvent(new Event('input'));
  field.dispatchEvent(new Event('blur'));
  await settle(fixture);
}

describe('CancelReasonDialog', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
  });

  it('should show the header and a field for the reason while visible', async () => {
    const fixture = await render();

    expect(root(fixture).textContent).toContain('Cancelar pedido');
    expect(reasonField(fixture)).toBeTruthy();
    expect(button(fixture, 'Confirmar cancelamento')).toBeTruthy();
  });

  it.each(['', '   ', 'não vou', 'não vou '])(
    'should not send the reason "%s" and show the message about three words (CA6)',
    async (text) => {
      const fixture = await render();

      await type(fixture, text);
      button(fixture, 'Confirmar cancelamento')?.click();
      await settle(fixture);

      expect(fixture.componentInstance.results).toEqual([]);
      expect(button(fixture, 'Confirmar cancelamento')?.disabled).toBe(true);
      expect(root(fixture).querySelector('[role="alert"]')?.textContent).toContain(
        INVALID_REASON_MESSAGE,
      );
      expect(fixture.componentInstance.visible()).toBe(true);
    },
  );

  it('should send a reason with three words, without the surrounding spaces, and close (CA1, CA6)', async () => {
    const fixture = await render();

    await type(fixture, '  não vou conseguir ');
    expect(root(fixture).querySelector('[role="alert"]')).toBeNull();
    button(fixture, 'Confirmar cancelamento')?.click();
    await settle(fixture);

    expect(fixture.componentInstance.results).toEqual([
      { reason: 'não vou conseguir', onlyToday: false },
    ]);
    expect(fixture.componentInstance.visible()).toBe(false);
  });

  it('should close without sending anything when the person goes back', async () => {
    const fixture = await render();

    await type(fixture, 'não vou conseguir');
    button(fixture, 'Voltar')?.click();
    await settle(fixture);

    expect(fixture.componentInstance.results).toEqual([]);
    expect(fixture.componentInstance.visible()).toBe(false);
  });

  it('should start with an empty reason every time it opens', async () => {
    const fixture = await render();
    await type(fixture, 'não vou conseguir');
    button(fixture, 'Voltar')?.click();
    await settle(fixture);

    fixture.componentInstance.visible.set(true);
    await settle(fixture);

    expect(reasonField(fixture)?.value).toBe('');
    expect(root(fixture).querySelector('[role="alert"]')).toBeNull();
  });

  it('should not offer "Apenas hoje" unless asked', async () => {
    const fixture = await render();

    expect(root(fixture).textContent).not.toContain('Apenas hoje');
    expect(root(fixture).querySelector('input[type="checkbox"]')).toBeNull();
  });

  it('should offer "Apenas hoje" when asked and send the choice (CA4)', async () => {
    const fixture = await render((host) => host.offerOnlyToday.set(true));

    expect(root(fixture).textContent).toContain('Apenas hoje');
    const checkbox = root(fixture).querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(checkbox).toBeTruthy();
    checkbox!.click();
    await settle(fixture);
    await type(fixture, 'pneu furou hoje');
    button(fixture, 'Confirmar cancelamento')?.click();
    await settle(fixture);

    expect(fixture.componentInstance.results).toEqual([
      { reason: 'pneu furou hoje', onlyToday: true },
    ]);
  });
});
