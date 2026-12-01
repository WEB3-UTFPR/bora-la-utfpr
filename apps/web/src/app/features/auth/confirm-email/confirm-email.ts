import { Component, effect, inject, input, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../core/auth/auth';
import { AuthError, ConfirmationStatus } from '../../../core/auth/auth.model';
import { AccountPermissions } from '../components/account-permissions/account-permissions';

type ConfirmEmailStatus = 'idle' | 'loading' | 'error' | ConfirmationStatus;

@Component({
  selector: 'app-confirm-email',
  imports: [AccountPermissions],
  templateUrl: './confirm-email.html',
})
export class ConfirmEmail {
  private readonly authService = inject(AuthService);
  private confirmationSubscription?: Subscription;

  readonly token = input<string>('');
  readonly status = signal<ConfirmEmailStatus>('idle');
  readonly errorMessage = signal<string | null>(null);

  constructor() {
    effect((onCleanup) => {
      const token = this.token().trim();
      this.startConfirmation(token);
      onCleanup(() => this.confirmationSubscription?.unsubscribe());
    });
  }

  retry(): void {
    this.startConfirmation(this.token().trim());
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
