import { Component, computed, DestroyRef, ErrorHandler, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { startWith } from 'rxjs';
import { AuthService } from '../../../core/auth/auth';
import { AuthError, MockAuthMessage } from '../../../core/auth/auth.model';
import { extractLinkToken } from '../../../core/auth/link-token';
import { EMAIL_FORMAT_MESSAGE, EMAIL_REQUIRED_MESSAGE } from '../sign-in/sign-in';
import { trimmedEmailValidator } from '../sign-up/sign-up';

export const REQUEST_DONE_MESSAGE =
  'Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha.';
export const UNEXPECTED_RESET_REQUEST_ERROR_MESSAGE =
  'Algo deu errado ao enviar o link. Confira o e-mail e toque em "Enviar link" de novo.';

export interface ForgotPasswordForm {
  email: FormControl<string>;
}

function isResetRequestFailedError(error: unknown): error is AuthError {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as AuthError).code === 'RESET_REQUEST_FAILED' &&
    typeof (error as AuthError).message === 'string'
  );
}

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, Button, InputText, Message],
  templateUrl: './forgot-password.html',
})
export class ForgotPassword {
  private readonly authService = inject(AuthService);
  private readonly errorHandler = inject(ErrorHandler);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = new FormGroup<ForgotPasswordForm>({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, trimmedEmailValidator],
    }),
  });

  readonly requestDoneMessage = REQUEST_DONE_MESSAGE;
  readonly simulateDeliveryFailure = this.authService.simulateDeliveryFailure;
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly isRequestDone = signal(false);
  readonly demoMessage = signal<MockAuthMessage | null>(null);

  readonly resetToken = computed(() => {
    const message = this.demoMessage();
    return message ? extractLinkToken(message.link) : '';
  });

  // Zoneless: os eventos do formulário viram sinal para a tela se atualizar.
  private readonly formEvents = toSignal(this.form.events.pipe(startWith(null)), {
    initialValue: null,
  });

  readonly isSubmitDisabled = computed(() => {
    this.formEvents();
    return this.form.invalid || this.isSubmitting();
  });

  readonly emailError = computed<string | null>(() => {
    this.formEvents();
    const control = this.form.controls.email;
    if (!control.touched && !control.dirty) {
      return null;
    }
    if (control.hasError('required')) {
      return EMAIL_REQUIRED_MESSAGE;
    }
    if (control.hasError('email')) {
      return EMAIL_FORMAT_MESSAGE;
    }
    return null;
  });

  onToggleFailure(event: Event): void {
    this.authService.setSimulateDeliveryFailure((event.target as HTMLInputElement).checked);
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
    this.isRequestDone.set(false);

    // O e-mail não é limpo em nenhum caso: a pessoa pode tentar de novo (CA6).
    this.authService
      .requestPasswordReset(this.form.controls.email.value)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ demoMessage }) => {
          this.isSubmitting.set(false);
          this.isRequestDone.set(true);
          // Sem conta, nada chega à caixa de demonstração (CA5).
          this.demoMessage.set(demoMessage);
        },
        error: (error: unknown) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(this.toMessage(error));
        },
      });
  }

  /** Só a falha prevista do AuthService vira mensagem própria; defeito interno vai ao ErrorHandler. */
  private toMessage(error: unknown): string {
    if (isResetRequestFailedError(error)) {
      return error.message;
    }
    this.errorHandler.handleError(error);
    return UNEXPECTED_RESET_REQUEST_ERROR_MESSAGE;
  }
}
