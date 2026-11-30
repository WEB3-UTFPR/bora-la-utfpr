import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { VehicleService } from './vehicle.service';
import { Vehicle } from './vehicle.model';

describe('VehicleService', () => {
  let service: VehicleService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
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
