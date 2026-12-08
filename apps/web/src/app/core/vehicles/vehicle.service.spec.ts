import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { VehicleService } from './vehicle.service';
import { Vehicle } from './vehicle.model';
import { API_BASE_URL } from '../api/api-base-url';
import { signal } from '@angular/core';
import { AuthService } from '../auth/auth';
import { User } from '../auth/auth.model';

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

describe('VehicleService', () => {
  let service: VehicleService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        fakeSession('user-demo-1').provider,
      ],
    });

    service = TestBed.inject(VehicleService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should load exclusively the vehicles belonging to the active user (CA3) and derive driver eligibility', () => {
    const mockVehicles: Vehicle[] = [
      {
        id: 'vehicle-1',
        userId: 'user-demo-1',
        licensePlate: 'ABC1D23',
        color: 'Prata',
        passengerCapacity: 4,
      },
      {
        id: 'vehicle-other',
        userId: 'user-other-2',
        licensePlate: 'ZZZ9999',
        color: 'Vermelho',
        passengerCapacity: 3,
      },
    ];

    const req = httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1');
    expect(req.request.method).toBe('GET');
    req.flush(mockVehicles);

    expect(service.vehicles()).toEqual([
      {
        id: 'vehicle-1',
        userId: 'user-demo-1',
        licensePlate: 'ABC1D23',
        color: 'Prata',
        passengerCapacity: 4,
      },
    ]);
    expect(service.vehicleCount()).toBe(1);
    expect(service.hasVehicles()).toBe(true);
    expect(service.canOfferTrips()).toBe(true);
    expect(service.hasReachedLimit()).toBe(false);
  });

  it('should indicate no driver eligibility when active user has no registered vehicles (CA4)', () => {
    const req = httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1');
    expect(req.request.method).toBe('GET');
    req.flush([]);

    expect(service.vehicles()).toEqual([]);
    expect(service.vehicleCount()).toBe(0);
    expect(service.hasVehicles()).toBe(false);
    expect(service.canOfferTrips()).toBe(false);
    expect(service.hasReachedLimit()).toBe(false);
  });

  it('should normalize license plate to uppercase without hyphen, persist via POST /vehicles and enable driver account (CA1)', () => {
    const initialReq = httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1');
    initialReq.flush([]);
    expect(service.canOfferTrips()).toBe(false);

    let createdResult: Vehicle | undefined;
    service
      .createVehicle({
        licensePlate: 'abc-1234',
        color: '  Prata  ',
        passengerCapacity: 4,
      })
      .subscribe((vehicle: Vehicle) => {
        createdResult = vehicle;
      });

    const postReq = httpMock.expectOne('http://localhost:3000/vehicles');
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({
      userId: 'user-demo-1',
      licensePlate: 'ABC1234',
      color: 'Prata',
      passengerCapacity: 4,
    });

    const savedVehicle: Vehicle = {
      id: 'vehicle-new-1',
      userId: 'user-demo-1',
      licensePlate: 'ABC1234',
      color: 'Prata',
      passengerCapacity: 4,
    };
    postReq.flush(savedVehicle);

    expect(createdResult).toEqual(savedVehicle);
    expect(service.vehicles()).toEqual([savedVehicle]);
    expect(service.vehicleCount()).toBe(1);
    expect(service.hasVehicles()).toBe(true);
    expect(service.canOfferTrips()).toBe(true);
  });

  it('should prevent POST /vehicles and return VEHICLE_LIMIT_REACHED error when user already has 3 vehicles (CA2)', () => {
    const initialReq = httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1');
    initialReq.flush([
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
    expect(service.hasReachedLimit()).toBe(true);

    let capturedError: unknown;
    service
      .createVehicle({
        licensePlate: 'DDD4444',
        color: 'Azul',
        passengerCapacity: 4,
      })
      .subscribe({
        error: (err: unknown) => {
          capturedError = err;
        },
      });

    const postRequests = httpMock.match('http://localhost:3000/vehicles');
    expect(postRequests.length).toBe(0);
    expect(capturedError).toEqual({
      code: 'VEHICLE_LIMIT_REACHED',
      message: 'Você já atingiu o limite máximo de 3 veículos cadastrados.',
    });
    expect(service.vehicleCount()).toBe(3);
  });

  it('should prevent POST /vehicles and return DUPLICATE_LICENSE_PLATE error when normalized plate already exists for the user (CA2)', () => {
    const initialReq = httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1');
    initialReq.flush([
      {
        id: 'v1',
        userId: 'user-demo-1',
        licensePlate: 'ABC1234',
        color: 'Branco',
        passengerCapacity: 4,
      },
    ]);
    expect(service.vehicleCount()).toBe(1);

    let capturedError: unknown;
    service
      .createVehicle({
        licensePlate: 'abc-1234',
        color: 'Preto',
        passengerCapacity: 3,
      })
      .subscribe({
        error: (err: unknown) => {
          capturedError = err;
        },
      });

    const postRequests = httpMock.match('http://localhost:3000/vehicles');
    expect(postRequests.length).toBe(0);
    expect(capturedError).toEqual({
      code: 'DUPLICATE_LICENSE_PLATE',
      message: 'Esta placa já está cadastrada nos seus veículos.',
    });
    expect(service.vehicleCount()).toBe(1);
  });

  it('should normalize network error when POST /vehicles fails due to server unavailability (CA9)', () => {
    const initialReq = httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1');
    initialReq.flush([]);
    expect(service.vehicleCount()).toBe(0);

    let capturedError: unknown;
    service
      .createVehicle({
        licensePlate: 'ABC1D23',
        color: 'Azul',
        passengerCapacity: 4,
      })
      .subscribe({
        error: (err: unknown) => {
          capturedError = err;
        },
      });

    const postReq = httpMock.expectOne('http://localhost:3000/vehicles');
    expect(postReq.request.method).toBe('POST');
    postReq.error(new ProgressEvent('error'));

    expect(capturedError).toEqual({
      code: 'NETWORK_ERROR',
      message: 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
    });
    expect(service.vehicleCount()).toBe(0);
  });
});

