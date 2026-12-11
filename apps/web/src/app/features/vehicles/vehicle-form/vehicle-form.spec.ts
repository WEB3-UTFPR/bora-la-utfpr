import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { VehicleForm } from './vehicle-form';
import { CreateVehicleInput, Vehicle } from '../../../core/vehicles/vehicle.model';

describe('VehicleForm', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VehicleForm],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should keep submit button disabled initially and show required field messages when touched or submitted empty (CA7)', () => {
    const fixture = TestBed.createComponent(VehicleForm);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const submitButton = compiled.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitButton).toBeTruthy();
    expect(submitButton.disabled).toBe(true);

    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(compiled.textContent).toContain('Informe a placa do veículo.');
    expect(compiled.textContent).toContain('Informe a cor do veículo.');
    expect(compiled.textContent).toContain('Informe a capacidade de passageiros.');
    expect(submitButton.disabled).toBe(true);
  });

  it('should validate whitespace-only licensePlate and color as empty fields (CA7)', () => {
    const fixture = TestBed.createComponent(VehicleForm);
    fixture.detectChanges();

    const form = fixture.componentInstance.vehicleForm;
    form.controls.licensePlate.setValue('   ');
    form.controls.licensePlate.markAsTouched();
    form.controls.color.setValue('   ');
    form.controls.color.markAsTouched();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Informe a placa do veículo.');
    expect(compiled.textContent).toContain('Informe a cor do veículo.');
  });

  it('should display format error when licensePlate is outside Brazilian or Mercosul standard (CA7)', () => {
    const fixture = TestBed.createComponent(VehicleForm);
    fixture.detectChanges();

    const form = fixture.componentInstance.vehicleForm;
    form.controls.licensePlate.setValue('AB12345');
    form.controls.licensePlate.markAsTouched();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain(
      'Informe uma placa válida no padrão brasileiro ou Mercosul (ex.: ABC1D23).',
    );

    const submitButton = compiled.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitButton.disabled).toBe(true);
  });

  it('should accept both old Brazilian (AAA-1234) and Mercosul (AAA1A23) license plates after normalization (CA7)', () => {
    const fixture = TestBed.createComponent(VehicleForm);
    fixture.detectChanges();

    const form = fixture.componentInstance.vehicleForm;
    form.controls.licensePlate.setValue('abc-1234');
    form.controls.licensePlate.markAsTouched();
    fixture.detectChanges();
    expect(form.controls.licensePlate.valid).toBe(true);

    form.controls.licensePlate.setValue('abc 1d23');
    fixture.detectChanges();
    expect(form.controls.licensePlate.valid).toBe(true);
  });

  it('should display length error when color has fewer than 3 useful characters (CA7)', () => {
    const fixture = TestBed.createComponent(VehicleForm);
    fixture.detectChanges();

    const form = fixture.componentInstance.vehicleForm;
    form.controls.color.setValue(' Az ');
    form.controls.color.markAsTouched();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('A cor deve ter pelo menos 3 caracteres.');

    const submitButton = compiled.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitButton.disabled).toBe(true);
  });

  it('should display range/integer error when passengerCapacity is non-integer, less than 1 or greater than 6 (CA7)', () => {
    const fixture = TestBed.createComponent(VehicleForm);
    fixture.detectChanges();

    const form = fixture.componentInstance.vehicleForm;
    const compiled = fixture.nativeElement as HTMLElement;

    form.controls.passengerCapacity.setValue('0');
    form.controls.passengerCapacity.markAsTouched();
    fixture.detectChanges();
    expect(compiled.textContent).toContain(
      'A capacidade deve ser um número inteiro entre 1 e 6 passageiros.',
    );

    form.controls.passengerCapacity.setValue('7');
    fixture.detectChanges();
    expect(compiled.textContent).toContain(
      'A capacidade deve ser um número inteiro entre 1 e 6 passageiros.',
    );

    form.controls.passengerCapacity.setValue('2.5');
    fixture.detectChanges();
    expect(compiled.textContent).toContain(
      'A capacidade deve ser um número inteiro entre 1 e 6 passageiros.',
    );
  });

  it('should enable submit button and emit normalized payload when all fields become valid (CA7)', () => {
    const fixture = TestBed.createComponent(VehicleForm);
    fixture.detectChanges();

    const emittedPayloads: CreateVehicleInput[] = [];
    fixture.componentInstance.saveVehicle.subscribe((payload: CreateVehicleInput) => {
      emittedPayloads.push(payload);
    });

    const form = fixture.componentInstance.vehicleForm;
    form.controls.licensePlate.setValue('abc-1d23');
    form.controls.color.setValue('  Prata  ');
    form.controls.passengerCapacity.setValue('4');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const submitButton = compiled.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitButton.disabled).toBe(false);

    fixture.componentInstance.onSubmit();
    expect(emittedPayloads).toEqual([
      {
        licensePlate: 'ABC1D23',
        color: 'Prata',
        passengerCapacity: 4,
      },
    ]);
  });

  it('should discard partial form data and not trigger any POST request when cancelling or abandoning the form (CA8)', async () => {
    const fixture = TestBed.createComponent(VehicleForm);
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();

    let cancelCount = 0;
    fixture.componentInstance.cancelForm.subscribe(() => {
      cancelCount += 1;
    });

    const form = fixture.componentInstance.vehicleForm;
    form.controls.licensePlate.setValue('ABC1D23');
    form.controls.color.setValue('Azul');
    form.controls.passengerCapacity.setValue('4');
    fixture.detectChanges();

    fixture.componentInstance.onCancel();
    fixture.detectChanges();

    expect(cancelCount).toBe(1);
    expect(navigateSpy).toHaveBeenCalledWith('/vehicles');
    const postRequests = httpMock.match((req) => req.method === 'POST');
    expect(postRequests.length).toBe(0);
  });

  it('should disable submit button when isSubmitting is true and display externalError preserving form values (CA9)', () => {
    const fixture = TestBed.createComponent(VehicleForm);
    fixture.detectChanges();

    const form = fixture.componentInstance.vehicleForm;
    form.controls.licensePlate.setValue('ABC1D23');
    form.controls.color.setValue('Azul');
    form.controls.passengerCapacity.setValue('4');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const submitButton = compiled.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitButton.disabled).toBe(false);

    fixture.componentRef.setInput('isSubmitting', true);
    fixture.detectChanges();
    expect(submitButton.disabled).toBe(true);

    fixture.componentRef.setInput('isSubmitting', false);
    fixture.componentRef.setInput(
      'externalError',
      'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
    );
    fixture.detectChanges();

    expect(submitButton.disabled).toBe(false);
    expect(compiled.textContent).toContain(
      'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
    );
    expect(form.getRawValue()).toEqual({
      licensePlate: 'ABC1D23',
      color: 'Azul',
      passengerCapacity: '4',
    });
  });
});

