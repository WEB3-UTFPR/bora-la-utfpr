import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Header } from '../header/header';
import { Footer } from '../footer/footer';
import { ServerStatusService } from '../../../core/api/server-status.service';
import { ConnectivityService } from '../../../core/connectivity/connectivity.service';

@Component({
  selector: 'app-shell',
  imports: [Header, Footer, RouterOutlet],
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.css',
})
export class AppShell {
  readonly isOnline = inject(ConnectivityService).isOnline;
  readonly serverUnavailable = inject(ServerStatusService).isUnavailable;
}
