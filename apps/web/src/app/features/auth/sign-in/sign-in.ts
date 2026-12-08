import {
  Component,
  computed,
  DestroyRef,
  ErrorHandler,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { Checkbox } from 'primeng/checkbox';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { startWith } from 'rxjs';
import { AuthService } from '../../../core/auth/auth';
import { AuthError } from '../../../core/auth/auth.model';
import { trimmedEmailValidator } from '../sign-up/sign-up';

export const EMAIL_REQUIRED_MESSAGE = 'Informe seu e-mail.';
export const EMAIL_FORMAT_MESSAGE = 'Informe um e-mail válido.';
export const PASSWORD_REQUIRED_MESSAGE = 'Informe sua senha.';
export const UNEXPECTED_SIGN_IN_ERROR_MESSAGE =
  'Algo deu errado ao entrar. Confira os dados e toque em "Acessar plataforma" de novo.';

const DEFAULT_DESTINATION = '/trips';
/** Detalhe de uma viagem (`/trips/<id>`, página pública); `/trips/new` é tela de motorista. */
const TRIP_DETAIL_PATH = /^\/trips\/(?!new(?:[/?#]|$))[^/?#]+(?:[?#].*)?$/;
const EXPECTED_SIGN_IN_ERROR_CODES: readonly string[] = ['INVALID_CREDENTIALS', 'SIGN_IN_FAILED'];

export interface SignInForm {
  email: FormControl<string>;
  password: FormControl<string>;
  rememberMe: FormControl<boolean>;
}

/**
 * Só aceita caminho interno (começa com `/`, sem `//` nem `/\`, que os navegadores
 * tratam como outro endereço): proteção contra redirecionamento aberto.
 */
export function isInternalPath(url: string | null | undefined): url is string {
  return !!url && url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/\\');
}

function isExpectedSignInError(error: unknown): error is AuthError {
  return (
    typeof error === 'object' &&
    error !== null &&
    EXPECTED_SIGN_IN_ERROR_CODES.includes((error as AuthError).code) &&
    typeof (error as AuthError).message === 'string'
  );
}

@Component({
  selector: 'app-sign-in',
  imports: [ReactiveFormsModule, RouterLink, Button, Checkbox, InputText, Message],
  templateUrl: './sign-in.html',
})
export class SignIn {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly errorHandler = inject(ErrorHandler);
  private readonly destroyRef = inject(DestroyRef);

  /** Endereço guardado pelo portão (query param `returnUrl`). */
  readonly returnUrl = input<string | undefined>();

  readonly form = new FormGroup<SignInForm>({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, trimmedEmailValidator],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    rememberMe: new FormControl(false, { nonNullable: true }),
  });

  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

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

  readonly passwordError = computed<string | null>(() => {
    this.formEvents();
    const control = this.form.controls.password;
    if ((control.touched || control.dirty) && control.hasError('required')) {
      return PASSWORD_REQUIRED_MESSAGE;
    }
    return null;
  });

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

    // Os campos não são limpos em nenhum caso: a pessoa tenta de novo (CA5, CA7).
    // Quem sai da tela durante o envio não é levada depois para outro lugar.
    this.authService
      .signIn(this.form.getRawValue())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          void this.router.navigateByUrl(this.destination());
        },
        error: (error: unknown) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(this.toMessage(error));
        },
      });
  }

  // Quem pode dirigir volta para o returnUrl. Pendente ou bloqueada só volta para o detalhe
  // de uma viagem (US04 CA11: lá vê o botão desligado com o motivo); nas demais páginas vai
  // para a busca, onde a TripsPage mostra os avisos (US02).
  private destination(): string {
    const returnUrl = this.returnUrl();
    if (!isInternalPath(returnUrl)) {
      return DEFAULT_DESTINATION;
    }
    return this.authService.canDrive() || TRIP_DETAIL_PATH.test(returnUrl)
      ? returnUrl
      : DEFAULT_DESTINATION;
  }

  /** Só os erros previstos do AuthService viram mensagem própria; defeito interno vai ao ErrorHandler. */
  private toMessage(error: unknown): string {
    if (isExpectedSignInError(error)) {
      return error.message;
    }
    this.errorHandler.handleError(error);
    return UNEXPECTED_SIGN_IN_ERROR_MESSAGE;
  }
}
