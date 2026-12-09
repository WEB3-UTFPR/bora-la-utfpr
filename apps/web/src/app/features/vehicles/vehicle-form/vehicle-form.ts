import { computed, Component, effect, inject, input, output, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
} from '@angular/forms';
import { Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { startWith } from 'rxjs';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { CreateVehicleInput, Vehicle } from '../../../core/vehicles/vehicle.model';

export const LICENSE_PLATE_REQUIRED_MESSAGE = 'Informe a placa do veículo.';
export const LICENSE_PLATE_FORMAT_MESSAGE =
  'Informe uma placa válida no padrão brasileiro ou Mercosul (ex.: ABC1D23).';
export const COLOR_REQUIRED_MESSAGE = 'Informe a cor do veículo.';
export const COLOR_MIN_LENGTH_MESSAGE = 'A cor deve ter pelo menos 3 caracteres.';
export const CAPACITY_REQUIRED_MESSAGE = 'Informe a capacidade de passageiros.';
export const CAPACITY_RANGE_MESSAGE =
  'A capacidade deve ser um número inteiro entre 1 e 6 passageiros.';

const BRAZILIAN_OR_MERCOSUL_PLATE_REGEX = /^[A-Z]{3}\d[A-Z\d]\d{2}$/;

export function normalizeLicensePlateInput(value: string): string {
  return value.replace(/[\s-]/g, '').toUpperCase();
}

function validateLicensePlate(control: AbstractControl<string>): ValidationErrors | null {
  const raw = (control.value ?? '').trim();
  if (raw.length === 0) {
    return { required: true };
  }

  const normalized = normalizeLicensePlateInput(raw);
  if (!BRAZILIAN_OR_MERCOSUL_PLATE_REGEX.test(normalized)) {
    return { invalidPlateFormat: true };
  }

  return null;
}

function validateColor(control: AbstractControl<string>): ValidationErrors | null {
  const trimmed = (control.value ?? '').trim();
  if (trimmed.length === 0) {
    return { required: true };
  }

  if (trimmed.length < 3) {
    return { minLengthUseful: true };
  }

  return null;
}

function validatePassengerCapacity(control: AbstractControl<string>): ValidationErrors | null {
  const raw = String(control.value ?? '').trim();
  if (raw.length === 0) {
    return { required: true };
  }

  const numericValue = Number(raw);
  if (
    !Number.isFinite(numericValue) ||
    !Number.isInteger(numericValue) ||
    numericValue < 1 ||
    numericValue > 6
  ) {
    return { invalidCapacityRange: true };
  }

  return null;
}

export interface VehicleFormGroup {
  licensePlate: FormControl<string>;
  color: FormControl<string>;
  passengerCapacity: FormControl<string>;
}

@Component({
  selector: 'app-vehicle-form',
  imports: [ReactiveFormsModule, Button, InputText, Message],
  templateUrl: './vehicle-form.html',
})
export class VehicleForm {
  private readonly router = inject(Router);

  readonly isSubmitting = input<boolean>(false);
  readonly externalError = input<string | null>(null);
  /** Veículo em edição (US04 CA8): preenche o formulário e trava a placa. */
  readonly vehicle = input<Vehicle | null>(null);
  readonly isEditing = computed<boolean>(() => this.vehicle() !== null);

  readonly saveVehicle = output<CreateVehicleInput>();
  readonly cancelForm = output<void>();

  readonly vehicleForm = new FormGroup<VehicleFormGroup>({
    licensePlate: new FormControl<string>('', {
      nonNullable: true,
      validators: [validateLicensePlate],
    }),
    color: new FormControl<string>('', {
      nonNullable: true,
      validators: [validateColor],
    }),
    passengerCapacity: new FormControl<string>('', {
      nonNullable: true,
      validators: [validatePassengerCapacity],
    }),
  });

  private readonly interactionVersion = signal<number>(0);

  constructor() {
    effect(() => {
      const vehicle = this.vehicle();
      if (vehicle === null) {
        return;
      }
      this.vehicleForm.setValue({
        licensePlate: vehicle.licensePlate,
        color: vehicle.color,
        passengerCapacity: String(vehicle.passengerCapacity),
      });
      this.vehicleForm.controls.licensePlate.disable();
    });
  }

  private readonly formEvents = toSignal(this.vehicleForm.events.pipe(startWith(null)), {
    initialValue: null,
  });

  readonly isFormValid = computed<boolean>(() => {
    this.formEvents();
    this.interactionVersion();
    return this.vehicleForm.valid;
  });

  readonly isSubmitDisabled = computed<boolean>(() => !this.isFormValid() || this.isSubmitting());

  readonly licensePlateError = computed<string | null>(() => {
    this.formEvents();
    this.interactionVersion();
    const control = this.vehicleForm.controls.licensePlate;
    if (!control.touched && !control.dirty) {
      return null;
    }
    if (control.hasError('required')) {
      return LICENSE_PLATE_REQUIRED_MESSAGE;
    }
    if (control.hasError('invalidPlateFormat')) {
      return LICENSE_PLATE_FORMAT_MESSAGE;
    }
    return null;
  });

  readonly colorError = computed<string | null>(() => {
    this.formEvents();
    this.interactionVersion();
    const control = this.vehicleForm.controls.color;
    if (!control.touched && !control.dirty) {
      return null;
    }
    if (control.hasError('required')) {
      return COLOR_REQUIRED_MESSAGE;
    }
    if (control.hasError('minLengthUseful')) {
      return COLOR_MIN_LENGTH_MESSAGE;
    }
    return null;
  });

  readonly passengerCapacityError = computed<string | null>(() => {
    this.formEvents();
    this.interactionVersion();
    const control = this.vehicleForm.controls.passengerCapacity;
    if (!control.touched && !control.dirty) {
      return null;
    }
    if (control.hasError('required')) {
      return CAPACITY_REQUIRED_MESSAGE;
    }
    if (control.hasError('invalidCapacityRange')) {
      return CAPACITY_RANGE_MESSAGE;
    }
    return null;
  });

  onFieldBlur(): void {
    this.interactionVersion.update((v) => v + 1);
  }

  onSubmit(): void {
    this.vehicleForm.markAllAsTouched();
    this.interactionVersion.update((v) => v + 1);

    if (this.vehicleForm.invalid || this.isSubmitting()) {
      return;
    }

    const rawValues = this.vehicleForm.getRawValue();
    this.saveVehicle.emit({
      licensePlate: normalizeLicensePlateInput(String(rawValues.licensePlate ?? '').trim()),
      color: String(rawValues.color ?? '').trim(),
      passengerCapacity: Number(String(rawValues.passengerCapacity ?? '').trim()),
    });
  }

  onCancel(): void {
    this.vehicleForm.reset({
      licensePlate: '',
      color: '',
      passengerCapacity: '',
    });
    this.interactionVersion.update((v) => v + 1);
    this.cancelForm.emit();
    void this.router.navigateByUrl('/vehicles');
  }
}
