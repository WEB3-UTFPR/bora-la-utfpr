import { formatDate } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, ErrorHandler, inject, Injectable, signal } from '@angular/core';
import {
  AuthError as SupabaseAuthError,
  isAuthError as isSupabaseAuthError,
  Session,
  User as SupabaseUser,
} from '@supabase/supabase-js';
import {
  catchError,
  defer,
  EMPTY,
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
  MockAuthMessage,
  PasswordResetRequestResult,
  PasswordResetStatus,
  PasswordResetTokenStatus,
  SignInPayload,
  SignUpDeliveryStatus,
  SignUpPayload,
  SignUpResult,
  User,
} from './auth.model';
import { AUTH_CLOCK } from './auth-clock';
import { createUnknownOutcomeError, MockAuthData } from './mock-auth-data';
import { normalizeEmail } from './normalize-email';
import { RememberMeStorage } from './remember-me-storage';
import { SUPABASE_CLIENT } from './supabase-client';

export type { ConfirmationResult, ConfirmationStatus } from './auth.model';

// Serviço de Autenticação. Entrar, lembrar e sair já passam pelo Supabase Auth (#22).
// TODO #22: cadastro, confirmação de e-mail e redefinição de senha seguem simulados no json-server.

const CONFIRMATION_TIMEOUT_MS = 15_000;
const RESEND_TIMEOUT_MS = 15_000;
const SIGN_UP_TIMEOUT_MS = 15_000;
const SIGN_IN_TIMEOUT_MS = 15_000;
const RESET_REQUEST_TIMEOUT_MS = 15_000;
const RESET_CHECK_TIMEOUT_MS = 15_000;
const RESET_PASSWORD_TIMEOUT_MS = 15_000;
// Mais curto que os outros: a retomada roda antes da primeira tela (provideAppInitializer).
const RESTORE_SESSION_TIMEOUT_MS = 5_000;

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

// Falha do serviço (Supabase, HTTP ou tempo esgotado). Defeito interno não entra aqui.
function isServiceFailure(error: unknown): boolean {
  return (
    error instanceof HttpErrorResponse ||
    error instanceof TimeoutError ||
    isSupabaseAuthError(error)
  );
}

// Só falha do serviço vira SIGN_IN_FAILED; defeito interno segue adiante sem disfarce.
function normalizeSignInError(error: unknown): unknown {
  return isServiceFailure(error) ? createSignInFailedError() : error;
}

// E-mail ou senha errados (CA2); qualquer outro erro do Supabase é falha do serviço (CA3).
function fromSupabaseSignInError(error: SupabaseAuthError): AuthError {
  return error.code === 'invalid_credentials' || error.message === 'Invalid login credentials'
    ? createInvalidCredentialsError()
    : createSignInFailedError();
}

// A conta do app montada da sessão do Supabase: sem senha nem links simulados.
function toAccount(supabaseUser: SupabaseUser): MockAuthAccount {
  return {
    id: supabaseUser.id,
    email: supabaseUser.email ?? '',
    emailConfirmedAt: supabaseUser.email_confirmed_at ?? null,
    confirmationLinks: [],
    lastMessage: null,
    registrationId: '',
    // TODO #14: o bloqueio (RN18) ainda não tem fonte real; para contas do Supabase vem vazio.
    blockedUntil: null,
  };
}

// Nome guardado nos metadados do usuário do Supabase no cadastro (CA10).
function metadataName(supabaseUser: SupabaseUser, key: 'firstName' | 'lastName'): string {
  const value: unknown = supabaseUser.user_metadata?.[key];
  return typeof value === 'string' ? value : '';
}

function createResetRequestFailedError(): AuthError {
  return {
    code: 'RESET_REQUEST_FAILED',
    message:
      'Não foi possível enviar o link agora. Verifique sua conexão e toque em "Enviar link" de novo.',
  };
}

function createResetCheckFailedError(): AuthError {
  return {
    code: 'RESET_CHECK_FAILED',
    message: 'Não foi possível conferir o link agora. Verifique sua conexão e tente de novo.',
  };
}

function createResetFailedError(): AuthError {
  return {
    code: 'RESET_FAILED',
    message:
      'Não foi possível salvar a nova senha. Sua senha anterior continua valendo. Toque em "Salvar nova senha" de novo.',
  };
}

