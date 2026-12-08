import { ErrorHandler } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import {
  MyTripsPage,
  UNEXPECTED_ANSWER_ERROR_MESSAGE,
  UNEXPECTED_CANCEL_ERROR_MESSAGE,
  UNEXPECTED_DECISION_ERROR_MESSAGE,
  UNEXPECTED_MY_REQUESTS_LOAD_ERROR_MESSAGE,
  UNEXPECTED_OFFERED_TRIPS_LOAD_ERROR_MESSAGE,
  UNEXPECTED_RECEIVED_LOAD_ERROR_MESSAGE,
} from './my-trips-page';
import { provideRouter } from '@angular/router';
import { RideService } from '../../core/rides/ride.service';
import { TripService } from '../../core/trips/trip.service';
import { OfferedTrip, TripServiceError } from '../../core/trips/trip.model';
import { CancellationService } from '../../core/rides/cancellation.service';
import { CancellationResult, CancellationServiceError } from '../../core/rides/cancellation.model';
import {
  RideRequest,
  RideRequestSituation,
  RideRequestSummary,
  RideServiceError,
} from '../../core/rides/ride.model';

/** Textos da tabela "Mensagens exibidas" da spec da US08. */
const EMPTY_RECEIVED_MESSAGE = 'Nenhum pedido recebido nas suas viagens.';
const EMPTY_MY_REQUESTS_MESSAGE = 'Você ainda não pediu nenhuma carona.';
const TRIP_FULL_MESSAGE = 'Não há mais vagas nesta viagem.';
const TRIP_CANCELLED_MESSAGE = 'Esta viagem foi cancelada.';
const TRIP_DEPARTED_MESSAGE = 'Encerrado: a viagem já saiu.';
const RIDE_FAILED_MESSAGE =
  'Não foi possível concluir agora. Verifique sua conexão e tente de novo.';

const RIDE_FAILED: RideServiceError = { code: 'RIDE_FAILED', message: RIDE_FAILED_MESSAGE };

/** Textos da tabela "Mensagens exibidas" da spec da US11. */
const INVALID_REASON_MESSAGE = 'Informe um motivo com pelo menos três palavras.';
const REQUEST_CANCELLED_MESSAGE = 'Pedido cancelado.';
const RESERVATION_CANCELLED_MESSAGE = 'Reserva cancelada. O motorista foi avisado.';
const INFRACTION_MESSAGE =
  'Como faltavam menos de 15 minutos para a saída, foi registrada uma infração.';
const ALREADY_CANCELLED_MESSAGE = 'Este compromisso já foi cancelado.';
const EMPTY_OFFERED_TRIPS_MESSAGE = 'Você não tem viagens agendadas.';

/** As listas de pedidos não dependem de "Viagens que ofereço": ela vem vazia nesses testes. */
const NO_OFFERED_TRIPS = [
  provideRouter([]),
  { provide: TripService, useValue: { listMyOfferedTrips: () => of([]) } },
];

function summary(
  id: string,
  situation: RideRequestSituation,
  otherPersonFirstName = 'Bia',
  cancellationReason: string | null = null,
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
    cancellationReason,
  };
}

/** O pedido gravado que `accept`/`decline` devolvem; a tela não lê o conteúdo. */
const SAVED_REQUEST = { id: 'request-1' } as RideRequest;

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

/** A seção da página identificada pelo seu título. */
function section(fixture: ComponentFixture<MyTripsPage>, headingId: string): HTMLElement {
  const found = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
    `section[aria-labelledby="${headingId}"]`,
  );
  expect(found).toBeTruthy();
  return found!;
}

function button(item: HTMLElement, label: string): HTMLButtonElement | undefined {
  return Array.from(item.querySelectorAll('button')).find(
    (candidate) => candidate.textContent?.trim() === label,
  );
}

