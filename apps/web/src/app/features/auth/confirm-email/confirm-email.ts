import { Component, effect, inject, input, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../core/auth/auth';
import { AuthError, ConfirmationStatus } from '../../../core/auth/auth.model';
import { AccountPermissions } from '../components/account-permissions/account-permissions';
import { DemoMailbox } from '../components/demo-mailbox/demo-mailbox';

type ConfirmEmailStatus = 'idle' | 'loading' | 'error' | 'resend-sent' | ConfirmationStatus;

@Component({
  selector: 'app-confirm-email',
  imports: [AccountPermissions, DemoMailbox],
  templateUrl: './confirm-email.html',
})
export class ConfirmEmail {
  private readonly authService = inject(AuthService);
  private confirmationSubscription?: Subscription;
  private resendSubscription?: Subscription;

  readonly token = input<string>('');
  readonly status = signal<ConfirmEmailStatus>('idle');
  readonly errorMessage = signal<string | null>(null);
  readonly isResending = signal(false);
  readonly resendError = signal<string | null>(null);

  constructor() {
    effect((onCleanup) => {
      const token = this.token().trim();
      this.isResending.set(false);
      this.resendError.set(null);
      this.startConfirmation(token);
      onCleanup(() => {
        this.confirmationSubscription?.unsubscribe();
        this.resendSubscription?.unsubscribe();
      });
    });
  }

  retry(): void {
    this.startConfirmation(this.token().trim());
  }

  requestNewLink(): void {
    const token = this.token().trim();
    if (!token || this.isResending()) {
      return;
    }

    this.resendSubscription?.unsubscribe();
    this.isResending.set(true);
    this.resendError.set(null);

    this.resendSubscription = this.authService.resendConfirmation(token).subscribe({
      next: (result) => {
        this.isResending.set(false);
        if (result.status === 'sent') {
          this.status.set('resend-sent');
          return;
        }

        if (result.status === 'already-confirmed') {
          this.status.set('already-confirmed');
          return;
        }

        this.resendError.set('Não foi possível solicitar um novo link a partir deste endereço.');
      },
      error: (error: AuthError) => {
        this.isResending.set(false);
        this.resendError.set(
          error?.message || 'Não foi possível solicitar um novo link. Tente novamente.',
        );
      },
    });
  }

  private startConfirmation(token: string): void {
    this.confirmationSubscription?.unsubscribe();
    this.confirmationSubscription = undefined;
    this.errorMessage.set(null);

    if (!token) {
      this.status.set('invalid');
      return;
    }

    this.status.set('loading');
    this.confirmationSubscription = this.authService.confirmEmail(token).subscribe({
      next: (result) => this.status.set(result.status),
      error: (error: AuthError) => {
        this.errorMessage.set(
          error?.message || 'Não foi possível confirmar o e-mail. Tente novamente.',
        );
        this.status.set('error');
      },
    });
  }
}