describe('VehicleForm in edit mode (US04 CA8)', () => {
  const vehicle: Vehicle = {
    id: 'vehicle-1',
    userId: 'user-demo-1',
    licensePlate: 'ABC1D23',
    color: 'Prata',
    passengerCapacity: 4,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VehicleForm],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  function setup() {
    const fixture = TestBed.createComponent(VehicleForm);
    fixture.componentRef.setInput('vehicle', vehicle);
    fixture.detectChanges();
    return { fixture, compiled: fixture.nativeElement as HTMLElement };
  }

  it('should show the current values, keep the plate disabled and label the save as "Salvar alterações" (CA3)', () => {
    const { fixture, compiled } = setup();

    const form = fixture.componentInstance.vehicleForm;
    expect(form.getRawValue()).toEqual({
      licensePlate: 'ABC1D23',
      color: 'Prata',
      passengerCapacity: '4',
    });
    expect((compiled.querySelector('#licensePlate') as HTMLInputElement).disabled).toBe(true);
    expect(compiled.textContent).toContain('Editar veículo');
    expect(compiled.textContent).toContain('Salvar alterações');
    const submitButton = compiled.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitButton.disabled).toBe(false);
  });

  it('should disable saving and tell what to fix when color is empty or capacity invalid (CA2)', () => {
    const { fixture, compiled } = setup();
    const form = fixture.componentInstance.vehicleForm;
    const submitButton = compiled.querySelector('button[type="submit"]') as HTMLButtonElement;

    form.controls.color.setValue('');
    form.controls.color.markAsTouched();
    fixture.detectChanges();
    expect(submitButton.disabled).toBe(true);
    expect(compiled.textContent).toContain('Informe a cor do veículo.');

    form.controls.color.setValue('Azul');
    form.controls.passengerCapacity.setValue('2.5');
    form.controls.passengerCapacity.markAsTouched();
    fixture.detectChanges();
    expect(submitButton.disabled).toBe(true);
    expect(compiled.textContent).toContain(
      'A capacidade deve ser um número inteiro entre 1 e 6 passageiros.',
    );
  });

  it('should emit the edited color and capacity keeping the original plate (CA1)', () => {
    const { fixture } = setup();
    const emitted: CreateVehicleInput[] = [];
    fixture.componentInstance.saveVehicle.subscribe((payload) => emitted.push(payload));

    const form = fixture.componentInstance.vehicleForm;
    form.controls.color.setValue(' Azul ');
    form.controls.passengerCapacity.setValue('2');
    fixture.componentInstance.onSubmit();

    expect(emitted).toEqual([{ licensePlate: 'ABC1D23', color: 'Azul', passengerCapacity: 2 }]);
  });
});
