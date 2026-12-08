import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';

/** Exposes whether the device has network access, following the window online/offline events. */
@Injectable({ providedIn: 'root' })
export class ConnectivityService {
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly online = signal<boolean>(this.window?.navigator.onLine ?? true);

  readonly isOnline = this.online.asReadonly();

  constructor() {
    const win = this.window;
    if (!win) {
      return;
    }

    const setOnline = (): void => this.online.set(true);
    const setOffline = (): void => this.online.set(false);
    win.addEventListener('online', setOnline);
    win.addEventListener('offline', setOffline);

    inject(DestroyRef).onDestroy(() => {
      win.removeEventListener('online', setOnline);
      win.removeEventListener('offline', setOffline);
    });
  }
}
