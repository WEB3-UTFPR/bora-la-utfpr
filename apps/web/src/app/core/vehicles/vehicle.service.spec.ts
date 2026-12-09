import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { VehicleService } from './vehicle.service';
import { Vehicle } from './vehicle.model';
import { API_BASE_URL } from '../api/api-base-url';
import { AuthService } from '../auth/auth';
import { User } from '../auth/auth.model';
import { SUPABASE_CLIENT } from '../auth/supabase-client';
import { createFakeSupabase, FakeDatabase, FakeQuery } from '../auth/testing/supabase-client.stub';

const SERVER_UNAVAILABLE =
  'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
const VEHICLE_COLUMNS = 'id,user_id,license_plate,color,passenger_capacity';

function profile(id: string): User {
  return {
    id,
    firstName: 'Pessoa',
    lastName: 'Teste',
    authUserId: `auth-${id}`,
    recoveryStreak: 0,
    infractionCount: 0,
    blockCount: 0,
  };
}

/** Sessão simulada: só o que o serviço lê do AuthService. */
function fakeSession(userId: string | null) {
  const currentUser = signal<User | null>(userId ? profile(userId) : null);
  const isSignedIn = signal(userId !== null);
  return {
    provider: { provide: AuthService, useValue: { currentUser, isSignedIn } },
    signInAs(id: string): void {
      currentUser.set(profile(id));
      isSignedIn.set(true);
    },
    signOut(): void {
      currentUser.set(null);
      isSignedIn.set(false);
    },
  };
}

/** A linha da tabela `vehicles` como o Supabase devolve (snake_case). */
function row(vehicle: Vehicle) {
  return {
    id: vehicle.id,
    user_id: vehicle.userId,
    license_plate: vehicle.licensePlate,
    color: vehicle.color,
    passenger_capacity: vehicle.passengerCapacity,
  };
}

function vehicleOf(userId: string, id: string, licensePlate = 'SES1A23'): Vehicle {
  return { id, userId, licensePlate, color: 'Azul', passengerCapacity: 3 };
}

