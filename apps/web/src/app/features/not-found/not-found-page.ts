import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Endereço que não existe no app, ou viagem que não existe (CA7 da #36). */
@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  templateUrl: './not-found-page.html',
  styleUrl: './not-found-page.css',
})
export class NotFoundPage {}
