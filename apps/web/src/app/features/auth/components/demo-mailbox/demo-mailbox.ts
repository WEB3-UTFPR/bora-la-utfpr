import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth';

@Component({
  selector: 'app-demo-mailbox',
  imports: [RouterLink],
  templateUrl: './demo-mailbox.html',
  styleUrl: './demo-mailbox.css',
})
export class DemoMailbox {
  private readonly authService = inject(AuthService);

  readonly currentAccount = this.authService.currentAccount;
  readonly lastDeliveryStatus = this.authService.lastDeliveryStatus;
  readonly simulateDeliveryFailure = this.authService.simulateDeliveryFailure;

  onToggleFailure(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.authService.setSimulateDeliveryFailure(target.checked);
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
