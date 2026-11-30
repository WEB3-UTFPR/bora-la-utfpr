import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, map, Observable, of, switchMap, throwError } from 'rxjs';
import {
  AuthError,
  MockAuthAccount,
  SignUpDeliveryStatus,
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
  readonly lastDeliveryStatus = signal<SignUpDeliveryStatus | null>(null);
  readonly simulateDeliveryFailure = signal<boolean>(false);

  readonly isEmailConfirmed = computed(() => !!this.currentAccount()?.emailConfirmedAt);

  setSimulateDeliveryFailure(shouldFail: boolean): void {
    this.simulateDeliveryFailure.set(shouldFail);
  }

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
            switchMap((user) => {
              if (this.simulateDeliveryFailure()) {
                this.currentUser.set(user);
                this.currentAccount.set(authAccount);
                this.lastDeliveryStatus.set('failed');

                const failedResult: SignUpResult = {
                  user,
                  authAccount,
                  deliveryStatus: 'failed',
                };
                return of(failedResult);
              }

              return this.mockAuthData.sendConfirmationMessage(authAccount).pipe(
                map((updatedAccount) => {
                  this.currentUser.set(user);
                  this.currentAccount.set(updatedAccount);
                  this.lastDeliveryStatus.set('delivered');

                  const result: SignUpResult = {
                    user,
                    authAccount: updatedAccount,
                    deliveryStatus: 'delivered',
                  };
                  return result;
                }),
                catchError(() => {
                  this.currentUser.set(user);
                  this.currentAccount.set(authAccount);
                  this.lastDeliveryStatus.set('failed');

                  const failedResult: SignUpResult = {
                    user,
                    authAccount,
                    deliveryStatus: 'failed',
                  };
                  return of(failedResult);
                }),
              );
            }),
          ),
      ),
      catchError(() => {
        const authError: AuthError = {
          code: 'NETWORK_ERROR',
          message:
            'Não foi possível concluir o cadastro devido a uma falha de conexão. Verifique sua internet e tente novamente.',
        };
        return throwError(() => authError);
      }),
    );
  }
}
