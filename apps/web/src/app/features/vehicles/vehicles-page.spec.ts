import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { VehiclesPage } from './vehicles-page';
import { Vehicle } from '../../core/vehicles/vehicle.model';
import { VehicleService } from '../../core/vehicles/vehicle.service';
import { signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth';
import { User } from '../../core/auth/auth.model';
import { SUPABASE_CLIENT } from '../../core/auth/supabase-client';
import { createFakeSupabase, FakeDatabase } from '../../core/auth/testing/supabase-client.stub';

/** Sessão de quem entrou: as telas de motorista só abrem com login (US02). */
const SIGNED_IN_SESSION = {
  provide: AuthService,
  useValue: {
    isSignedIn: signal(true),
    currentUser: signal<User | null>({
      id: 'user-demo-1',
      firstName: 'Ana',
      lastName: 'Souza',
      authUserId: 'auth-demo-driver',
      recoveryStreak: 0,
      infractionCount: 0,
      blockCount: 0,
    }),
  },
};

/** Deixa a resposta do Supabase de mentira (uma promessa) chegar ao serviço. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve));

/** Responde a listagem de veículos da dona da sessão no Supabase de mentira, em snake_case. */
async function answerVehicles(database: FakeDatabase, vehicles: Vehicle[]): Promise<void> {
  const query = database.expectOne('vehicles', 'select');
  expect(query.filters).toEqual([{ column: 'owner_id', value: 'auth-demo-driver' }]);
  query.respond(
    vehicles.map((vehicle) => ({
      id: vehicle.id,
      user_id: vehicle.userId,
      license_plate: vehicle.licensePlate,
      color: vehicle.color,
      passenger_capacity: vehicle.passengerCapacity,
    })),
  );
  await settle();
}

describe('VehiclesPage', () => {
  let httpMock: HttpTestingController;
  let database: FakeDatabase;

  beforeEach(async () => {
    const supabase = createFakeSupabase();
    database = supabase.database;
    await TestBed.configureTestingModule({
      imports: [VehiclesPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SUPABASE_CLIENT, useValue: supabase.client },
        SIGNED_IN_SESSION,
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    database.verify();
  });

  it('should display empty state orientation when the user has no registered vehicles (CA4)', async () => {
    const fixture = TestBed.createComponent(VehiclesPage);
    await answerVehicles(database, []);

    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Você ainda não possui nenhum veículo cadastrado.');
    expect(compiled.textContent).toContain(
      'Cadastre ao menos um veículo primeiro para poder oferecer viagens como motorista.',
    );
  });

  it('should list only the active user vehicles with license plate formatted by LicensePlatePipe (CA3)', async () => {
    const fixture = TestBed.createComponent(VehiclesPage);
    const mockVehicles: Vehicle[] = [
      {
        id: 'vehicle-1',
        userId: 'user-demo-1',
        licensePlate: 'ABC1234',
        color: 'Prata',
        passengerCapacity: 4,
      },
      {
        id: 'vehicle-2',
        userId: 'user-demo-1',
        licensePlate: 'UTF2A26',
        color: 'Preto',
        passengerCapacity: 3,
      },
    ];

    await answerVehicles(database, mockVehicles);

    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('ABC-1234');
    expect(compiled.textContent).toContain('Prata');
    expect(compiled.textContent).toContain('4 passageiros');
    expect(compiled.textContent).toContain('UTF2A26');
    expect(compiled.textContent).toContain('Preto');
    expect(compiled.textContent).toContain('3 passageiros');
    expect(compiled.textContent).toContain('Habilitado como motorista para oferecer viagens');
  });

  it('should submit a valid vehicle, persist in the Supabase with normalized plate, display it formatted by LicensePlatePipe and enable driver account (CA1)', async () => {
    const fixture = TestBed.createComponent(VehiclesPage);
    await answerVehicles(database, []);

    fixture.componentInstance.openForm();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const plateInput = compiled.querySelector('#licensePlate') as HTMLInputElement;
    const colorInput = compiled.querySelector('#color') as HTMLInputElement;
    const capacityInput = compiled.querySelector('#passengerCapacity') as HTMLInputElement;

    plateInput.value = 'abc-1234';
    plateInput.dispatchEvent(new Event('input'));
    colorInput.value = 'Azul';
    colorInput.dispatchEvent(new Event('input'));
    capacityInput.value = '4';
    capacityInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const formElement = compiled.querySelector('form') as HTMLFormElement;
    formElement.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const insert = database.expectOne('vehicles', 'insert');
    expect(insert.values).toEqual({
      user_id: 'user-demo-1',
      license_plate: 'ABC1234',
      color: 'Azul',
      passenger_capacity: 4,
    });

    insert.respond({
      id: 'vehicle-created-1',
      user_id: 'user-demo-1',
      license_plate: 'ABC1234',
      color: 'Azul',
      passenger_capacity: 4,
    });
    await settle();

    fixture.detectChanges();
    await fixture.whenStable();

    expect(compiled.textContent).toContain('ABC-1234');
    expect(compiled.textContent).toContain('Azul');
    expect(compiled.textContent).toContain('4 passageiros');
    expect(compiled.textContent).toContain('Habilitado como motorista para oferecer viagens');
  });

  it('should not call the Supabase, display limit message and preserve form values when user already has 3 vehicles (CA2)', async () => {
    const fixture = TestBed.createComponent(VehiclesPage);
    await answerVehicles(database, [
      {
        id: 'v1',
        userId: 'user-demo-1',
        licensePlate: 'AAA1111',
        color: 'Branco',
        passengerCapacity: 4,
      },
      {
        id: 'v2',
        userId: 'user-demo-1',
        licensePlate: 'BBB2222',
        color: 'Preto',
        passengerCapacity: 4,
      },
      {
        id: 'v3',
        userId: 'user-demo-1',
        licensePlate: 'CCC3333',
        color: 'Prata',
        passengerCapacity: 4,
      },
    ]);

    fixture.componentInstance.openForm();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const plateInput = compiled.querySelector('#licensePlate') as HTMLInputElement;
    const colorInput = compiled.querySelector('#color') as HTMLInputElement;
    const capacityInput = compiled.querySelector('#passengerCapacity') as HTMLInputElement;

    plateInput.value = 'DDD4D44';
    plateInput.dispatchEvent(new Event('input'));
    colorInput.value = 'Verde';
    colorInput.dispatchEvent(new Event('input'));
    capacityInput.value = '2';
    capacityInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const formElement = compiled.querySelector('form') as HTMLFormElement;
    formElement.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    database.expectNone('vehicles');
    expect(compiled.textContent).toContain(
      'Você já atingiu o limite máximo de 3 veículos cadastrados.',
    );
    expect(plateInput.value).toBe('DDD4D44');
    expect(colorInput.value).toBe('Verde');
    expect(capacityInput.value).toBe('2');
  });

  it('should not call the Supabase, display duplicate plate message and preserve form values when plate already exists (CA2)', async () => {
    const fixture = TestBed.createComponent(VehiclesPage);
    await answerVehicles(database, [
      {
        id: 'v1',
        userId: 'user-demo-1',
        licensePlate: 'ABC1234',
        color: 'Branco',
        passengerCapacity: 4,
      },
    ]);

    fixture.componentInstance.openForm();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const plateInput = compiled.querySelector('#licensePlate') as HTMLInputElement;
    const colorInput = compiled.querySelector('#color') as HTMLInputElement;
    const capacityInput = compiled.querySelector('#passengerCapacity') as HTMLInputElement;

    plateInput.value = 'abc-1234';
    plateInput.dispatchEvent(new Event('input'));
    colorInput.value = 'Cinza';
    colorInput.dispatchEvent(new Event('input'));
    capacityInput.value = '3';
    capacityInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const formElement = compiled.querySelector('form') as HTMLFormElement;
    formElement.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    database.expectNone('vehicles');
    expect(compiled.textContent).toContain('Esta placa já está cadastrada nos seus veículos.');
    expect(plateInput.value).toBe('abc-1234');
    expect(colorInput.value).toBe('Cinza');
    expect(capacityInput.value).toBe('3');
  });

  it('should disable submit button against double-click while submitting and preserve form values showing server unavailable message on network failure (CA9)', async () => {
    const fixture = TestBed.createComponent(VehiclesPage);
    await answerVehicles(database, []);

    fixture.componentInstance.openForm();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const plateInput = compiled.querySelector('#licensePlate') as HTMLInputElement;
    const colorInput = compiled.querySelector('#color') as HTMLInputElement;
    const capacityInput = compiled.querySelector('#passengerCapacity') as HTMLInputElement;

    plateInput.value = 'UTF1A23';
    plateInput.dispatchEvent(new Event('input'));
    colorInput.value = 'Amarelo';
    colorInput.dispatchEvent(new Event('input'));
    capacityInput.value = '4';
    capacityInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const submitButton = compiled.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitButton.disabled).toBe(false);

    const formElement = compiled.querySelector('form') as HTMLFormElement;
    formElement.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(submitButton.disabled).toBe(true);

    // Attempt double click / second submit while request is in flight
    formElement.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    database.expectOne('vehicles', 'insert').reject();
    await settle();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(submitButton.disabled).toBe(false);
    expect(plateInput.value).toBe('UTF1A23');
    expect(colorInput.value).toBe('Amarelo');
    expect(capacityInput.value).toBe('4');
    expect(compiled.textContent).toContain(
      'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
    );
  });
});

describe('VehiclesPage removal', () => {
  let httpMock: HttpTestingController;
  let database: FakeDatabase;
  const vehicleA: Vehicle = {
    id: 'vehicle-1',
    userId: 'user-demo-1',
    licensePlate: 'ABC1234',
    color: 'Prata',
    passengerCapacity: 4,
  };

  beforeEach(async () => {
    const supabase = createFakeSupabase();
    database = supabase.database;
    await TestBed.configureTestingModule({
      imports: [VehiclesPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SUPABASE_CLIENT, useValue: supabase.client },
        SIGNED_IN_SESSION,
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    database.verify();
  });

  async function setup() {
    const fixture = TestBed.createComponent(VehiclesPage);
    await answerVehicles(database, [vehicleA]);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const button = () =>
      compiled.querySelector('.vehicle-remove-button button') as HTMLButtonElement;
    return { fixture, compiled, button };
  }

  it('should remove a vehicle without future trips and block repeated clicks while in flight (CA5, CA9)', async () => {
    const { fixture, compiled, button } = await setup();

    button().click();
    fixture.detectChanges();
    expect(button().disabled).toBe(true);
    button().click();

    const tripsReq = httpMock.expectOne('http://localhost:3000/trips?vehicleId=vehicle-1');
    tripsReq.flush([]);
    database.expectOne('vehicles', 'delete').respond([{ id: 'vehicle-1' }]);
    await settle();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(compiled.textContent).not.toContain('ABC-1234');
    expect(compiled.textContent).toContain('0/3');
  });

  it('should keep the vehicle and show the blocked message when future trips exist (CA6)', async () => {
    const { fixture, compiled, button } = await setup();

    button().click();
    httpMock.expectOne('http://localhost:3000/trips?vehicleId=vehicle-1').flush([
      {
        id: 't1',
        vehicleId: 'vehicle-1',
        departureAt: new Date(Date.now() + 86_400_000).toISOString(),
        status: 'scheduled',
      },
    ]);
    database.expectNone('vehicles');
    fixture.detectChanges();

    expect(compiled.textContent).toContain('ABC-1234');
    expect(compiled.textContent).toContain(
      'Não é possível remover este veículo porque ele possui viagens futuras vinculadas. Troque o veículo dessas viagens ou cancele-as primeiro.',
    );
    expect(button().disabled).toBe(false);
  });

  it('should keep the vehicle, stop loading and show server unavailable on network failure (CA9)', async () => {
    const { fixture, compiled, button } = await setup();

    button().click();
    httpMock
      .expectOne('http://localhost:3000/trips?vehicleId=vehicle-1')
      .error(new ProgressEvent('error'));
    fixture.detectChanges();

    expect(compiled.textContent).toContain('ABC-1234');
    expect(compiled.textContent).toContain(
      'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
    );
    expect(button().disabled).toBe(false);
  });
});

describe('VehiclesPage editing (US04 CA8)', () => {
  let httpMock: HttpTestingController;
  let database: FakeDatabase;
  let router: Router;
  const vehicleA: Vehicle = {
    id: 'vehicle-1',
    userId: 'user-demo-1',
    licensePlate: 'ABC1234',
    color: 'Prata',
    passengerCapacity: 4,
  };

  beforeEach(async () => {
    const supabase = createFakeSupabase();
    database = supabase.database;
    await TestBed.configureTestingModule({
      imports: [VehiclesPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SUPABASE_CLIENT, useValue: supabase.client },
        SIGNED_IN_SESSION,
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
    database.verify();
  });

  /** Abre a página como em `/vehicles/:vehicleId/edit` (input binding de rota). */
  async function openEdit(vehicleId: string) {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(VehiclesPage);
    fixture.componentRef.setInput('vehicleId', vehicleId);
    await answerVehicles(database, [vehicleA]);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    return { fixture, compiled, navigateSpy };
  }

  function typeInto(input: HTMLInputElement, value: string): void {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  it('should navigate to the edit route when tapping "Editar" on a vehicle (CA1)', async () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(VehiclesPage);
    await answerVehicles(database, [vehicleA]);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const editButton = compiled.querySelector('.vehicle-edit-button button') as HTMLButtonElement;
    expect(editButton.textContent).toContain('Editar');
    editButton.click();

    expect(navigateSpy).toHaveBeenCalledWith('/vehicles/vehicle-1/edit');
  });

  it('should open the form with the current values and the license plate disabled (CA3)', async () => {
    const { compiled } = await openEdit('vehicle-1');

    const plateInput = compiled.querySelector('#licensePlate') as HTMLInputElement;
    const colorInput = compiled.querySelector('#color') as HTMLInputElement;
    const capacityInput = compiled.querySelector('#passengerCapacity') as HTMLInputElement;
    expect(plateInput.value).toBe('ABC1234');
    expect(plateInput.disabled).toBe(true);
    expect(colorInput.value).toBe('Prata');
    expect(capacityInput.value).toBe('4');
    expect(compiled.textContent).toContain('Salvar alterações');
  });

  it('should save with updateVehicle, return to /vehicles and show the updated list (CA1)', async () => {
    const { fixture, compiled, navigateSpy } = await openEdit('vehicle-1');

    typeInto(compiled.querySelector('#color') as HTMLInputElement, 'Azul');
    typeInto(compiled.querySelector('#passengerCapacity') as HTMLInputElement, '2');
    fixture.detectChanges();
    (compiled.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const update = database.expectOne('vehicles', 'update');
    expect(update.values).toEqual({ color: 'Azul', passenger_capacity: 2 });
    expect(update.filters).toEqual([{ column: 'id', value: 'vehicle-1' }]);
    update.respond({
      id: 'vehicle-1',
      user_id: 'user-demo-1',
      license_plate: 'ABC1234',
      color: 'Azul',
      passenger_capacity: 2,
    });
    await settle();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(navigateSpy).toHaveBeenCalledWith('/vehicles');
    const details = compiled.querySelector('.vehicle-details') as HTMLElement;
    expect(details.textContent).toContain('Azul');
    expect(details.textContent).toContain('2 passageiros');
  });

  it('should disable saving when the capacity becomes invalid (CA2)', async () => {
    const { fixture, compiled } = await openEdit('vehicle-1');

    const capacityInput = compiled.querySelector('#passengerCapacity') as HTMLInputElement;
    typeInto(capacityInput, '0');
    fixture.detectChanges();

    const submitButton = compiled.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitButton.disabled).toBe(true);
    expect(compiled.textContent).toContain(
      'A capacidade deve ser um número inteiro entre 1 e 6 passageiros.',
    );
  });

  it('should show the connection failure message and keep the vehicle as it was (CA4)', async () => {
    const { fixture, compiled, navigateSpy } = await openEdit('vehicle-1');

    typeInto(compiled.querySelector('#color') as HTMLInputElement, 'Azul');
    fixture.detectChanges();
    (compiled.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    database.expectOne('vehicles', 'update').reject();
    await settle();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(compiled.textContent).toContain(
      'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
    );
    const details = compiled.querySelector('.vehicle-details') as HTMLElement;
    expect(details.textContent).toContain('Prata');
    expect(navigateSpy).not.toHaveBeenCalledWith('/vehicles');
  });

  it('should not save anything, return to /vehicles and keep the list as it was when cancelling the edit (abandono)', async () => {
    const { fixture, compiled, navigateSpy } = await openEdit('vehicle-1');
    const updateSpy = vi.spyOn(TestBed.inject(VehicleService), 'updateVehicle');

    typeInto(compiled.querySelector('#color') as HTMLInputElement, 'Azul');
    typeInto(compiled.querySelector('#passengerCapacity') as HTMLInputElement, '2');
    fixture.detectChanges();

    const cancelButton = Array.from(compiled.querySelectorAll('form button')).find((button) =>
      button.textContent?.includes('Cancelar'),
    ) as HTMLButtonElement;
    cancelButton.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(updateSpy).not.toHaveBeenCalled();
    database.expectNone('vehicles');
    expect(navigateSpy).toHaveBeenCalledWith('/vehicles');
    const details = compiled.querySelector('.vehicle-details') as HTMLElement;
    expect(details.textContent).toContain('Prata');
    expect(details.textContent).toContain('4 passageiros');
  });

  it('should return to /vehicles when the vehicle is not in the loaded list', async () => {
    const { navigateSpy } = await openEdit('vehicle-unknown');

    expect(navigateSpy).toHaveBeenCalledWith('/vehicles');
  });
});
