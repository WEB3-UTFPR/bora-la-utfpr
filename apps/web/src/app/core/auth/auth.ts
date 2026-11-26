import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, map, Observable, switchMap, throwError } from 'rxjs';
import {
  AuthError,
  MockAuthAccount,
  SignUpPayload,
  SignUpResult,
  User,
} from './auth.model';
import { MockAuthData } from './mock-auth-data';

// TODO #22: Serviço de Autenticação para MVP (E2).
// Concentra operações de cadastro, confirmação e estado simulado.
// Na E3 será substituído pela integração com o Supabase Auth.

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly mockAuthData = inject(MockAuthData);

  readonly currentUser = signal<User | null>(null);
  readonly currentAccount = signal<MockAuthAccount | null>(null);

  readonly isEmailConfirmed = computed(
    () => !!this.currentAccount()?.emailConfirmedAt
  );

  signUp(payload: SignUpPayload): Observable<SignUpResult> {
    const { firstName, lastName, email } = payload;

    return this.mockAuthData.createAccount({ email }).pipe(
      switchMap((authAccount) =>
        this.mockAuthData
          .createUser({
            firstName,
            lastName,
            authUserId: authAccount.id,
          })
          .pipe(
            map((user) => {
              this.currentUser.set(user);
              this.currentAccount.set(authAccount);

              const result: SignUpResult = {
                user,
                authAccount,
                deliveryStatus: 'delivered',
              };
              return result;
            })
          )
      ),
      catchError(() => {
        const authError: AuthError = {
          code: 'NETWORK_ERROR',
          message:
            'Não foi possível concluir o cadastro devido a uma falha de conexão. Verifique sua internet e tente novamente.',
        };
        return throwError(() => authError);
      })
    );
  }
}