function alertText(item: HTMLElement): string {
  return item.querySelector('[role="alert"]')?.textContent?.trim() ?? '';
}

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
      providers: [
        {
          provide: RideService,
          useValue: {
            listReceivedRequests,
            accept,
            decline,
            listMyRequests: () => of([]),
            confirm: vi.fn(),
            refuse: vi.fn(),
          },
        },
        { provide: CancellationService, useValue: { cancelRequest: vi.fn() } },
        ...NO_OFFERED_TRIPS,
      ],
    }).compileComponents();
  });

  function receivedSection(fixture: ComponentFixture<MyTripsPage>): HTMLElement {
    return section(fixture, 'received-requests-heading');
  }

  function items(fixture: ComponentFixture<MyTripsPage>): HTMLElement[] {
    return Array.from(receivedSection(fixture).querySelectorAll<HTMLElement>('li'));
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

  it('should show who cancelled a received request and the passenger reason (CA1, CA2, CA3)', async () => {
    listReceivedRequests.mockReturnValue(
      of([
        summary('request-1', 'cancelled-by-passenger', 'Bia', 'Peguei outra carona hoje'),
        summary('request-2', 'cancelled-by-driver', 'Caio', 'Carro quebrou na estrada'),
      ]),
    );

    const fixture = await render();

    const texts = items(fixture).map((item) => item.textContent?.replace(/\s+/g, ' ') ?? '');
    expect(texts).toHaveLength(2);
    expect(texts[0]).toContain('Cancelado pelo passageiro: Peguei outra carona hoje');
    expect(texts[1]).toContain('Cancelado por você');
    expect(texts[1]).not.toContain('Carro quebrou na estrada');
    for (const item of items(fixture)) {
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

describe('MyTripsPage — meus pedidos (passageiro)', () => {
  let listMyRequests: ReturnType<typeof vi.fn<() => Observable<RideRequestSummary[]>>>;
  let listReceivedRequests: ReturnType<typeof vi.fn<() => Observable<RideRequestSummary[]>>>;
  let confirm: ReturnType<typeof vi.fn<(requestId: string) => Observable<RideRequest>>>;
  let refuse: ReturnType<typeof vi.fn<(requestId: string) => Observable<RideRequest>>>;
  let accept: ReturnType<typeof vi.fn<(requestId: string) => Observable<RideRequest>>>;

  beforeEach(async () => {
    listMyRequests = vi.fn<() => Observable<RideRequestSummary[]>>(() => of([]));
    listReceivedRequests = vi.fn<() => Observable<RideRequestSummary[]>>(() => of([]));
    confirm = vi.fn<(requestId: string) => Observable<RideRequest>>(() => of(SAVED_REQUEST));
    refuse = vi.fn<(requestId: string) => Observable<RideRequest>>(() => of(SAVED_REQUEST));
    accept = vi.fn<(requestId: string) => Observable<RideRequest>>(() => of(SAVED_REQUEST));

    await TestBed.configureTestingModule({
      imports: [MyTripsPage],
      providers: [
        {
          provide: RideService,
          useValue: {
            listMyRequests,
            confirm,
            refuse,
            listReceivedRequests,
            accept,
            decline: vi.fn(),
          },
        },
        { provide: CancellationService, useValue: { cancelRequest: vi.fn() } },
        ...NO_OFFERED_TRIPS,
      ],
    }).compileComponents();
  });

  function mySection(fixture: ComponentFixture<MyTripsPage>): HTMLElement {
    return section(fixture, 'my-requests-heading');
  }

  function items(fixture: ComponentFixture<MyTripsPage>): HTMLElement[] {
    return Array.from(mySection(fixture).querySelectorAll<HTMLElement>('li'));
  }

  it('should show the "Meus pedidos" section with each request, the driver first name and the situation (CA2, CA4, CA5, CA6, CA8)', async () => {
    listMyRequests.mockReturnValue(
      of([
        summary('request-1', 'pending', 'Ana'),
        summary('request-2', 'pending', 'Beto'),
        summary('request-3', 'awaiting-confirmation', 'Carla'),
        summary('request-4', 'confirmed', 'Davi'),
        summary('request-5', 'declined', 'Elis'),
        summary('request-6', 'auto-cancelled', 'Fábio'),
        summary('request-7', 'expired', 'Gil'),
      ]),
    );

    const fixture = await render();

    expect(mySection(fixture).querySelector('h2')?.textContent).toContain('Meus pedidos');
    const texts = items(fixture).map((item) => item.textContent?.replace(/\s+/g, ' ') ?? '');
    expect(texts).toHaveLength(7);
    expect(texts[0]).toContain('Ana');
    expect(texts[0]).toContain('Centro, Guarapuava');
    expect(texts[0]).toContain('UTFPR Campus Guarapuava');
    expect(texts[0]).toContain('15/01/2099 07:30');
    expect(texts[0]).toContain('Pendente');
    expect(texts[1]).toContain('Beto');
    expect(texts[1]).toContain('Pendente');
    expect(texts[2]).toContain('Carla');
    expect(texts[2]).toContain('Aguardando sua confirmação');
    expect(texts[3]).toContain('Confirmado');
    expect(texts[4]).toContain('Recusado');
    expect(texts[5]).toContain('Cancelado automaticamente');
    expect(texts[6]).toContain('Encerrado: a viagem já saiu');
  });

  it('should show who cancelled a request in "Meus pedidos" and the driver reason (CA1, CA3)', async () => {
    listMyRequests.mockReturnValue(
      of([
        summary('request-1', 'cancelled-by-passenger', 'Ana', 'Peguei outra carona hoje'),
        summary('request-2', 'cancelled-by-driver', 'Ana', 'Carro quebrou na estrada'),
      ]),
    );

    const fixture = await render();

    const texts = items(fixture).map((item) => item.textContent?.replace(/\s+/g, ' ') ?? '');
    expect(texts).toHaveLength(2);
    expect(texts[0]).toContain('Cancelado por você');
    expect(texts[0]).not.toContain('Peguei outra carona hoje');
    expect(texts[1]).toContain('Viagem cancelada pelo motorista: Carro quebrou na estrada');
    for (const item of items(fixture)) {
      expect(item.querySelectorAll('button')).toHaveLength(0);
    }
  });

  it('should make clear that an automatically cancelled request brings no penalty (CA5)', async () => {
    listMyRequests.mockReturnValue(of([summary('request-1', 'auto-cancelled')]));

    const fixture = await render();

    const [item] = items(fixture);
    expect(item.textContent).toContain('Cancelado automaticamente');
    expect(item.textContent?.toLowerCase()).toContain('sem punição');
  });

  it('should offer "Confirmar" and "Recusar" only while awaiting the passenger confirmation (CA4, CA8)', async () => {
    listMyRequests.mockReturnValue(
      of([
        summary('request-1', 'awaiting-confirmation'),
        summary('request-2', 'pending'),
        summary('request-3', 'confirmed'),
        summary('request-4', 'declined'),
        summary('request-5', 'auto-cancelled'),
        summary('request-6', 'expired'),
      ]),
    );

    const fixture = await render();
    const [awaiting, ...others] = items(fixture);

    expect(button(awaiting, 'Confirmar')).toBeTruthy();
    expect(button(awaiting, 'Recusar')).toBeTruthy();
    expect(button(awaiting, 'Cancelar')).toBeUndefined();
    for (const item of others) {
      expect(button(item, 'Confirmar')).toBeUndefined();
      expect(button(item, 'Recusar')).toBeUndefined();
    }
  });

  it('should show the empty state when the person has not requested any ride', async () => {
    const fixture = await render();

    expect(mySection(fixture).textContent).toContain(EMPTY_MY_REQUESTS_MESSAGE);
    expect(items(fixture)).toHaveLength(0);
  });

  it('should confirm through the service and show the updated situations (CA4, CA5)', async () => {
    listMyRequests.mockReturnValueOnce(
      of([summary('request-1', 'awaiting-confirmation'), summary('request-2', 'pending')]),
    );
    listMyRequests.mockReturnValueOnce(
      of([summary('request-1', 'confirmed'), summary('request-2', 'auto-cancelled')]),
    );
    const fixture = await render();

    button(items(fixture)[0], 'Confirmar')?.click();
    await settle(fixture);

    expect(confirm).toHaveBeenCalledWith('request-1');
    expect(refuse).not.toHaveBeenCalled();
    expect(listMyRequests).toHaveBeenCalledTimes(2);
    const [confirmed, cancelled] = items(fixture);
    expect(confirmed.textContent).toContain('Confirmado');
    expect(button(confirmed, 'Confirmar')).toBeUndefined();
    expect(button(confirmed, 'Recusar')).toBeUndefined();
    expect(cancelled.textContent).toContain('Cancelado automaticamente');
  });

  it('should refuse through the service and show "Recusado" (CA6)', async () => {
    listMyRequests.mockReturnValueOnce(of([summary('request-1', 'awaiting-confirmation')]));
    listMyRequests.mockReturnValueOnce(of([summary('request-1', 'declined')]));
    const fixture = await render();

    button(items(fixture)[0], 'Recusar')?.click();
    await settle(fixture);

    expect(refuse).toHaveBeenCalledWith('request-1');
    expect(confirm).not.toHaveBeenCalled();
    const [item] = items(fixture);
    expect(item.textContent).toContain('Recusado');
    expect(item.querySelectorAll('button')).toHaveLength(0);
  });

  it.each([
    ['TRIP_FULL', TRIP_FULL_MESSAGE, 'awaiting-confirmation', 'Aguardando sua confirmação'],
    [
      'TRIP_CANCELLED',
      TRIP_CANCELLED_MESSAGE,
      'awaiting-confirmation',
      'Aguardando sua confirmação',
    ],
    ['TRIP_DEPARTED', TRIP_DEPARTED_MESSAGE, 'expired', 'Encerrado: a viagem já saiu'],
  ] as const)(
    'should show "%s" when confirming is barred and reload the current situation (CA7, CA8)',
    async (code, message, situationAfter, labelAfter) => {
      listMyRequests.mockReturnValueOnce(of([summary('request-1', 'awaiting-confirmation')]));
      listMyRequests.mockReturnValueOnce(of([summary('request-1', situationAfter)]));
      confirm.mockReturnValue(throwError(() => ({ code, message }) satisfies RideServiceError));
      const fixture = await render();

      button(items(fixture)[0], 'Confirmar')?.click();
      await settle(fixture);

      expect(listMyRequests).toHaveBeenCalledTimes(2);
      const [item] = items(fixture);
      expect(alertText(item)).toContain(message);
      expect(item.textContent).toContain(labelAfter);
    },
  );

  it('should disable both buttons while the answer is being saved (CA12)', async () => {
    listMyRequests.mockReturnValue(of([summary('request-1', 'awaiting-confirmation')]));
    const pending = new Subject<RideRequest>();
    confirm.mockReturnValue(pending);
    const fixture = await render();

    button(items(fixture)[0], 'Confirmar')?.click();
    await settle(fixture);

    const [item] = items(fixture);
    expect(button(item, 'Confirmar')?.disabled).toBe(true);
    expect(button(item, 'Recusar')?.disabled).toBe(true);

    button(item, 'Recusar')?.click();
    await settle(fixture);
    expect(refuse).not.toHaveBeenCalled();
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it('should keep the driver actions independent from the passenger answer', async () => {
    listMyRequests.mockReturnValue(of([summary('request-1', 'awaiting-confirmation')]));
    listReceivedRequests.mockReturnValue(of([summary('request-9', 'pending')]));
    confirm.mockReturnValue(new Subject<RideRequest>());
    const fixture = await render();

    button(items(fixture)[0], 'Confirmar')?.click();
    await settle(fixture);

    const [received] = Array.from(
      section(fixture, 'received-requests-heading').querySelectorAll<HTMLElement>('li'),
    );
    expect(button(received, 'Aceitar')?.disabled).toBe(false);
    expect(listReceivedRequests).toHaveBeenCalledTimes(1);
  });

  it('should tell about a connection failure while answering, keep the situation and let the person try again (CA12)', async () => {
    listMyRequests.mockReturnValueOnce(of([summary('request-1', 'awaiting-confirmation')]));
    listMyRequests.mockReturnValueOnce(of([summary('request-1', 'confirmed')]));
    confirm.mockReturnValueOnce(throwError(() => RIDE_FAILED));
    const fixture = await render();

    button(items(fixture)[0], 'Confirmar')?.click();
    await settle(fixture);

    let [item] = items(fixture);
    expect(listMyRequests).toHaveBeenCalledTimes(1);
    expect(alertText(item)).toContain(RIDE_FAILED_MESSAGE);
    expect(item.textContent).toContain('Aguardando sua confirmação');
    expect(button(item, 'Confirmar')?.disabled).toBe(false);
    expect(button(item, 'Recusar')?.disabled).toBe(false);

    button(item, 'Confirmar')?.click();
    await settle(fixture);

    expect(confirm).toHaveBeenCalledTimes(2);
    [item] = items(fixture);
    expect(item.textContent).toContain('Confirmado');
    expect(item.querySelector('[role="alert"]')).toBeNull();
  });

  it('should send an internal defect while answering to the ErrorHandler with a generic message, not as a connection problem', async () => {
    listMyRequests.mockReturnValue(of([summary('request-1', 'awaiting-confirmation')]));
    const defect = new TypeError('defeito');
    refuse.mockReturnValue(throwError(() => defect));
    const handleError = vi.spyOn(TestBed.inject(ErrorHandler), 'handleError');
    const fixture = await render();

    button(items(fixture)[0], 'Recusar')?.click();
    await settle(fixture);

    expect(handleError).toHaveBeenCalledWith(defect);
    const [item] = items(fixture);
    expect(alertText(item)).toContain(UNEXPECTED_ANSWER_ERROR_MESSAGE);
    expect(alertText(item)).not.toContain(RIDE_FAILED_MESSAGE);
    expect(button(item, 'Recusar')?.disabled).toBe(false);
  });

  it('should tell about a failure loading the list and try again with "Tentar novamente" (CA12)', async () => {
    listMyRequests.mockReturnValueOnce(throwError(() => RIDE_FAILED));
    listMyRequests.mockReturnValueOnce(of([summary('request-1', 'pending')]));
    const fixture = await render();

    const mine = mySection(fixture);
    expect(mine.querySelector('[role="alert"]')?.textContent).toContain(RIDE_FAILED_MESSAGE);
    expect(mine.textContent).not.toContain(EMPTY_MY_REQUESTS_MESSAGE);

    button(mine, 'Tentar novamente')?.click();
    await settle(fixture);

    expect(listMyRequests).toHaveBeenCalledTimes(2);
    expect(listReceivedRequests).toHaveBeenCalledTimes(1);
    expect(items(fixture)).toHaveLength(1);
    expect(mySection(fixture).querySelector('[role="alert"]')).toBeNull();
  });

  it('should send an internal defect while loading to the ErrorHandler with a generic message and "Tentar novamente"', async () => {
    const defect = new Error('Pedido request-1 sem a viagem trip-1.');
    listMyRequests.mockReturnValueOnce(throwError(() => defect));
    const handleError = vi.spyOn(TestBed.inject(ErrorHandler), 'handleError');
    const fixture = await render();

    const mine = mySection(fixture);
    expect(handleError).toHaveBeenCalledWith(defect);
    expect(mine.querySelector('[role="alert"]')?.textContent).toContain(
      UNEXPECTED_MY_REQUESTS_LOAD_ERROR_MESSAGE,
    );
    expect(mine.textContent).not.toContain(RIDE_FAILED_MESSAGE);
    expect(button(mine, 'Tentar novamente')).toBeTruthy();
  });
});

describe('MyTripsPage — cancelar em "Meus pedidos" (passageiro, US11)', () => {
  let listMyRequests: ReturnType<typeof vi.fn<() => Observable<RideRequestSummary[]>>>;
  let confirm: ReturnType<typeof vi.fn<(requestId: string) => Observable<RideRequest>>>;
  let cancelRequest: ReturnType<
    typeof vi.fn<(requestId: string, reason: string) => Observable<CancellationResult>>
  >;

  beforeEach(async () => {
    listMyRequests = vi.fn<() => Observable<RideRequestSummary[]>>(() => of([]));
    confirm = vi.fn<(requestId: string) => Observable<RideRequest>>(() => of(SAVED_REQUEST));
    cancelRequest = vi.fn<(requestId: string, reason: string) => Observable<CancellationResult>>(
      () => of({ infractionRecorded: false }),
    );

    await TestBed.configureTestingModule({
      imports: [MyTripsPage],
      providers: [
        {
          provide: RideService,
          useValue: {
            listMyRequests,
            confirm,
            refuse: vi.fn(),
            listReceivedRequests: () => of([]),
            accept: vi.fn(),
            decline: vi.fn(),
          },
        },
        { provide: CancellationService, useValue: { cancelRequest } },
        ...NO_OFFERED_TRIPS,
      ],
    }).compileComponents();
  });

  function mySection(fixture: ComponentFixture<MyTripsPage>): HTMLElement {
    return section(fixture, 'my-requests-heading');
  }

  function items(fixture: ComponentFixture<MyTripsPage>): HTMLElement[] {
    return Array.from(mySection(fixture).querySelectorAll<HTMLElement>('li'));
  }

  function dialog(fixture: ComponentFixture<MyTripsPage>): HTMLElement | null {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[role="dialog"]');
  }

  function statusText(item: HTMLElement): string {
    return item.querySelector('[role="status"]')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  /** Abre a caixa do motivo no pedido, escreve o motivo e confirma. */
  async function cancelWith(
    fixture: ComponentFixture<MyTripsPage>,
    item: HTMLElement,
    reason: string,
  ): Promise<void> {
    button(item, 'Cancelar')?.click();
    await settle(fixture);
    const box = dialog(fixture);
    expect(box).toBeTruthy();
    const field = box!.querySelector<HTMLTextAreaElement>('textarea')!;
    field.value = reason;
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('blur'));
    await settle(fixture);
    button(box!, 'Confirmar cancelamento')?.click();
    await settle(fixture);
  }

  it('should offer "Cancelar" only for "Pendente" and "Confirmado" requests', async () => {
    listMyRequests.mockReturnValue(
      of([
        summary('request-1', 'pending'),
        summary('request-2', 'confirmed'),
        summary('request-3', 'awaiting-confirmation'),
        summary('request-4', 'declined'),
        summary('request-5', 'auto-cancelled'),
        summary('request-6', 'cancelled-by-passenger', 'Bia', 'Peguei outra carona hoje'),
        summary('request-7', 'cancelled-by-driver', 'Bia', 'Carro quebrou na estrada'),
        summary('request-8', 'expired'),
      ]),
    );

    const fixture = await render();
    const [pending, confirmed, ...others] = items(fixture);

    expect(button(pending, 'Cancelar')).toBeTruthy();
    expect(button(confirmed, 'Cancelar')).toBeTruthy();
    for (const item of others) {
      expect(button(item, 'Cancelar')).toBeUndefined();
    }
    expect(dialog(fixture)).toBeNull();
  });

  it('should cancel a pending request with the reason, show "Pedido cancelado." and "Cancelado por você" (CA1)', async () => {
    listMyRequests.mockReturnValueOnce(of([summary('request-1', 'pending')]));
    listMyRequests.mockReturnValueOnce(
      of([summary('request-1', 'cancelled-by-passenger', 'Bia', 'Peguei outra carona hoje')]),
    );
    const fixture = await render();

    await cancelWith(fixture, items(fixture)[0], 'Peguei outra carona hoje');

    expect(cancelRequest).toHaveBeenCalledWith('request-1', 'Peguei outra carona hoje');
    expect(listMyRequests).toHaveBeenCalledTimes(2);
    expect(dialog(fixture)).toBeNull();
    const [item] = items(fixture);
    expect(item.textContent).toContain('Cancelado por você');
    expect(statusText(item)).toBe(REQUEST_CANCELLED_MESSAGE);
    expect(button(item, 'Cancelar')).toBeUndefined();
  });

  it('should cancel a confirmed reservation and tell that the driver was told (CA2)', async () => {
    listMyRequests.mockReturnValueOnce(of([summary('request-1', 'confirmed')]));
    listMyRequests.mockReturnValueOnce(
      of([summary('request-1', 'cancelled-by-passenger', 'Bia', 'Tive uma prova hoje')]),
    );
    const fixture = await render();

    await cancelWith(fixture, items(fixture)[0], 'Tive uma prova hoje');

    expect(cancelRequest).toHaveBeenCalledWith('request-1', 'Tive uma prova hoje');
    const [item] = items(fixture);
    expect(statusText(item)).toBe(RESERVATION_CANCELLED_MESSAGE);
    expect(statusText(item)).not.toContain(INFRACTION_MESSAGE);
  });

  it('should add the infraction warning to the message of a late cancellation (CA7)', async () => {
    listMyRequests.mockReturnValueOnce(of([summary('request-1', 'confirmed')]));
    listMyRequests.mockReturnValueOnce(
      of([summary('request-1', 'cancelled-by-passenger', 'Bia', 'Tive uma prova hoje')]),
    );
    cancelRequest.mockReturnValue(of({ infractionRecorded: true }));
    const fixture = await render();

    await cancelWith(fixture, items(fixture)[0], 'Tive uma prova hoje');

    const [item] = items(fixture);
    expect(statusText(item)).toBe(`${RESERVATION_CANCELLED_MESSAGE} ${INFRACTION_MESSAGE}`);
  });

  it('should not cancel with a reason shorter than three words and show the message in the box (CA6)', async () => {
    listMyRequests.mockReturnValue(of([summary('request-1', 'pending')]));
    const fixture = await render();

    await cancelWith(fixture, items(fixture)[0], 'não vou');

    expect(cancelRequest).not.toHaveBeenCalled();
    expect(dialog(fixture)?.textContent).toContain(INVALID_REASON_MESSAGE);
    expect(listMyRequests).toHaveBeenCalledTimes(1);
  });

  it('should not cancel anything when the box is closed without confirming', async () => {
    listMyRequests.mockReturnValue(of([summary('request-1', 'pending')]));
    const fixture = await render();

    button(items(fixture)[0], 'Cancelar')?.click();
    await settle(fixture);
    button(dialog(fixture)!, 'Voltar')?.click();
    await settle(fixture);

    expect(dialog(fixture)).toBeNull();
    expect(cancelRequest).not.toHaveBeenCalled();
    const [item] = items(fixture);
    expect(item.textContent).toContain('Pendente');
    expect(item.querySelector('[role="status"]')).toBeNull();
  });

  it.each([
    ['ALREADY_CANCELLED', ALREADY_CANCELLED_MESSAGE, 'cancelled-by-driver', 'Viagem cancelada'],
    ['TRIP_DEPARTED', TRIP_DEPARTED_MESSAGE, 'expired', 'Encerrado: a viagem já saiu'],
  ] as const)(
    'should show "%s" when cancelling is barred and reload the current situation (CA11)',
    async (code, message, situationAfter, labelAfter) => {
      listMyRequests.mockReturnValueOnce(of([summary('request-1', 'confirmed')]));
      listMyRequests.mockReturnValueOnce(
        of([summary('request-1', situationAfter, 'Bia', 'Carro quebrou na estrada')]),
      );
      cancelRequest.mockReturnValue(
        throwError(() => ({ code, message }) satisfies CancellationServiceError),
      );
      const fixture = await render();

      await cancelWith(fixture, items(fixture)[0], 'Tive uma prova hoje');

      expect(listMyRequests).toHaveBeenCalledTimes(2);
      const [item] = items(fixture);
      expect(alertText(item)).toContain(message);
      expect(item.textContent).toContain(labelAfter);
      expect(item.querySelector('[role="status"]')).toBeNull();
    },
  );

  it('should disable the buttons while the cancellation is being sent (CA10)', async () => {
    listMyRequests.mockReturnValue(
      of([summary('request-1', 'pending'), summary('request-2', 'awaiting-confirmation')]),
    );
    cancelRequest.mockReturnValue(new Subject<CancellationResult>());
    const fixture = await render();

    await cancelWith(fixture, items(fixture)[0], 'Peguei outra carona hoje');

    const [pending, awaiting] = items(fixture);
    expect(button(pending, 'Cancelar')?.disabled).toBe(true);
    expect(button(awaiting, 'Confirmar')?.disabled).toBe(true);

    button(pending, 'Cancelar')?.click();
    await settle(fixture);
    expect(dialog(fixture)).toBeNull();
    expect(cancelRequest).toHaveBeenCalledTimes(1);
  });

  it('should tell about a connection failure, keep the situation and let the person try again (CA10)', async () => {
    listMyRequests.mockReturnValueOnce(of([summary('request-1', 'confirmed')]));
    listMyRequests.mockReturnValueOnce(
      of([summary('request-1', 'cancelled-by-passenger', 'Bia', 'Tive uma prova hoje')]),
    );
    cancelRequest.mockReturnValueOnce(
      throwError(() => ({ code: 'RIDE_FAILED', message: RIDE_FAILED_MESSAGE })),
    );
    const fixture = await render();

    await cancelWith(fixture, items(fixture)[0], 'Tive uma prova hoje');

    let [item] = items(fixture);
    expect(listMyRequests).toHaveBeenCalledTimes(1);
    expect(alertText(item)).toContain(RIDE_FAILED_MESSAGE);
    expect(item.textContent).toContain('Confirmado');
    expect(button(item, 'Cancelar')?.disabled).toBe(false);

    await cancelWith(fixture, item, 'Tive uma prova hoje');

    expect(cancelRequest).toHaveBeenCalledTimes(2);
    [item] = items(fixture);
    expect(item.textContent).toContain('Cancelado por você');
    expect(item.textContent).not.toContain(RIDE_FAILED_MESSAGE);
    expect(statusText(item)).toBe(RESERVATION_CANCELLED_MESSAGE);
  });

  it('should send an internal defect while cancelling to the ErrorHandler with a generic message, not as a connection problem', async () => {
    listMyRequests.mockReturnValue(of([summary('request-1', 'pending')]));
    const defect = new TypeError('defeito');
    cancelRequest.mockReturnValue(throwError(() => defect));
    const handleError = vi.spyOn(TestBed.inject(ErrorHandler), 'handleError');
    const fixture = await render();

    await cancelWith(fixture, items(fixture)[0], 'Peguei outra carona hoje');

    expect(handleError).toHaveBeenCalledWith(defect);
    const [item] = items(fixture);
    expect(alertText(item)).toContain(UNEXPECTED_CANCEL_ERROR_MESSAGE);
    expect(alertText(item)).not.toContain(RIDE_FAILED_MESSAGE);
    expect(button(item, 'Cancelar')?.disabled).toBe(false);
  });
});

describe('MyTripsPage — viagens que ofereço (motorista, US11)', () => {
  let listMyOfferedTrips: ReturnType<typeof vi.fn<() => Observable<OfferedTrip[]>>>;

  const OFFERED_FAILED: TripServiceError = {
    code: 'NETWORK_ERROR',
    message:
      'Não foi possível carregar as suas viagens agora. Verifique sua conexão e tente novamente.',
  };

  function offered(id: string, day: number): OfferedTrip {
    return {
      id,
      origin: 'Centro, Guarapuava',
      destination: 'UTFPR Campus Guarapuava',
      departureAt: new Date(2099, 0, day, 7, 30).toISOString(),
    };
  }

  beforeEach(async () => {
    listMyOfferedTrips = vi.fn<() => Observable<OfferedTrip[]>>(() => of([]));

    await TestBed.configureTestingModule({
      imports: [MyTripsPage],
      providers: [
        provideRouter([]),
        {
          provide: RideService,
          useValue: { listReceivedRequests: () => of([]), listMyRequests: () => of([]) },
        },
        { provide: CancellationService, useValue: { cancelRequest: vi.fn() } },
        { provide: TripService, useValue: { listMyOfferedTrips } },
      ],
    }).compileComponents();
  });

  function offeredSection(fixture: ComponentFixture<MyTripsPage>): HTMLElement {
    return section(fixture, 'offered-trips-heading');
  }

  function items(fixture: ComponentFixture<MyTripsPage>): HTMLElement[] {
    return Array.from(offeredSection(fixture).querySelectorAll<HTMLElement>('li'));
  }

  it('should list the offered trips in the order given, each with origin, destination, departure and a link to its detail', async () => {
    listMyOfferedTrips.mockReturnValue(of([offered('trip-1', 15), offered('trip-2', 20)]));

    const fixture = await render();

    expect(offeredSection(fixture).querySelector('h2')?.textContent).toContain(
      'Viagens que ofereço',
    );
    const [first, second] = items(fixture);
    expect(items(fixture)).toHaveLength(2);
    const text = first.textContent?.replace(/\s+/g, ' ') ?? '';
    expect(text).toContain('Centro, Guarapuava');
    expect(text).toContain('UTFPR Campus Guarapuava');
    expect(text).toContain('15/01/2099 07:30');
    expect(first.querySelector('a')?.getAttribute('href')).toBe('/trips/trip-1');
    expect(second.querySelector('a')?.getAttribute('href')).toBe('/trips/trip-2');
    expect(second.textContent).toContain('20/01/2099 07:30');
  });

  it('should show "Você não tem viagens agendadas." when there is no offered trip', async () => {
    const fixture = await render();

    const offeredTrips = offeredSection(fixture);
    expect(offeredTrips.querySelector('[role="status"]')?.textContent).toContain(
      EMPTY_OFFERED_TRIPS_MESSAGE,
    );
    expect(items(fixture)).toHaveLength(0);
  });

  it('should tell about a failure loading the list and try again with "Tentar novamente"', async () => {
    listMyOfferedTrips.mockReturnValueOnce(throwError(() => OFFERED_FAILED));
    listMyOfferedTrips.mockReturnValueOnce(of([offered('trip-1', 15)]));
    const fixture = await render();

    const offeredTrips = offeredSection(fixture);
    expect(offeredTrips.querySelector('[role="alert"]')?.textContent).toContain(
      OFFERED_FAILED.message,
    );
    expect(offeredTrips.textContent).not.toContain(EMPTY_OFFERED_TRIPS_MESSAGE);

    button(offeredTrips, 'Tentar novamente')?.click();
    await settle(fixture);

    expect(listMyOfferedTrips).toHaveBeenCalledTimes(2);
    expect(items(fixture)).toHaveLength(1);
    expect(offeredSection(fixture).querySelector('[role="alert"]')).toBeNull();
  });

  it('should send an internal defect while loading to the ErrorHandler with a generic message and "Tentar novamente"', async () => {
    const defect = new Error('defeito interno');
    listMyOfferedTrips.mockReturnValueOnce(throwError(() => defect));
    const handleError = vi.spyOn(TestBed.inject(ErrorHandler), 'handleError');
    const fixture = await render();

    const offeredTrips = offeredSection(fixture);
    expect(handleError).toHaveBeenCalledWith(defect);
    expect(offeredTrips.querySelector('[role="alert"]')?.textContent).toContain(
      UNEXPECTED_OFFERED_TRIPS_LOAD_ERROR_MESSAGE,
    );
    expect(offeredTrips.textContent).not.toContain(OFFERED_FAILED.message);
    expect(button(offeredTrips, 'Tentar novamente')).toBeTruthy();
  });
});
