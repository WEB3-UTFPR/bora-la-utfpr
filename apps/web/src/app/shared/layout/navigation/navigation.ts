import { Component, computed, inject, output } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Button } from 'primeng/button';
import { AuthService } from '../../../core/auth/auth';

@Component({
  selector: 'app-navigation',
  imports: [RouterLink, RouterLinkActive, Button],
  templateUrl: './navigation.html',
})
export class Navigation {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly linkSelected = output<void>();

  /** Desconectado: "Entrar" e "Criar conta". Conectado: o primeiro nome e "Sair" (US02 CA1, CA4). */
  protected readonly isSignedIn = this.authService.isSignedIn;
  protected readonly firstName = computed(() => this.authService.currentUser()?.firstName ?? '');

  onLinkClick(): void {
    this.linkSelected.emit();
  }

  /**
   * "Sair" encerra a sessão e leva à busca, que mostra "Você saiu da sua conta." (CA4).
   * Quem já está na busca também vê o aviso: a navegação para a mesma URL não é ignorada.
   */
  onSignOut(): void {
    this.authService.signOut();
    this.linkSelected.emit();
    void this.router.navigate(['/trips'], {
      state: { signedOut: true },
      onSameUrlNavigation: 'reload',
    });
  }
}
