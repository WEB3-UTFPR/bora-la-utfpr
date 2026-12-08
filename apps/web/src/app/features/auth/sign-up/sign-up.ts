import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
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
  imports: [ReactiveFormsModule, RouterLink, DemoMailbox, AccountPermissions],
  templateUrl: './sign-up.html',
  styleUrl: './sign-up.css',
})
export class SignUp {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  /** Erro do e-mail vindo do serviço, como o e-mail já cadastrado (CA7). */
  readonly emailServerError = signal<string | null>(null);

  constructor() {
    // TODO #22: a caixa de demonstração da confirmação simulada (US01) ainda fica na tela;
    // com o Supabase a conta nova já nasce confirmada e a pessoa sai daqui conectada.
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
    this.emailServerError.set(null);

    const { firstName, lastName, email, password } = this.form.getRawValue();

    // Quem sai da tela durante o envio não é levada depois para outro lugar.
    this.authService
      .signUp({ firstName, lastName, email, password })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isLoading.set(false);
          // A conta nasce confirmada e a pessoa já está conectada (CA6).
          void this.router.navigateByUrl('/trips');
        },
        error: (error: AuthError) => {
          this.isLoading.set(false);
          this.emailServerError.set(error?.fieldErrors?.['email'] ?? null);
          this.errorMessage.set(
            error?.message || 'Ocorreu uma falha ao enviar o cadastro. Tente novamente.',
          );
          // O formulário NÃO é resetado: campos permanecem preservados (CA3)
        },
      });
  }
}
