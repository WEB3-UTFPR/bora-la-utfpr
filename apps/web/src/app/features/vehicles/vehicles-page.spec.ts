import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { VehiclesPage } from './vehicles-page';
import { Vehicle } from '../../core/vehicles/vehicle.model';

describe('VehiclesPage', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VehiclesPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should display empty state orientation when the user has no registered vehicles (CA4)', async () => {
    const fixture = TestBed.createComponent(VehiclesPage);
    const req = httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1');
    req.flush([]);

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

    const req = httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1');
    req.flush(mockVehicles);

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
});

