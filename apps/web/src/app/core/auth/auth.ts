import { formatDate } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import {
  catchError,
  from,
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
  SignInPayload,
  SignUpDeliveryStatus,
  SignUpPayload,
  SignUpResult,
  User,
} from './auth.model';
import { AUTH_CLOCK } from './auth-clock';
import { createUnknownOutcomeError, MockAuthData } from './mock-auth-data';
import { normalizeEmail } from './normalize-email';
import { hashPassword } from './password-hash';

export type { ConfirmationResult, ConfirmationStatus } from './auth.model';

// TODO #22: Serviço de Autenticação para MVP (E2).
// Concentra operações de cadastro, confirmação e estado simulado.
// Na E3 será substituído pela integração com o Supabase Auth.

const CONFIRMATION_TIMEOUT_MS = 15_000;
const RESEND_TIMEOUT_MS = 15_000;
const SIGN_UP_TIMEOUT_MS = 15_000;
const SIGN_IN_TIMEOUT_MS = 15_000;

function createInvalidCredentialsError(): AuthError {
  return {
    code: 'INVALID_CREDENTIALS',
    message: 'E-mail ou senha incorretos. Confira e tente de novo.',
  };
}

function createSignInFailedError(): AuthError {
  return {
    code: 'SIGN_IN_FAILED',
    message:
      'Não foi possível entrar agora. Verifique sua conexão e toque em "Acessar plataforma" de novo.',
  };
}

// Só falha do serviço (HTTP ou tempo esgotado) vira SIGN_IN_FAILED; defeito
// interno segue adiante sem disfarce.
function normalizeSignInError(error: unknown): unknown {
  if (error instanceof HttpErrorResponse || error instanceof TimeoutError) {
    return createSignInFailedError();
  }

  return error;
}

// TODO #22: comparação simulada do resumo da senha; na E3 o Supabase Auth verifica a senha.
async function matchesPassword(
  account: MockAuthAccount | null,
  password: string,
): Promise<boolean> {
  if (!account?.passwordHash || !account.passwordSalt) {
    return false;
  }

  return (await hashPassword(password, account.passwordSalt)) === account.passwordHash;
}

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

function isAuthError(error: unknown): error is AuthError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as AuthError).code === 'string' &&
    'message' in error &&
    typeof (error as AuthError).message === 'string'
  );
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

/**
 * @param blockedUntil fim de um bloqueio ainda em vigor (RN18), ou `null` sem bloqueio.
 * O bloqueio prevalece sobre o e-mail pendente no motivo exibido.
 */
