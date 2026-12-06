import { Component, computed, effect, ErrorHandler, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { startWith, Subscription } from 'rxjs';
import { AuthService } from '../../../core/auth/auth';
import { AuthError } from '../../../core/auth/auth.model';
import { passwordMatchValidator } from '../sign-up/sign-up';

export const NEW_PASSWORD_REQUIRED_MESSAGE = 'Informe a nova senha.';
export const NEW_PASSWORD_MIN_LENGTH_MESSAGE = 'A senha deve ter no mínimo 8 caracteres.';
export const CONFIRM_NEW_PASSWORD_REQUIRED_MESSAGE = 'Confirme a nova senha.';
export const PASSWORD_MISMATCH_MESSAGE = 'As senhas não conferem.';
export const INVALID_RESET_LINK_MESSAGE =
  'Este link não vale mais. Peça um novo link para criar sua senha.';
export const PASSWORD_RESET_DONE_MESSAGE = 'Senha alterada. Entre com a nova senha.';
export const UNEXPECTED_RESET_CHECK_ERROR_MESSAGE =
  'Algo deu errado ao conferir o link. Toque em "Tentar de novo" para conferir outra vez.';
export const UNEXPECTED_RESET_ERROR_MESSAGE =
  'Algo deu errado ao salvar a nova senha. Toque em "Salvar nova senha" de novo.';

export interface ResetPasswordForm {
  password: FormControl<string>;
  confirmPassword: FormControl<string>;
}

/** Situação do link e da troca, que decide o que a tela mostra. */
type ResetPasswordStatus = 'checking' | 'check-failed' | 'invalid' | 'valid' | 'reset';

function hasAuthErrorCode(error: unknown, code: string): error is AuthError {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as AuthError).code === code &&
    typeof (error as AuthError).message === 'string'
  );
}

@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, RouterLink, Button, InputText, Message],
  templateUrl: './reset-password.html',
})
export class ResetPassword {
  private readonly authService = inject(AuthService);
  private readonly errorHandler = inject(ErrorHandler);
  private checkSubscription?: Subscription;
  private resetSubscription?: Subscription;

  readonly token = input<string>('');

  readonly form = new FormGroup<ResetPasswordForm>(
    {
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

  readonly invalidLinkMessage = INVALID_RESET_LINK_MESSAGE;
  readonly doneMessage = PASSWORD_RESET_DONE_MESSAGE;
  readonly status = signal<ResetPasswordStatus>('checking');
  readonly checkErrorMessage = signal<string | null>(null);
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly unknownOutcomeMessage = signal<string | null>(null);

  // Zoneless: os eventos do formulário viram sinal para a tela se atualizar.
  private readonly formEvents = toSignal(this.form.events.pipe(startWith(null)), {
    initialValue: null,
  });

  readonly isSubmitDisabled = computed(() => {
    this.formEvents();
    return this.form.invalid || this.isSubmitting();
  });

  readonly passwordError = computed<string | null>(() => {
    this.formEvents();
    const control = this.form.controls.password;
    if (!control.touched && !control.dirty) {
      return null;
    }
    if (control.hasError('required')) {
      return NEW_PASSWORD_REQUIRED_MESSAGE;
    }
    if (control.hasError('minlength')) {
      return NEW_PASSWORD_MIN_LENGTH_MESSAGE;
    }
    return null;
  });

  readonly confirmPasswordError = computed<string | null>(() => {
    this.formEvents();
    const control = this.form.controls.confirmPassword;
    if (!control.touched && !control.dirty) {
      return null;
    }
    if (control.hasError('required')) {
      return CONFIRM_NEW_PASSWORD_REQUIRED_MESSAGE;
    }
    if (this.form.hasError('passwordMismatch')) {
      return PASSWORD_MISMATCH_MESSAGE;
    }
    return null;
  });

  constructor() {
    effect((onCleanup) => {
      this.checkLink(this.token());
      onCleanup(() => {
        this.checkSubscription?.unsubscribe();
        this.resetSubscription?.unsubscribe();
      });
    });
  }

  retryCheck(): void {
    this.checkLink(this.token());
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.isSubmitting()) {
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    this.unknownOutcomeMessage.set(null);

    // Os campos não são limpos em nenhum caso: a pessoa pode tentar de novo (CA6).
    this.resetSubscription = this.authService
      .resetPassword(this.token(), this.form.controls.password.value)
      .subscribe({
        next: (result) => {
          this.isSubmitting.set(false);
          // 'invalid': o link venceu com a tela aberta (CA4). A pessoa não é conectada (CA2).
          this.status.set(result === 'reset' ? 'reset' : 'invalid');
        },
        error: (error: unknown) => {
          this.isSubmitting.set(false);
          if (hasAuthErrorCode(error, 'RESET_UNKNOWN')) {
            this.unknownOutcomeMessage.set(error.message);
            return;
          }
          this.errorMessage.set(
            hasAuthErrorCode(error, 'RESET_FAILED')
              ? error.message
              : this.reportDefect(error, UNEXPECTED_RESET_ERROR_MESSAGE),
          );
        },
      });
  }

  private checkLink(token: string): void {
    this.checkSubscription?.unsubscribe();
    this.status.set('checking');
    this.checkErrorMessage.set(null);

    this.checkSubscription = this.authService.checkPasswordResetToken(token).subscribe({
      next: (result) => this.status.set(result),
      error: (error: unknown) => {
        this.checkErrorMessage.set(
          hasAuthErrorCode(error, 'RESET_CHECK_FAILED')
            ? error.message
            : this.reportDefect(error, UNEXPECTED_RESET_CHECK_ERROR_MESSAGE),
        );
        this.status.set('check-failed');
      },
    });
  }

  /** Defeito interno (erro que não é do AuthService) vai ao ErrorHandler; a tela mostra a mensagem genérica. */
  private reportDefect(error: unknown, genericMessage: string): string {
    this.errorHandler.handleError(error);
    return genericMessage;
  }
}
