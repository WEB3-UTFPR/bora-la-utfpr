import { computed, inject, Injectable, signal } from '@angular/core';
import {
  catchError,
  map,
  Observable,
  of,
  switchMap,
  tap,
  throwError,
  timeout,
  TimeoutError,
} from 'rxjs';
import {
  AuthError,
  ConfirmationResult,
  MockAuthAccount,
  SignUpDeliveryStatus,
  SignUpPayload,
  SignUpResult,
  User,
} from './auth.model';
import { MockAuthData } from './mock-auth-data';

export type { ConfirmationResult, ConfirmationStatus } from './auth.model';

// TODO #22: Serviço de Autenticação para MVP (E2).
// Concentra operações de cadastro, confirmação e estado simulado.
// Na E3 será substituído pela integração com o Supabase Auth.

const CONFIRMATION_TIMEOUT_MS = 15_000;
const RESEND_TIMEOUT_MS = 15_000;

function normalizeConfirmationError(error: unknown): AuthError {
  if (error instanceof TimeoutError) {
    return {
      code: 'TIMEOUT',
      message:
        'A confirmação do e-mail demorou mais de 15 segundos. Verifique sua conexão e tente novamente.',
    };
  }

  return {
    code: 'NETWORK_ERROR',
    message: 'Não foi possível confirmar o e-mail. Verifique sua conexão e tente novamente.',
  };
}

function normalizeResendError(error: unknown): AuthError {
  if (error instanceof TimeoutError) {
    return {
      code: 'TIMEOUT',
      message:
        'O reenvio do link de confirmação demorou mais de 15 segundos. Verifique sua conexão e tente novamente.',
    };
  }

  return {
    code: 'NETWORK_ERROR',
    message:
      'Não foi possível reenviar o link de confirmação. Verifique sua conexão e tente novamente.',
  };
}

export type ResendStatus = 'sent' | 'not-found' | 'already-confirmed';

export interface ResendResult {
  status: ResendStatus;
  account: MockAuthAccount | null;
}

export interface AccountPermission {
  readonly allowed: boolean;
  readonly reason: string | null;
}

export interface AccountPermissions {
  readonly searchTrips: AccountPermission;
  readonly requestRide: AccountPermission;
  readonly offerRide: AccountPermission;
}

export function deriveAccountPermissions(emailConfirmed: boolean): AccountPermissions {
  return {
    // TODO #9: a consulta de viagens será implementada na US07; aqui só a permissão.
    searchTrips: { allowed: true, reason: null },
    // TODO #4: a solicitação de carona será implementada na US08.
    requestRide: {
      allowed: emailConfirmed,
      reason: emailConfirmed ? null : 'Confirme seu e-mail para solicitar caronas.',
    },
    // TODO #6 e #8: a oferta de viagens será implementada nas US05 e US06.
    offerRide: {
      allowed: emailConfirmed,
      reason: emailConfirmed ? null : 'Confirme seu e-mail para oferecer caronas.',
    },
  };
}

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
  readonly permissions = computed(() => deriveAccountPermissions(this.isEmailConfirmed()));

  setSimulateDeliveryFailure(shouldFail: boolean): void {
    this.simulateDeliveryFailure.set(shouldFail);
  }

  confirmEmail(token: string): Observable<ConfirmationResult> {
    return this.mockAuthData.confirmEmail(token).pipe(
      timeout(CONFIRMATION_TIMEOUT_MS),
      tap((result) => {
        if (result.account) {
          this.currentAccount.set(result.account);
        }
      }),
      catchError((error: unknown) => throwError(() => normalizeConfirmationError(error))),
    );
  }

  resendConfirmation(token?: string): Observable<ResendResult> {
    if (this.simulateDeliveryFailure()) {
      const deliveryError: AuthError = {
        code: 'DELIVERY_FAILED',
        message: 'Não foi possível reenviar o link de confirmação. Tente novamente.',
      };
      return throwError(() => deliveryError);
    }

    const currentAccount = this.currentAccount();
    let operation: Observable<MockAuthAccount | null>;

    if (token) {
      operation = this.mockAuthData.resendConfirmationByToken(token);
    } else if (currentAccount) {
      if (currentAccount.emailConfirmedAt) {
        return of<ResendResult>({ status: 'already-confirmed', account: currentAccount });
      }
      operation = this.mockAuthData.resendConfirmationMessage(currentAccount);
    } else {
      return of<ResendResult>({ status: 'not-found', account: null });
    }

    return operation.pipe(
      timeout(RESEND_TIMEOUT_MS),
      map((saved) => this.toResendResult(saved)),
      tap((result) => {
        if (!result.account) {
          return;
        }

        if (result.status === 'sent') {
          this.currentAccount.set(result.account);
          this.lastDeliveryStatus.set('delivered');
        } else if (result.status === 'already-confirmed') {
          this.currentAccount.set(result.account);
        }
      }),
      catchError((error: unknown) => throwError(() => normalizeResendError(error))),
    );
  }

  private toResendResult(saved: MockAuthAccount | null): ResendResult {
    if (!saved) {
      return { status: 'not-found', account: null };
    }

    if (saved.emailConfirmedAt) {
      return { status: 'already-confirmed', account: saved };
    }

    return { status: 'sent', account: saved };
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
