import { Component, effect, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { AuthService } from '../../../core/auth/auth';
import { AuthError } from '../../../core/auth/auth.model';
import { AccountPermissions } from '../components/account-permissions/account-permissions';
import { DemoMailbox } from '../components/demo-mailbox/demo-mailbox';

export interface SignUpForm {
  firstName: FormControl<string>;
  lastName: FormControl<string>;
  email: FormControl<string>;
  password: FormControl<string>;
  confirmPassword: FormControl<string>;
}

export function passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;

  if (password && confirmPassword && password !== confirmPassword) {
    return { passwordMismatch: true };
  }
  return null;
}

export function trimmedEmailValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return value.length > 0 ? { required: true } : null;
  }

  return Validators.email(new FormControl(trimmed));
}

@Component({
  selector: 'app-sign-up',
  imports: [ReactiveFormsModule, DemoMailbox, AccountPermissions],
  templateUrl: './sign-up.html',
  styleUrl: './sign-up.css',
})
export class SignUp {
  private readonly authService = inject(AuthService);

  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly unknownOutcomeMessage = signal<string | null>(null);

  constructor() {
    effect(() => {
      if (this.authService.lastDeliveryStatus() === 'delivered') {
        this.errorMessage.set(null);
      }
    });
  }

  readonly form = new FormGroup<SignUpForm>(
    {
      firstName: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      lastName: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      email: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, trimmedEmailValidator],
      }),
      password: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.minLength(8)],
      }),
      confirmPassword: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),
    },
    { validators: [passwordMatchValidator] },
  );

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.isLoading()) {
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.unknownOutcomeMessage.set(null);

    const { firstName, lastName, email, password } = this.form.getRawValue();

    this.authService.signUp({ firstName, lastName, email, password }).subscribe({
      next: () => {
        this.isLoading.set(false);
      },
      error: (error: AuthError) => {
        this.isLoading.set(false);
        if (error?.code === 'UNKNOWN_OUTCOME') {
          this.unknownOutcomeMessage.set(
            error.message ||
              'Não foi possível confirmar se o cadastro foi concluído. Tente novamente.',
          );
          return;
        }

        this.errorMessage.set(
          error?.message || 'Ocorreu uma falha ao enviar o cadastro. Tente novamente.',
        );
        // O formulário NÃO é resetado: campos permanecem preservados (CA13)
      },
    });
  }
}