describe('VehicleService removal', () => {
  let service: VehicleService;
  let httpMock: HttpTestingController;
  const vehicleA: Vehicle = {
    id: 'vehicle-1',
    userId: 'user-demo-1',
    licensePlate: 'ABC1234',
    color: 'Prata',
    passengerCapacity: 4,
  };
  const futureDate = new Date(Date.now() + 86_400_000).toISOString();
  const pastDate = new Date(Date.now() - 86_400_000).toISOString();

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        fakeSession('user-demo-1').provider,
      ],
    });
    service = TestBed.inject(VehicleService);
    httpMock = TestBed.inject(HttpTestingController);
    httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1').flush([vehicleA]);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should DELETE the vehicle with no active future trips, remove it from the list and free the limit (CA5)', () => {
    let completed = false;
    service.removeVehicle('vehicle-1').subscribe(() => (completed = true));

    const tripsReq = httpMock.expectOne('http://localhost:3000/trips?vehicleId=vehicle-1');
    expect(tripsReq.request.method).toBe('GET');
    tripsReq.flush([
      { id: 't1', vehicleId: 'vehicle-1', departureAt: futureDate, status: 'cancelled' },
      { id: 't2', vehicleId: 'vehicle-1', departureAt: futureDate, status: 'completed' },
      { id: 't3', vehicleId: 'vehicle-1', departureAt: pastDate, status: 'scheduled' },
    ]);

    const deleteReq = httpMock.expectOne('http://localhost:3000/vehicles/vehicle-1');
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush({});

    expect(completed).toBe(true);
    expect(service.vehicles()).toEqual([]);
    expect(service.hasReachedLimit()).toBe(false);
  });

  it('should refuse removal and not DELETE when an active future trip is linked (CA6)', () => {
    let error: { code: string; message: string } | undefined;
    service.removeVehicle('vehicle-1').subscribe({ error: (err) => (error = err) });

    httpMock
      .expectOne('http://localhost:3000/trips?vehicleId=vehicle-1')
      .flush([{ id: 't1', vehicleId: 'vehicle-1', departureAt: futureDate, status: 'scheduled' }]);

    httpMock.expectNone('http://localhost:3000/vehicles/vehicle-1');
    expect(error?.code).toBe('VEHICLE_HAS_ACTIVE_FUTURE_TRIPS');
    expect(error?.message).toBe(
      'Não é possível remover este veículo porque ele possui viagens futuras vinculadas. Troque o veículo dessas viagens ou cancele-as primeiro.',
    );
    expect(service.vehicles()).toEqual([vehicleA]);
  });

  it('should keep the vehicle and report server unavailable when the trips query fails (CA9)', () => {
    let error: { code: string; message: string } | undefined;
    service.removeVehicle('vehicle-1').subscribe({ error: (err) => (error = err) });

    httpMock
      .expectOne('http://localhost:3000/trips?vehicleId=vehicle-1')
      .error(new ProgressEvent('error'));

    expect(error?.code).toBe('NETWORK_ERROR');
    expect(error?.message).toBe(
      'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
    );
    expect(service.vehicles()).toEqual([vehicleA]);
  });

  it('should keep the vehicle and report server unavailable when DELETE fails (CA9)', () => {
    let error: { code: string; message: string } | undefined;
    service.removeVehicle('vehicle-1').subscribe({ error: (err) => (error = err) });

    httpMock.expectOne('http://localhost:3000/trips?vehicleId=vehicle-1').flush([]);
    httpMock
      .expectOne('http://localhost:3000/vehicles/vehicle-1')
      .error(new ProgressEvent('error'));

    expect(error?.code).toBe('NETWORK_ERROR');
    expect(service.vehicles()).toEqual([vehicleA]);
  });
});

