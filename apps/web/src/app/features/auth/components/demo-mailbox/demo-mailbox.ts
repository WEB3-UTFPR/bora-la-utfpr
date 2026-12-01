import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth';
import { AuthError } from '../../../../core/auth/auth.model';

@Component({
  selector: 'app-demo-mailbox',
  imports: [RouterLink],
  templateUrl: './demo-mailbox.html',
  styleUrl: './demo-mailbox.css',
})
export class DemoMailbox {
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly currentAccount = this.authService.currentAccount;
  readonly lastDeliveryStatus = this.authService.lastDeliveryStatus;
  readonly simulateDeliveryFailure = this.authService.simulateDeliveryFailure;
  readonly isResending = signal(false);
  readonly resendError = signal<string | null>(null);

  readonly canResend = computed(() => {
    const account = this.currentAccount();
    return !!account && !account.emailConfirmedAt;
  });

  onToggleFailure(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.authService.setSimulateDeliveryFailure(target.checked);
  }

  onResend(): void {
    if (this.isResending() || !this.canResend()) {
      return;
    }

    this.isResending.set(true);
    this.resendError.set(null);

    this.authService
      .resendConfirmation()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.isResending.set(false);
          if (result.status === 'not-found') {
            this.resendError.set('Não foi possível identificar uma conta pendente para reenviar.');
          }
        },
        error: (error: AuthError) => {
          this.isResending.set(false);
          this.resendError.set(
            error?.message || 'Não foi possível reenviar o link de confirmação. Tente novamente.',
          );
        },
      });
  }

  extractToken(link: string): string {
    const queryIndex = link.indexOf('?');
    if (queryIndex === -1) {
      return '';
    }
    const params = new URLSearchParams(link.slice(queryIndex + 1));
    return params.get('token') ?? '';
  }
}