function createResetUnknownError(): AuthError {
  return {
    code: 'RESET_UNKNOWN',
    message:
      'Não conseguimos confirmar se a senha foi alterada. Tente entrar com a nova senha. Se não funcionar, peça outro link.',
  };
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

/** Aviso da conta conectada que ainda não pode oferecer nem solicitar caronas (US02 CA6). */
export interface AccountNotice {
  readonly kind: 'blocked' | 'email-pending';
  readonly message: string;
}

/** Aviso de e-mail pendente (RN03) exibido na busca, conforme a spec da US02. */
export const PENDING_EMAIL_NOTICE =
  'Confirme seu e-mail para solicitar ou oferecer caronas. Enquanto isso, você pode consultar viagens.';

function describeBlock(blockedUntil: Date): string {
  return `Sua conta está suspensa até ${formatDate(blockedUntil, 'dd/MM/yyyy HH:mm', 'en-US')}. Enquanto isso, você só pode consultar viagens.`;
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
  const blockedReason = blockedUntil ? describeBlock(blockedUntil) : null;

  return {
    // TODO #9: a consulta de viagens será implementada na US07; aqui só a permissão.
    searchTrips: { allowed: true, reason: null },
    // US08: o detalhe da viagem desliga "Solicitar carona" com este motivo e o RideService recusa o pedido.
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
  private readonly supabase = inject(SUPABASE_CLIENT);
  private readonly rememberMeStorage = inject(RememberMeStorage);
  private readonly errorHandler = inject(ErrorHandler);

  readonly currentUser = signal<User | null>(null);
  readonly currentAccount = signal<MockAuthAccount | null>(null);
  /** Token de acesso do Supabase de quem entrou, ou `null`. */
  readonly accessToken = signal<string | null>(null);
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

  /**
   * Aviso da conta conectada que está bloqueada (RN18) ou com o e-mail pendente (RN03);
   * o bloqueio prevalece. `null` para quem não entrou ou pode dirigir.
   */
  readonly accountNotice = computed<AccountNotice | null>(() => {
    if (!this.isSignedIn()) {
      return null;
    }

    const blockEnd = this.activeBlockEnd();
    if (blockEnd) {
      return { kind: 'blocked', message: describeBlock(blockEnd) };
    }

    return this.isEmailConfirmed()
      ? null
      : { kind: 'email-pending', message: PENDING_EMAIL_NOTICE };
  });

  constructor() {
    // O Supabase renova o token sozinho e avisa quando a sessão acaba (expirou e não renovou).
    const { data } = this.supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        this.clearSession();
      } else if (event === 'TOKEN_REFRESHED' && session && this.isSignedIn()) {
        this.accessToken.set(session.access_token);
      }
    });
    inject(DestroyRef).onDestroy(() => data.subscription.unsubscribe());
  }

  signIn(payload: SignInPayload): Observable<User> {
    const { password, rememberMe } = payload;
    const email = normalizeEmail(payload.email);

    return defer(() => {
      // A gaveta da sessão (CA4) precisa estar escolhida antes de o Supabase gravá-la.
      this.rememberMeStorage.setRememberMe(rememberMe);
      return from(this.supabase.auth.signInWithPassword({ email, password }));
    }).pipe(
      map(({ data, error }) => {
        if (error) {
          throw fromSupabaseSignInError(error);
        }
        if (!data.session) {
          throw createSignInFailedError();
        }
        return data.session;
      }),
      switchMap((session) => this.loadProfile(session)),
      timeout(SIGN_IN_TIMEOUT_MS),
      tap(({ session, user }) => this.startSupabaseSession(session, user)),
      map(({ user }) => user),
      catchError((error: unknown) => throwError(() => normalizeSignInError(error))),
    );
  }

  /**
   * Retoma, ao abrir o app, a sessão guardada pelo Supabase na gaveta do "Lembrar de mim"
   * (CA4). Nunca falha: sem sessão, falha do serviço ou tempo esgotado, a pessoa segue
   * desconectada; defeito interno vai ao ErrorHandler.
   */
  restoreSession(): Observable<void> {
    return defer(() => from(this.supabase.auth.getSession())).pipe(
      switchMap(({ data, error }) => {
        if (error) {
          throw error;
        }
        return data.session ? this.loadProfile(data.session) : EMPTY;
      }),
      timeout(RESTORE_SESSION_TIMEOUT_MS),
      map(({ session, user }) => this.startSupabaseSession(session, user)),
      catchError((error: unknown) => {
        if (!isServiceFailure(error)) {
          this.errorHandler.handleError(error);
        }
        return EMPTY;
      }),
    );
  }

  /**
   * "Sair": encerra a sessão no Supabase e apaga a das duas gavetas, mesmo com
   * "Lembrar de mim" (CA5), e zera os sinais na hora.
   */
  signOut(): void {
    this.clearSession();
    // `local`: apaga a sessão do navegador primeiro e só então revoga no Supabase, então
    // a pessoa sai mesmo sem rede.
    this.supabase.auth
      .signOut({ scope: 'local' })
      .catch((error: unknown) => this.errorHandler.handleError(error));
  }

  // Perfil ligado ao usuário do Supabase; se o cadastro não chegou a gravá-lo, cria
  // com o nome dos metadados (CA10).
  private loadProfile(session: Session): Observable<{ session: Session; user: User }> {
    const supabaseUser = session.user;

    return this.mockAuthData.findUserByAuthUserId(supabaseUser.id).pipe(
      switchMap((user) =>
        user
          ? of(user)
          : this.mockAuthData.createUser({
              firstName: metadataName(supabaseUser, 'firstName'),
              lastName: metadataName(supabaseUser, 'lastName'),
              authUserId: supabaseUser.id,
            }),
      ),
      map((user) => ({ session, user })),
    );
  }

  private startSupabaseSession(session: Session, user: User): void {
    this.startSession(toAccount(session.user), user);
    this.accessToken.set(session.access_token);
  }

  // Único ponto que conecta alguém: crachá, conta e perfil da mesma pessoa, juntos.
  private startSession(account: MockAuthAccount, user: User): void {
    this.signedInAccountId.set(account.id);
    this.currentAccount.set(account);
    this.currentUser.set(user);
  }

  // O avesso de startSession: zera crachá, conta e perfil, e o estado do último envio
  // de confirmação, que fala da conta que saiu. O cadastro pendente deste aparelho
  // (pendingRegistration) fica: é de uma tentativa de cadastro, não da sessão, e
  // apagá-lo faria a nova tentativa duplicar a conta (US01, CA12).
  private clearSession(): void {
    this.signedInAccountId.set(null);
    this.currentAccount.set(null);
    this.currentUser.set(null);
    this.lastDeliveryStatus.set(null);
    this.accessToken.set(null);
  }

  setSimulateDeliveryFailure(shouldFail: boolean): void {
    this.simulateDeliveryFailure.set(shouldFail);
  }

  // TODO #22: pedido de recuperação simulado; na E3 o Supabase Auth envia o e-mail real.
  /**
   * Pede o link de recuperação da senha (US03). Com ou sem conta, responde do mesmo
   * jeito; só a conta existente ganha um link e a mensagem de demonstração (CA1, CA5).
   * A falha simulada, um erro HTTP ou o tempo esgotado viram RESET_REQUEST_FAILED (CA6);
   * defeito interno segue adiante sem disfarce.
   */
  requestPasswordReset(email: string): Observable<PasswordResetRequestResult> {
    return defer(() => {
      if (this.simulateDeliveryFailure()) {
        return throwError(() => createResetRequestFailedError());
      }

      return this.mockAuthData.findAccountByEmail(normalizeEmail(email)).pipe(
        switchMap((account) =>
          account
            ? this.mockAuthData.issuePasswordResetLink(account)
            : of<MockAuthMessage | null>(null),
        ),
        timeout(RESET_REQUEST_TIMEOUT_MS),
        map((demoMessage) => ({ demoMessage })),
        catchError((error: unknown) =>
          throwError(() =>
            error instanceof HttpErrorResponse || error instanceof TimeoutError
              ? createResetRequestFailedError()
              : error,
          ),
        ),
      );
    });
  }

  // TODO #22: conferência simulada do link; na E3 o Supabase Auth valida o link de recuperação.
  /**
   * Diz se o link de recuperação ainda permite trocar a senha (US03 CA4).
   * Um erro HTTP ou o tempo esgotado viram RESET_CHECK_FAILED; defeito interno segue
   * adiante sem disfarce.
   */
  checkPasswordResetToken(token: string): Observable<PasswordResetTokenStatus> {
    return this.mockAuthData.findUsablePasswordResetLink(token).pipe(
      timeout(RESET_CHECK_TIMEOUT_MS),
      map((account): PasswordResetTokenStatus => (account ? 'valid' : 'invalid')),
      catchError((error: unknown) =>
        throwError(() =>
          error instanceof HttpErrorResponse || error instanceof TimeoutError
            ? createResetCheckFailedError()
            : error,
        ),
      ),
    );
  }

  // TODO #22: troca de senha simulada; na E3 o Supabase Auth troca a senha.
  /**
   * Troca a senha pelo link de recuperação, conferido de novo porque pode ter vencido com
   * a tela aberta (US03 CA2, CA4). Não conecta a pessoa.
   * - erro do servidor, ou qualquer falha antes do PATCH: RESET_FAILED, a senha anterior vale (CA6);
   * - conexão caída durante o PATCH ou tempo esgotado: RESET_UNKNOWN, sem afirmar nada (CA9);
   * - defeito interno segue adiante sem disfarce.
   */
  resetPassword(token: string, newPassword: string): Observable<PasswordResetStatus> {
    return this.mockAuthData.findUsablePasswordResetLink(token).pipe(
      switchMap((account) => {
        if (!account) {
          return of<PasswordResetStatus>('invalid');
        }

        return this.mockAuthData.savePasswordReset(account, token, newPassword).pipe(
          map((): PasswordResetStatus => 'reset'),
          catchError((error: unknown) =>
            throwError(() =>
              error instanceof HttpErrorResponse && error.status === 0
                ? createResetUnknownError()
                : error,
            ),
          ),
        );
      }),
      timeout(RESET_PASSWORD_TIMEOUT_MS),
      catchError((error: unknown) => {
        if (error instanceof TimeoutError) {
          return throwError(() => createResetUnknownError());
        }

        return throwError(() =>
          error instanceof HttpErrorResponse ? createResetFailedError() : error,
        );
      }),
    );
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

          // Ramo "created": a pessoa acabou de criar a própria conta com a própria senha,
          // então entra; o cadastro não grava bilhete de sessão no navegador.
          const { authAccount, user } = registration;

          if (this.simulateDeliveryFailure()) {
            this.pendingRegistration = null;
            this.startSession(authAccount, user);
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
              this.startSession(updatedAccount, user);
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
              this.startSession(authAccount, user);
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
