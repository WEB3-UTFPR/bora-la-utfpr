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
});

