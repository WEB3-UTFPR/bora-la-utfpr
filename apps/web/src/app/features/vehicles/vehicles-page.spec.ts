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

  it('should submit a valid vehicle, persist via POST /vehicles with normalized plate, display it formatted by LicensePlatePipe and enable driver account (CA1)', async () => {
    const fixture = TestBed.createComponent(VehiclesPage);
    const initialReq = httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1');
    initialReq.flush([]);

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

    const postReq = httpMock.expectOne('http://localhost:3000/vehicles');
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({
      userId: 'user-demo-1',
      licensePlate: 'ABC1234',
      color: 'Azul',
      passengerCapacity: 4,
    });

    postReq.flush({
      id: 'vehicle-created-1',
      userId: 'user-demo-1',
      licensePlate: 'ABC1234',
      color: 'Azul',
      passengerCapacity: 4,
    });

    fixture.detectChanges();
    await fixture.whenStable();

    expect(compiled.textContent).toContain('ABC-1234');
    expect(compiled.textContent).toContain('Azul');
    expect(compiled.textContent).toContain('4 passageiros');
    expect(compiled.textContent).toContain('Habilitado como motorista para oferecer viagens');
  });

  it('should prevent POST /vehicles, display limit message and preserve form values when user already has 3 vehicles (CA2)', async () => {
    const fixture = TestBed.createComponent(VehiclesPage);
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

    const postRequests = httpMock.match('http://localhost:3000/vehicles');
    expect(postRequests.length).toBe(0);
    expect(compiled.textContent).toContain(
      'Você já atingiu o limite máximo de 3 veículos cadastrados.',
    );
    expect(plateInput.value).toBe('DDD4D44');
    expect(colorInput.value).toBe('Verde');
    expect(capacityInput.value).toBe('2');
  });

  it('should prevent POST /vehicles, display duplicate plate message and preserve form values when plate already exists (CA2)', async () => {
    const fixture = TestBed.createComponent(VehiclesPage);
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

    const postRequests = httpMock.match('http://localhost:3000/vehicles');
    expect(postRequests.length).toBe(0);
    expect(compiled.textContent).toContain('Esta placa já está cadastrada nos seus veículos.');
    expect(plateInput.value).toBe('abc-1234');
    expect(colorInput.value).toBe('Cinza');
    expect(capacityInput.value).toBe('3');
  });

  it('should disable submit button against double-click while submitting and preserve form values showing server unavailable message on network failure (CA9)', async () => {
    const fixture = TestBed.createComponent(VehiclesPage);
    const initialReq = httpMock.expectOne('http://localhost:3000/vehicles?userId=user-demo-1');
    initialReq.flush([]);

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

    const postReq = httpMock.expectOne('http://localhost:3000/vehicles');
    postReq.error(new ProgressEvent('error'));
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
