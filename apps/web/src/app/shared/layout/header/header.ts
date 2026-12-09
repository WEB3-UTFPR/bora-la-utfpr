import { Component } from '@angular/core';
import { Navigation } from '../navigation/navigation';

/**
 * Cabeçalho: marca e navegação. No celular, os destinos viram a barra inferior fixa
 * e só as ações de conta ficam aqui (#43).
 */
@Component({
  selector: 'app-header',
  imports: [Navigation],
  templateUrl: './header.html',
})
export class Header {}
