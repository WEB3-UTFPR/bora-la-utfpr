import { ErrorHandler } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import {
  MyTripsPage,
  UNEXPECTED_DECISION_ERROR_MESSAGE,
  UNEXPECTED_RECEIVED_LOAD_ERROR_MESSAGE,
} from './my-trips-page';
import { RideService } from '../../core/rides/ride.service';
import {
  RideRequest,
  RideRequestSituation,
  RideRequestSummary,
  RideServiceError,
} from '../../core/rides/ride.model';

/** Textos da tabela "Mensagens exibidas" da spec da US08. */
const EMPTY_RECEIVED_MESSAGE = 'Nenhum pedido recebido nas suas viagens.';
const TRIP_FULL_MESSAGE = 'Não há mais vagas nesta viagem.';
const TRIP_CANCELLED_MESSAGE = 'Esta viagem foi cancelada.';
const TRIP_DEPARTED_MESSAGE = 'Encerrado: a viagem já saiu.';
const RIDE_FAILED_MESSAGE =
  'Não foi possível concluir agora. Verifique sua conexão e tente de novo.';

const RIDE_FAILED: RideServiceError = { code: 'RIDE_FAILED', message: RIDE_FAILED_MESSAGE };

function summary(
  id: string,
  situation: RideRequestSituation,
  otherPersonFirstName = 'Bia',
): RideRequestSummary {
  return {
    id,
    trip: {
      id: `trip-${id}`,
      origin: 'Centro, Guarapuava',
      destination: 'UTFPR Campus Guarapuava',
      departureAt: new Date(2099, 0, 15, 7, 30).toISOString(),
    },
    otherPersonFirstName,
    situation,
  };
}

/** O pedido gravado que `accept`/`decline` devolvem; a tela não lê o conteúdo. */
const SAVED_REQUEST = { id: 'request-1' } as RideRequest;