/** Deixa a resposta do Supabase de mentira chegar ao serviço. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve));

function expectListOf(database: FakeDatabase, ownerId: string): FakeQuery {
  const query = database.expectOne('vehicles', 'select');
  expect(query.columns).toBe(VEHICLE_COLUMNS);
  expect(query.filters).toEqual([{ column: 'owner_id', value: ownerId }]);
  expect(query.order).toEqual({ column: 'created_at', ascending: true });
  return query;
}

describe('VehicleService no Supabase (#36)', () => {
  let service: VehicleService;
  let httpMock: HttpTestingController;
  let database: FakeDatabase;
  let session: ReturnType<typeof fakeSession>;

  function setup(userId: string | null, apiBaseUrl?: string): void {
    const supabase = createFakeSupabase();
    database = supabase.database;
    session = fakeSession(userId);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SUPABASE_CLIENT, useValue: supabase.client },
        session.provider,
        ...(apiBaseUrl ? [{ provide: API_BASE_URL, useValue: apiBaseUrl }] : []),
      ],
    });
    service = TestBed.inject(VehicleService);
    httpMock = TestBed.inject(HttpTestingController);
  }

  async function loadWith(vehicles: Vehicle[]): Promise<void> {
    service.vehicles();
    TestBed.tick();
    expectListOf(database, 'auth-user-demo-1').respond(vehicles.map(row));
    await settle();
  }

  afterEach(() => {
    httpMock.verify();
    database.verify();
  });

  describe('listagem (CA1)', () => {
    it('should list the vehicles of the person from the Supabase, filtered by the session owner, and derive driver eligibility', async () => {
      setup('user-demo-1');
      service.vehicles();
      TestBed.tick();
      expect(service.isLoading()).toBe(true);

      expectListOf(database, 'auth-user-demo-1').respond([
        row(vehicleOf('user-demo-1', 'vehicle-1', 'ABC1D23')),
      ]);
      await settle();

      expect(service.vehicles()).toEqual([vehicleOf('user-demo-1', 'vehicle-1', 'ABC1D23')]);
      expect(service.isLoading()).toBe(false);
      expect(service.vehicleCount()).toBe(1);
      expect(service.canOfferTrips()).toBe(true);
      expect(service.hasReachedLimit()).toBe(false);
      httpMock.expectNone((req) => req.url.includes('/vehicles'));
    });

    it('should indicate no driver eligibility when the person has no vehicles', async () => {
      setup('user-demo-1');
      await loadWith([]);

      expect(service.vehicles()).toEqual([]);
      expect(service.hasVehicles()).toBe(false);
      expect(service.canOfferTrips()).toBe(false);
    });

    it('should follow the session: signing out empties the list and another person sees only their vehicles', async () => {
      setup('user-session-7');
      service.vehicles();
      TestBed.tick();
      expectListOf(database, 'auth-user-session-7').respond([
        row(vehicleOf('user-session-7', 'vehicle-7')),
      ]);
      await settle();

      session.signOut();
      TestBed.tick();
      database.expectNone('vehicles');
      expect(service.vehicles()).toEqual([]);
      expect(service.isLoading()).toBe(false);

      session.signInAs('user-session-8');
      TestBed.tick();
      expect(service.vehicles()).toEqual([]);
      expectListOf(database, 'auth-user-session-8').respond([
        row(vehicleOf('user-session-8', 'vehicle-8')),
      ]);
      await settle();
      expect(service.vehicles()).toEqual([vehicleOf('user-session-8', 'vehicle-8')]);
    });

    it('should not call the Supabase and refuse to register a vehicle without a session', () => {
      setup(null);
      service.vehicles();
      TestBed.tick();

      expect(database.from).not.toHaveBeenCalled();
      expect(service.vehicles()).toEqual([]);
      expect(service.isLoading()).toBe(false);
      expect(service.error()).toBeNull();

      let error: unknown;
      service
        .createVehicle({ licensePlate: 'SES1A23', color: 'Azul', passengerCapacity: 3 })
        .subscribe({ error: (err: unknown) => (error = err) });

      expect(database.from).not.toHaveBeenCalled();
      expect(error).toBeInstanceOf(Error);
    });
  });

  describe('cadastro (CA1)', () => {
    it('should insert the normalized vehicle in the Supabase with the profile id, without owner_id, and add it to the list', async () => {
      setup('user-demo-1');
      await loadWith([]);

      let created: Vehicle | undefined;
      service
        .createVehicle({ licensePlate: 'abc-1234', color: '  Prata  ', passengerCapacity: 4 })
        .subscribe((vehicle) => (created = vehicle));

      const insert = database.expectOne('vehicles', 'insert');
      expect(insert.values).toEqual({
        user_id: 'user-demo-1',
        license_plate: 'ABC1234',
        color: 'Prata',
        passenger_capacity: 4,
      });
      expect(insert.columns).toBe(VEHICLE_COLUMNS);
      expect(insert.single).toBe(true);
      const saved = {
        id: 'vehicle-new-1',
        userId: 'user-demo-1',
        licensePlate: 'ABC1234',
        color: 'Prata',
        passengerCapacity: 4,
      };
      insert.respond(row(saved));
      await settle();

      expect(created).toEqual(saved);
      expect(service.vehicles()).toEqual([saved]);
      expect(service.canOfferTrips()).toBe(true);
    });

    it('should block the fourth vehicle without calling the Supabase', async () => {
      setup('user-demo-1');
      await loadWith([
        vehicleOf('user-demo-1', 'v1', 'AAA1111'),
        vehicleOf('user-demo-1', 'v2', 'BBB2222'),
        vehicleOf('user-demo-1', 'v3', 'CCC3333'),
      ]);
      expect(service.hasReachedLimit()).toBe(true);

      let error: unknown;
      service
        .createVehicle({ licensePlate: 'DDD4444', color: 'Azul', passengerCapacity: 4 })
        .subscribe({ error: (err: unknown) => (error = err) });

      database.expectNone('vehicles');
      expect(database.from).toHaveBeenCalledTimes(1);
      expect(error).toEqual({
        code: 'VEHICLE_LIMIT_REACHED',
        message: 'Você já atingiu o limite máximo de 3 veículos cadastrados.',
      });
    });

    it('should block a repeated license plate without calling the Supabase', async () => {
      setup('user-demo-1');
      await loadWith([vehicleOf('user-demo-1', 'v1', 'ABC1234')]);

      let error: unknown;
      service
        .createVehicle({ licensePlate: 'abc-1234', color: 'Preto', passengerCapacity: 3 })
        .subscribe({ error: (err: unknown) => (error = err) });

      database.expectNone('vehicles');
      expect(database.from).toHaveBeenCalledTimes(1);
      expect(error).toEqual({
        code: 'DUPLICATE_LICENSE_PLATE',
        message: 'Esta placa já está cadastrada nos seus veículos.',
      });
      expect(service.vehicleCount()).toBe(1);
    });
  });

  describe('exclusão (CA1)', () => {
    const vehicleA = vehicleOf('user-demo-1', 'vehicle-1', 'ABC1234');
    const futureDate = new Date(Date.now() + 86_400_000).toISOString();
    const pastDate = new Date(Date.now() - 86_400_000).toISOString();

    it('should delete the vehicle in the Supabase when there is no active future trip, and free the limit', async () => {
      setup('user-demo-1');
      await loadWith([vehicleA]);

      let completed = false;
      service.removeVehicle('vehicle-1').subscribe(() => (completed = true));

      httpMock.expectOne('http://localhost:3000/trips?vehicleId=vehicle-1').flush([
        { id: 't1', vehicleId: 'vehicle-1', departureAt: futureDate, status: 'cancelled' },
        { id: 't2', vehicleId: 'vehicle-1', departureAt: futureDate, status: 'completed' },
        { id: 't3', vehicleId: 'vehicle-1', departureAt: pastDate, status: 'scheduled' },
      ]);
      const deletion = database.expectOne('vehicles', 'delete');
      expect(deletion.filters).toEqual([{ column: 'id', value: 'vehicle-1' }]);
      expect(deletion.columns).toBe('id');
      deletion.respond([{ id: 'vehicle-1' }]);
      await settle();

      expect(completed).toBe(true);
      expect(service.vehicles()).toEqual([]);
      expect(service.hasReachedLimit()).toBe(false);
    });

    it('should refuse removal without calling the Supabase when an active future trip is linked', async () => {
      setup('user-demo-1');
      await loadWith([vehicleA]);

      let error: { code: string; message: string } | undefined;
      service.removeVehicle('vehicle-1').subscribe({ error: (err) => (error = err) });
      httpMock
        .expectOne('http://localhost:3000/trips?vehicleId=vehicle-1')
        .flush([
          { id: 't1', vehicleId: 'vehicle-1', departureAt: futureDate, status: 'scheduled' },
        ]);

      database.expectNone('vehicles');
      expect(error?.code).toBe('VEHICLE_HAS_ACTIVE_FUTURE_TRIPS');
      expect(error?.message).toBe(
        'Não é possível remover este veículo porque ele possui viagens futuras vinculadas. Troque o veículo dessas viagens ou cancele-as primeiro.',
      );
      expect(service.vehicles()).toEqual([vehicleA]);
    });

    it('should check the future trips at the configured API address', async () => {
      setup('user-demo-1', 'https://api.example.test');
      await loadWith([vehicleA]);

      service.removeVehicle('vehicle-1').subscribe({ error: () => undefined });
      httpMock.expectOne('https://api.example.test/trips?vehicleId=vehicle-1').flush([]);
      database.expectOne('vehicles', 'delete').respond([{ id: 'vehicle-1' }]);
      await settle();
    });
  });

  describe('falha de conexão (CA5)', () => {
    it('should stop loading and report NETWORK_ERROR when the list answers with an error', async () => {
      setup('user-demo-1');
      service.vehicles();
      TestBed.tick();
      expectListOf(database, 'auth-user-demo-1').fail();
      await settle();

      expect(service.isLoading()).toBe(false);
      expect(service.error()).toEqual({ code: 'NETWORK_ERROR', message: SERVER_UNAVAILABLE });
      expect(service.vehicles()).toEqual([]);
    });

    it('should stop loading and report NETWORK_ERROR when the list request is rejected', async () => {
      setup('user-demo-1');
      service.vehicles();
      TestBed.tick();
      expectListOf(database, 'auth-user-demo-1').reject();
      await settle();

      expect(service.isLoading()).toBe(false);
      expect(service.error()).toEqual({ code: 'NETWORK_ERROR', message: SERVER_UNAVAILABLE });
    });

    it('should load again after a failure when asked to reload', async () => {
      setup('user-demo-1');
      service.vehicles();
      TestBed.tick();
      expectListOf(database, 'auth-user-demo-1').fail();
      await settle();

      service.reload();
      TestBed.tick();
      expectListOf(database, 'auth-user-demo-1').respond([row(vehicleOf('user-demo-1', 'v1'))]);
      await settle();

      expect(service.error()).toBeNull();
      expect(service.vehicles()).toEqual([vehicleOf('user-demo-1', 'v1')]);
    });

    it('should report NETWORK_ERROR and keep the list when the insert answers with an error', async () => {
      setup('user-demo-1');
      await loadWith([]);

      let error: unknown;
      service
        .createVehicle({ licensePlate: 'ABC1D23', color: 'Azul', passengerCapacity: 4 })
        .subscribe({ error: (err: unknown) => (error = err) });
      database.expectOne('vehicles', 'insert').fail();
      await settle();

      expect(error).toEqual({ code: 'NETWORK_ERROR', message: SERVER_UNAVAILABLE });
      expect(service.vehicleCount()).toBe(0);
    });

    it('should report NETWORK_ERROR when the insert request is rejected', async () => {
      setup('user-demo-1');
      await loadWith([]);

      let error: unknown;
      service
        .createVehicle({ licensePlate: 'ABC1D23', color: 'Azul', passengerCapacity: 4 })
        .subscribe({ error: (err: unknown) => (error = err) });
      database.expectOne('vehicles', 'insert').reject();
      await settle();

      expect(error).toEqual({ code: 'NETWORK_ERROR', message: SERVER_UNAVAILABLE });
    });

    it('should keep the vehicle and report NETWORK_ERROR when the delete answers with an error', async () => {
      setup('user-demo-1');
      const vehicleA = vehicleOf('user-demo-1', 'vehicle-1');
      await loadWith([vehicleA]);

      let error: unknown;
      service.removeVehicle('vehicle-1').subscribe({ error: (err: unknown) => (error = err) });
      httpMock.expectOne('http://localhost:3000/trips?vehicleId=vehicle-1').flush([]);
      database.expectOne('vehicles', 'delete').fail();
      await settle();

      expect(error).toEqual({ code: 'NETWORK_ERROR', message: SERVER_UNAVAILABLE });
      expect(service.vehicles()).toEqual([vehicleA]);
    });

    it('should keep the vehicle and report NETWORK_ERROR when the database deletes no row (RLS refusal)', async () => {
      setup('user-demo-1');
      const vehicleA = vehicleOf('user-demo-1', 'vehicle-1');
      await loadWith([vehicleA]);

      let error: unknown;
      let completed = false;
      service.removeVehicle('vehicle-1').subscribe({
        next: () => (completed = true),
        error: (err: unknown) => (error = err),
      });
      httpMock.expectOne('http://localhost:3000/trips?vehicleId=vehicle-1').flush([]);
      database.expectOne('vehicles', 'delete').respond([]);
      await settle();

      expect(completed).toBe(false);
      expect(error).toEqual({ code: 'NETWORK_ERROR', message: SERVER_UNAVAILABLE });
      expect(service.vehicles()).toEqual([vehicleA]);
    });

    it('should keep the vehicle and report NETWORK_ERROR when the delete request is rejected', async () => {
      setup('user-demo-1');
      const vehicleA = vehicleOf('user-demo-1', 'vehicle-1');
      await loadWith([vehicleA]);

      let error: unknown;
      service.removeVehicle('vehicle-1').subscribe({ error: (err: unknown) => (error = err) });
      httpMock.expectOne('http://localhost:3000/trips?vehicleId=vehicle-1').flush([]);
      database.expectOne('vehicles', 'delete').reject();
      await settle();

      expect(error).toEqual({ code: 'NETWORK_ERROR', message: SERVER_UNAVAILABLE });
      expect(service.vehicles()).toEqual([vehicleA]);
    });

    it('should keep the vehicle and report NETWORK_ERROR when the trips query fails, without calling the Supabase', async () => {
      setup('user-demo-1');
      const vehicleA = vehicleOf('user-demo-1', 'vehicle-1');
      await loadWith([vehicleA]);

      let error: unknown;
      service.removeVehicle('vehicle-1').subscribe({ error: (err: unknown) => (error = err) });
      httpMock
        .expectOne('http://localhost:3000/trips?vehicleId=vehicle-1')
        .error(new ProgressEvent('error'));

      database.expectNone('vehicles');
      expect(error).toEqual({ code: 'NETWORK_ERROR', message: SERVER_UNAVAILABLE });
      expect(service.vehicles()).toEqual([vehicleA]);
    });
  });

  describe('edição (#41)', () => {
    it('should update only color and capacity of the vehicle by id in the Supabase and replace it in the list (CA1)', async () => {
      setup('user-demo-1');
      const vehicleA = vehicleOf('user-demo-1', 'vehicle-1', 'AAA1111');
      const vehicleB = vehicleOf('user-demo-1', 'vehicle-2', 'BBB2222');
      await loadWith([vehicleA, vehicleB]);

      let updated: Vehicle | undefined;
      service
        .updateVehicle('vehicle-1', { color: '  Prata  ', passengerCapacity: 2 })
        .subscribe((vehicle) => (updated = vehicle));

      const update = database.expectOne('vehicles', 'update');
      expect(update.values).toEqual({ color: 'Prata', passenger_capacity: 2 });
      expect(update.filters).toEqual([{ column: 'id', value: 'vehicle-1' }]);
      expect(update.columns).toBe(VEHICLE_COLUMNS);
      expect(update.single).toBe(true);
      const saved = { ...vehicleA, color: 'Prata', passengerCapacity: 2 };
      update.respond(row(saved));
      await settle();

      expect(updated).toEqual(saved);
      expect(service.vehicles()).toEqual([saved, vehicleB]);
    });

    it('should keep the vehicle and report NETWORK_ERROR when the update answers with an error (CA4)', async () => {
      setup('user-demo-1');
      const vehicleA = vehicleOf('user-demo-1', 'vehicle-1');
      await loadWith([vehicleA]);

      let error: unknown;
      service
        .updateVehicle('vehicle-1', { color: 'Prata', passengerCapacity: 2 })
        .subscribe({ error: (err: unknown) => (error = err) });
      database.expectOne('vehicles', 'update').fail();
      await settle();

      expect(error).toEqual({ code: 'NETWORK_ERROR', message: SERVER_UNAVAILABLE });
      expect(service.vehicles()).toEqual([vehicleA]);
    });

    it('should keep the vehicle and report NETWORK_ERROR when the update returns no row (CA4)', async () => {
      setup('user-demo-1');
      const vehicleA = vehicleOf('user-demo-1', 'vehicle-1');
      await loadWith([vehicleA]);

      let error: unknown;
      let completed = false;
      service.updateVehicle('vehicle-1', { color: 'Prata', passengerCapacity: 2 }).subscribe({
        next: () => (completed = true),
        error: (err: unknown) => (error = err),
      });
      database.expectOne('vehicles', 'update').respond(null);
      await settle();

      expect(completed).toBe(false);
      expect(error).toEqual({ code: 'NETWORK_ERROR', message: SERVER_UNAVAILABLE });
      expect(service.vehicles()).toEqual([vehicleA]);
    });

    it('should keep the vehicle and report NETWORK_ERROR when the update request is rejected (CA4)', async () => {
      setup('user-demo-1');
      const vehicleA = vehicleOf('user-demo-1', 'vehicle-1');
      await loadWith([vehicleA]);

      let error: unknown;
      service
        .updateVehicle('vehicle-1', { color: 'Prata', passengerCapacity: 2 })
        .subscribe({ error: (err: unknown) => (error = err) });
      database.expectOne('vehicles', 'update').reject();
      await settle();

      expect(error).toEqual({ code: 'NETWORK_ERROR', message: SERVER_UNAVAILABLE });
      expect(service.vehicles()).toEqual([vehicleA]);
    });
  });
});
