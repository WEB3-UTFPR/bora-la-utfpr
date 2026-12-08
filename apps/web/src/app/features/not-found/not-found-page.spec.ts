import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { provideFakeSupabase } from '../../core/auth/testing/supabase-client.stub';

describe('NotFoundPage (CA7)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideFakeSupabase(() => [])],
    }).compileComponents();
  });

  async function render(url: string): Promise<HTMLElement> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    return harness.fixture.nativeElement as HTMLElement;
  }

  for (const url of ['/nao-existe', '/not-found']) {
    it(`mostra "Página não encontrada" com link para o início ao abrir ${url}`, async () => {
      const element = await render(url);

      const main = element.querySelector('main');
      expect(main?.querySelector('h1')?.textContent).toContain('Página não encontrada');

      const link = [...(main?.querySelectorAll('a') ?? [])].find((anchor) =>
        anchor.textContent?.includes('Voltar ao início'),
      );
      expect(link?.getAttribute('href')).toBe('/');
    });
  }

  it('mantém o cabeçalho do layout na página não encontrada', async () => {
    const element = await render('/nao-existe');

    expect(element.querySelectorAll('header').length).toBe(1);
  });
});