describe('VehicleService API address', () => {
  it('should call the API at the configured base URL', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        fakeSession('user-demo-1').provider,
      ],
    });
    const service = TestBed.inject(VehicleService);
    const httpMock = TestBed.inject(HttpTestingController);

    service.vehicles();
    TestBed.tick();

    httpMock.expectOne('https://api.example.test/vehicles?userId=user-demo-1').flush([]);
    httpMock.verify();
  });
});

describe('VehicleService with the person of the session (US02 CA1)', () => {
  let httpMock: HttpTestingController;
  let session: ReturnType<typeof fakeSession>;

  function setup(userId: string | null): VehicleService {
    session = fakeSession(userId);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), session.provider],
    });
    httpMock = TestBed.inject(HttpTestingController);
    return TestBed.inject(VehicleService);
  }

  function vehicleOf(userId: string, id: string): Vehicle {
    return { id, userId, licensePlate: 'SES1A23', color: 'Azul', passengerCapacity: 3 };
  }

  afterEach(() => {
    httpMock.verify();
  });

  it('should list the vehicles of the signed-in profile, not of a fixed person', () => {
    const service = setup('user-session-7');
    service.vehicles();
    TestBed.tick();

    httpMock
      .expectOne('http://localhost:3000/vehicles?userId=user-session-7')
      .flush([vehicleOf('user-session-7', 'vehicle-7'), vehicleOf('user-demo-1', 'vehicle-1')]);

    expect(service.vehicles()).toEqual([vehicleOf('user-session-7', 'vehicle-7')]);
  });

  it('should register the vehicle for the signed-in profile', () => {
    const service = setup('user-session-7');
    service.vehicles();
    TestBed.tick();
    httpMock.expectOne('http://localhost:3000/vehicles?userId=user-session-7').flush([]);

    service
      .createVehicle({ licensePlate: 'SES1A23', color: 'Azul', passengerCapacity: 3 })
      .subscribe();

    const req = httpMock.expectOne('http://localhost:3000/vehicles');
    expect(req.request.body).toEqual({
      userId: 'user-session-7',
      licensePlate: 'SES1A23',
      color: 'Azul',
      passengerCapacity: 3,
    });
    req.flush({ ...req.request.body, id: 'vehicle-7' });
  });

  it('should follow the session: signing out empties the list and another person sees only their vehicles', () => {
    const service = setup('user-session-7');
    service.vehicles();
    TestBed.tick();
    httpMock
      .expectOne('http://localhost:3000/vehicles?userId=user-session-7')
      .flush([vehicleOf('user-session-7', 'vehicle-7')]);

    session.signOut();
    TestBed.tick();
    httpMock.expectNone((req) => req.url.startsWith('http://localhost:3000/vehicles'));
    expect(service.vehicles()).toEqual([]);
    expect(service.isLoading()).toBe(false);

    session.signInAs('user-session-8');
    TestBed.tick();
    expect(service.vehicles()).toEqual([]);
    httpMock
      .expectOne('http://localhost:3000/vehicles?userId=user-session-8')
      .flush([vehicleOf('user-session-8', 'vehicle-8')]);
    expect(service.vehicles()).toEqual([vehicleOf('user-session-8', 'vehicle-8')]);
  });

  it('should not load anything and refuse to register a vehicle without a session, with no fixed person as fallback', () => {
    const service = setup(null);
    service.vehicles();
    TestBed.tick();

    httpMock.expectNone((req) => req.url.startsWith('http://localhost:3000/vehicles'));
    expect(service.vehicles()).toEqual([]);
    expect(service.isLoading()).toBe(false);
    expect(service.error()).toBeNull();

    let error: unknown;
    service
      .createVehicle({ licensePlate: 'SES1A23', color: 'Azul', passengerCapacity: 3 })
      .subscribe({ error: (err: unknown) => (error = err) });

    httpMock.expectNone('http://localhost:3000/vehicles');
    expect(error).toBeInstanceOf(Error);
  });
});
