import { Injectable, signal } from '@angular/core';

/** Estado central de disponibilidade do nosso servidor de dados (#39). */
@Injectable({ providedIn: 'root' })
export class ServerStatusService {
  private readonly unavailable = signal(false);
  readonly isUnavailable = this.unavailable.asReadonly();

  markUnavailable(): void {
    this.unavailable.set(true);
  }

  markAvailable(): void {
    this.unavailable.set(false);
  }
}