describe('MyTripsPage — pedidos recebidos (motorista)', () => {
  let listReceivedRequests: ReturnType<typeof vi.fn<() => Observable<RideRequestSummary[]>>>;
  let accept: ReturnType<typeof vi.fn<(requestId: string) => Observable<RideRequest>>>;
  let decline: ReturnType<typeof vi.fn<(requestId: string) => Observable<RideRequest>>>;

  beforeEach(async () => {
    listReceivedRequests = vi.fn<() => Observable<RideRequestSummary[]>>(() => of([]));
    accept = vi.fn<(requestId: string) => Observable<RideRequest>>(() => of(SAVED_REQUEST));
    decline = vi.fn<(requestId: string) => Observable<RideRequest>>(() => of(SAVED_REQUEST));

    await TestBed.configureTestingModule({
      imports: [MyTripsPage],
      providers: [{ provide: RideService, useValue: { listReceivedRequests, accept, decline } }],
    }).compileComponents();
  });

  async function render(): Promise<ComponentFixture<MyTripsPage>> {
    const fixture = TestBed.createComponent(MyTripsPage);
    await settle(fixture);
    return fixture;
  }

  async function settle(fixture: ComponentFixture<MyTripsPage>): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function receivedSection(fixture: ComponentFixture<MyTripsPage>): HTMLElement {
    const section = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      'section[aria-labelledby="received-requests-heading"]',
    );
    expect(section).toBeTruthy();
    return section!;
  }

  function items(fixture: ComponentFixture<MyTripsPage>): HTMLElement[] {
    return Array.from(receivedSection(fixture).querySelectorAll<HTMLElement>('li'));
  }

  function button(item: HTMLElement, label: string): HTMLButtonElement | undefined {
    return Array.from(item.querySelectorAll('button')).find(
      (candidate) => candidate.textContent?.trim() === label,
    );
  }

  function alertText(item: HTMLElement): string {
    return item.querySelector('[role="alert"]')?.textContent?.trim() ?? '';
  }

  it('should show the "Pedidos recebidos" section with each request, the passenger first name and the situation (CA1, CA6, CA8)', async () => {
    listReceivedRequests.mockReturnValue(
      of([
        summary('request-1', 'pending', 'Bia'),
        summary('request-2', 'awaiting-confirmation', 'Caio'),
        summary('request-3', 'confirmed', 'Duda'),
        summary('request-4', 'declined', 'Edu'),
        summary('request-5', 'auto-cancelled', 'Fábio'),
        summary('request-6', 'expired', 'Gil'),
      ]),
    );

    const fixture = await render();

    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain(
      'Minhas viagens',
    );
    expect(receivedSection(fixture).querySelector('h2')?.textContent).toContain(
      'Pedidos recebidos',
    );
    const texts = items(fixture).map((item) => item.textContent?.replace(/\s+/g, ' ') ?? '');
    expect(texts).toHaveLength(6);
    expect(texts[0]).toContain('Bia');
    expect(texts[0]).toContain('Centro, Guarapuava');
    expect(texts[0]).toContain('UTFPR Campus Guarapuava');
    expect(texts[0]).toContain('15/01/2099 07:30');
    expect(texts[0]).toContain('Pendente');
    expect(texts[1]).toContain('Caio');
    expect(texts[1]).toContain('Aguardando sua confirmação');
    expect(texts[2]).toContain('Confirmado');
    expect(texts[3]).toContain('Recusado');
    expect(texts[4]).toContain('Cancelado automaticamente');
    expect(texts[5]).toContain('Encerrado: a viagem já saiu');
  });

  it('should offer "Aceitar" and "Recusar" only for pending requests (CA8)', async () => {
    listReceivedRequests.mockReturnValue(
      of([
        summary('request-1', 'pending'),
        summary('request-2', 'awaiting-confirmation'),
        summary('request-3', 'confirmed'),
        summary('request-4', 'declined'),
        summary('request-5', 'auto-cancelled'),
        summary('request-6', 'expired'),
      ]),
    );

    const fixture = await render();
    const [pending, ...others] = items(fixture);

    expect(button(pending, 'Aceitar')).toBeTruthy();
    expect(button(pending, 'Recusar')).toBeTruthy();
    for (const item of others) {
      expect(item.querySelectorAll('button')).toHaveLength(0);
    }
  });

  it('should show the empty state when no request was received', async () => {
    const fixture = await render();

    expect(receivedSection(fixture).textContent).toContain(EMPTY_RECEIVED_MESSAGE);
    expect(items(fixture)).toHaveLength(0);
  });

  it('should accept through the service and show the updated situation (CA3)', async () => {
    listReceivedRequests.mockReturnValueOnce(of([summary('request-1', 'pending')]));
    listReceivedRequests.mockReturnValueOnce(of([summary('request-1', 'confirmed')]));
    const fixture = await render();

    button(items(fixture)[0], 'Aceitar')?.click();
    await settle(fixture);

    expect(accept).toHaveBeenCalledWith('request-1');
    expect(decline).not.toHaveBeenCalled();
    expect(listReceivedRequests).toHaveBeenCalledTimes(2);
    const [item] = items(fixture);
    expect(item.textContent).toContain('Confirmado');
    expect(button(item, 'Aceitar')).toBeUndefined();
  });

  it('should decline through the service and show "Recusado" (CA6)', async () => {
    listReceivedRequests.mockReturnValueOnce(of([summary('request-1', 'pending')]));
    listReceivedRequests.mockReturnValueOnce(of([summary('request-1', 'declined')]));
    const fixture = await render();

    button(items(fixture)[0], 'Recusar')?.click();
    await settle(fixture);

    expect(decline).toHaveBeenCalledWith('request-1');
    expect(accept).not.toHaveBeenCalled();
    const [item] = items(fixture);
    expect(item.textContent).toContain('Recusado');
    expect(item.querySelectorAll('button')).toHaveLength(0);
  });

  it.each([
    ['TRIP_FULL', TRIP_FULL_MESSAGE, 'pending', 'Pendente'],
    ['TRIP_CANCELLED', TRIP_CANCELLED_MESSAGE, 'pending', 'Pendente'],
    ['TRIP_DEPARTED', TRIP_DEPARTED_MESSAGE, 'expired', 'Encerrado: a viagem já saiu'],
  ] as const)(
    'should show "%s" when accepting is barred and reload the current situation (CA7, CA8)',
    async (code, message, situationAfter, labelAfter) => {
      listReceivedRequests.mockReturnValueOnce(of([summary('request-1', 'pending')]));
      listReceivedRequests.mockReturnValueOnce(of([summary('request-1', situationAfter)]));
      accept.mockReturnValue(throwError(() => ({ code, message }) satisfies RideServiceError));
      const fixture = await render();

      button(items(fixture)[0], 'Aceitar')?.click();
      await settle(fixture);

      expect(listReceivedRequests).toHaveBeenCalledTimes(2);
      const [item] = items(fixture);
      expect(alertText(item)).toContain(message);
      expect(item.textContent).toContain(labelAfter);
    },
  );

  it('should disable both buttons while the decision is being saved (CA12)', async () => {
    listReceivedRequests.mockReturnValue(of([summary('request-1', 'pending')]));
    const pending = new Subject<RideRequest>();
    accept.mockReturnValue(pending);
    const fixture = await render();

    button(items(fixture)[0], 'Aceitar')?.click();
    await settle(fixture);

    const [item] = items(fixture);
    expect(button(item, 'Aceitar')?.disabled).toBe(true);
    expect(button(item, 'Recusar')?.disabled).toBe(true);

    button(item, 'Recusar')?.click();
    await settle(fixture);
    expect(decline).not.toHaveBeenCalled();
    expect(accept).toHaveBeenCalledTimes(1);
  });

  it('should tell about a connection failure while deciding, keep the situation and let the person try again (CA12)', async () => {
    listReceivedRequests.mockReturnValueOnce(of([summary('request-1', 'pending')]));
    listReceivedRequests.mockReturnValueOnce(of([summary('request-1', 'confirmed')]));
    accept.mockReturnValueOnce(throwError(() => RIDE_FAILED));
    const fixture = await render();

    button(items(fixture)[0], 'Aceitar')?.click();
    await settle(fixture);

    let [item] = items(fixture);
    expect(alertText(item)).toContain(RIDE_FAILED_MESSAGE);
    expect(item.textContent).toContain('Pendente');
    expect(button(item, 'Aceitar')?.disabled).toBe(false);
    expect(button(item, 'Recusar')?.disabled).toBe(false);

    button(item, 'Aceitar')?.click();
    await settle(fixture);

    expect(accept).toHaveBeenCalledTimes(2);
    [item] = items(fixture);
    expect(item.textContent).toContain('Confirmado');
    expect(item.querySelector('[role="alert"]')).toBeNull();
  });

  it('should send an internal defect while deciding to the ErrorHandler with a generic message, not as a connection problem', async () => {
    listReceivedRequests.mockReturnValue(of([summary('request-1', 'pending')]));
    const defect = new TypeError('defeito');
    decline.mockReturnValue(throwError(() => defect));
    const handleError = vi.spyOn(TestBed.inject(ErrorHandler), 'handleError');
    const fixture = await render();

    button(items(fixture)[0], 'Recusar')?.click();
    await settle(fixture);

    expect(handleError).toHaveBeenCalledWith(defect);
    const [item] = items(fixture);
    expect(alertText(item)).toContain(UNEXPECTED_DECISION_ERROR_MESSAGE);
    expect(alertText(item)).not.toContain(RIDE_FAILED_MESSAGE);
    expect(button(item, 'Recusar')?.disabled).toBe(false);
  });

  it('should tell about a failure loading the list and try again with "Tentar novamente" (CA12)', async () => {
    listReceivedRequests.mockReturnValueOnce(throwError(() => RIDE_FAILED));
    listReceivedRequests.mockReturnValueOnce(of([summary('request-1', 'pending')]));
    const fixture = await render();

    const section = receivedSection(fixture);
    expect(section.querySelector('[role="alert"]')?.textContent).toContain(RIDE_FAILED_MESSAGE);
    expect(section.textContent).not.toContain(EMPTY_RECEIVED_MESSAGE);

    button(section, 'Tentar novamente')?.click();
    await settle(fixture);

    expect(listReceivedRequests).toHaveBeenCalledTimes(2);
    expect(items(fixture)).toHaveLength(1);
    expect(receivedSection(fixture).querySelector('[role="alert"]')).toBeNull();
  });

  it('should send an internal defect while loading to the ErrorHandler with a generic message and "Tentar novamente"', async () => {
    const defect = new Error('Pedido request-1 sem a viagem trip-1.');
    listReceivedRequests.mockReturnValueOnce(throwError(() => defect));
    const handleError = vi.spyOn(TestBed.inject(ErrorHandler), 'handleError');
    const fixture = await render();

    const section = receivedSection(fixture);
    expect(handleError).toHaveBeenCalledWith(defect);
    expect(section.querySelector('[role="alert"]')?.textContent).toContain(
      UNEXPECTED_RECEIVED_LOAD_ERROR_MESSAGE,
    );
    expect(section.textContent).not.toContain(RIDE_FAILED_MESSAGE);
    expect(button(section, 'Tentar novamente')).toBeTruthy();
  });
});