export function deriveAccountPermissions(
  emailConfirmed: boolean,
  blockedUntil: Date | null = null,
): AccountPermissions {
  const allowed = emailConfirmed && !blockedUntil;
  const blockedReason = blockedUntil
    ? `Sua conta está suspensa até ${formatDate(blockedUntil, 'dd/MM/yyyy HH:mm', 'en-US')}. Enquanto isso, você só pode consultar viagens.`
    : null;

  return {
    // TODO #9: a consulta de viagens será implementada na US07; aqui só a permissão.
    searchTrips: { allowed: true, reason: null },
    // TODO #4: a solicitação de carona será implementada na US08.
    requestRide: {
      allowed,
      reason: allowed ? null : (blockedReason ?? 'Confirme seu e-mail para solicitar caronas.'),
    },
    // TODO #6 e #8: a oferta de viagens será implementada nas US05 e US06.
    offerRide: {
      allowed,
      reason: allowed ? null : (blockedReason ?? 'Confirme seu e-mail para oferecer caronas.'),
    },
  };
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly mockAuthData = inject(MockAuthData);
  private readonly clock = inject(AUTH_CLOCK);

  readonly currentUser = signal<User | null>(null);
  readonly currentAccount = signal<MockAuthAccount | null>(null);
  readonly lastDeliveryStatus = signal<SignUpDeliveryStatus | null>(null);
  readonly simulateDeliveryFailure = signal<boolean>(false);

  // Reutilizado na retomada de um cadastro cuja resposta não foi confirmada,
  // para que a nova tentativa não repita cegamente as gravações (CA12).
  private pendingRegistration: { email: string; registrationId: string } | null = null;

  // Conta cuja senha foi conferida por signIn, ou recém-criada pela própria pessoa.
  // currentAccount também serve ao cadastro e à confirmação da US01 (caixa de
  // demonstração e reenvio) e pode guardar a conta de outra pessoa; por isso não
  // basta para dizer quem está conectado.
  private readonly signedInAccountId = signal<string | null>(null);

  readonly isEmailConfirmed = computed(() => !!this.currentAccount()?.emailConfirmedAt);
  // O relógio não é um sinal: o bloqueio é avaliado na primeira leitura depois da
  // troca de conta. Um bloqueio que vence com a aba aberta só some quando a conta
  // muda ou a página recarrega.
  private readonly activeBlockEnd = computed<Date | null>(() => {
    const blockedUntil = this.currentAccount()?.blockedUntil;
    if (!blockedUntil) {
      return null;
    }

    const end = new Date(blockedUntil);
    return end.getTime() > this.clock().getTime() ? end : null;
  });

  readonly permissions = computed(() =>
    deriveAccountPermissions(this.isEmailConfirmed(), this.activeBlockEnd()),
  );
  // Conta e perfil precisam ser da mesma pessoa que passou pela conferência.
  readonly isSignedIn = computed(() => {
    const accountId = this.signedInAccountId();
    return (
      accountId !== null &&
      this.currentAccount()?.id === accountId &&
      this.currentUser()?.authUserId === accountId
    );
  });
  readonly isBlocked = computed(() => this.activeBlockEnd() !== null);
  readonly canDrive = computed(
    () => this.isSignedIn() && this.isEmailConfirmed() && !this.isBlocked(),
  );

  signIn(payload: SignInPayload): Observable<User> {
    const { password } = payload;
    const normalizedEmail = normalizeEmail(payload.email);

    return this.mockAuthData.findAccountByEmail(normalizedEmail).pipe(
      switchMap((account) =>
        from(matchesPassword(account, password)).pipe(
          map((matches) => {
            if (!account || !matches) {
              throw createInvalidCredentialsError();
            }
            return account;
          }),
        ),
      ),
      switchMap((account) =>
        this.mockAuthData.findUserByAuthUserId(account.id).pipe(
          map((user) => {
            // Conta sem perfil é dado inconsistente no serviço, não credencial errada.
            if (!user) {
              throw createSignInFailedError();
            }
            return { account, user };
          }),
        ),
      ),
      timeout(SIGN_IN_TIMEOUT_MS),
      tap(({ account, user }) => {
        this.signedInAccountId.set(account.id);
        this.currentAccount.set(account);
        this.currentUser.set(user);
      }),
      // A tela recebe só o perfil; a conta simulada (resumo, sal, links) fica no serviço.
      map(({ user }) => user),
      catchError((error: unknown) => throwError(() => normalizeSignInError(error))),
    );
  }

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
    const { firstName, lastName, email, password } = payload;
    const normalizedEmail = normalizeEmail(email);
    const registrationId = this.registrationIdFor(normalizedEmail);

    this.pendingRegistration = { email: normalizedEmail, registrationId };

    return this.mockAuthData
      .registerOrReconcileAccount({ firstName, lastName, email, password, registrationId })
      .pipe(
        switchMap((registration) => {
          if (registration.status === 'existing-confirmed') {
            this.pendingRegistration = null;

            const confirmedError: AuthError = {
              code: 'EMAIL_ALREADY_EXISTS',
              message:
                'Já existe uma conta cadastrada com este e-mail. Acesse sua conta existente para continuar.',
              fieldErrors: { email: 'Este e-mail já está cadastrado.' },
            };
            return throwError(() => confirmedError);
          }

          if (registration.status === 'existing-pending') {
            this.pendingRegistration = null;
            this.currentUser.set(registration.user);
            this.currentAccount.set(registration.authAccount);
            this.lastDeliveryStatus.set(null);

            const pendingError: AuthError = {
              code: 'EMAIL_ALREADY_EXISTS_PENDING',
              message:
                'Já existe uma conta cadastrada com este e-mail, aguardando confirmação. Acesse sua conta existente ou solicite o reenvio do link de confirmação.',
              fieldErrors: { email: 'Este e-mail já está cadastrado.' },
            };
            return throwError(() => pendingError);
          }

          const { authAccount, user } = registration;
          // Ramo "created": a pessoa acabou de criar a própria conta com a própria senha.
          this.signedInAccountId.set(authAccount.id);

          if (this.simulateDeliveryFailure()) {
            this.pendingRegistration = null;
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
              this.pendingRegistration = null;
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
              this.pendingRegistration = null;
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
        timeout(SIGN_UP_TIMEOUT_MS),
        catchError((error: unknown) => {
          if (isAuthError(error)) {
            if (error.code === 'UNKNOWN_OUTCOME') {
              this.lastDeliveryStatus.set('unknown');
            }
            return throwError(() => error);
          }

          if (error instanceof TimeoutError) {
            this.lastDeliveryStatus.set('unknown');
            return throwError(() => createUnknownOutcomeError());
          }

          const authError: AuthError = {
            code: 'NETWORK_ERROR',
            message:
              'Não foi possível concluir o cadastro devido a uma falha de conexão. Verifique sua internet e tente novamente.',
          };
          return throwError(() => authError);
        }),
      );
  }

  private registrationIdFor(normalizedEmail: string): string {
    const pending = this.pendingRegistration;
    if (pending && pending.email === normalizedEmail) {
      return pending.registrationId;
    }

    return crypto.randomUUID();
  }
}
