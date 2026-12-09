import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Drawer } from 'primeng/drawer';
import { Header } from '../header/header';
import { Footer } from '../footer/footer';
import { Navigation } from '../navigation/navigation';
import { ServerStatusService } from '../../../core/api/server-status.service';
import { ConnectivityService } from '../../../core/connectivity/connectivity.service';

@Component({
  selector: 'app-shell',
  imports: [Header, Footer, RouterOutlet, Drawer, Navigation],
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.css',
})
export class AppShell {
  readonly drawerOpen = signal<boolean>(false);
  readonly isOnline = inject(ConnectivityService).isOnline;
  readonly serverUnavailable = inject(ServerStatusService).isUnavailable;

  openDrawer(): void {
    this.drawerOpen.set(true);
  }

  onDrawerHide(): void {
    this.drawerOpen.set(false);
  }

  onNavigationSelected(): void {
    this.drawerOpen.set(false);
  }
}
