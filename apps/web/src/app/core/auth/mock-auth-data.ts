import { inject, Injectable, InjectionToken } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { catchError, defer, from, map, Observable, of, switchMap, throwError } from 'rxjs';
import {
  AuthError,
  ConfirmationLink,
  ConfirmationResult,
  MockAuthAccount,
  MockAuthMessage,
  PasswordResetLink,
  User,
} from './auth.model';
import { API_BASE_URL } from '../api/api-base-url';
import { AUTH_CLOCK } from './auth-clock';
import { normalizeEmail } from './normalize-email';
import { hashPassword } from './password-hash';

// TODO #22: Mock de dados para autenticação e confirmação no MVP via json-server.
// Na E3 será substituído pela integração com o BaaS Supabase.

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;

export const AUTH_API_URL = new InjectionToken<string>('AUTH_API_URL', {
  providedIn: 'root',
  factory: () => inject(API_BASE_URL),
});

export const AUTH_TOKEN_GENERATOR = new InjectionToken<() => string>('AUTH_TOKEN_GENERATOR', {
  providedIn: 'root',
  factory: () => () => crypto.randomUUID(),
});

export type RegisterAccountStatus = 'created' | 'existing-pending' | 'existing-confirmed';

export interface RegisterAccountResult {
  status: RegisterAccountStatus;
  authAccount: MockAuthAccount;
  user: User;
}

export function createUnknownOutcomeError(): AuthError {
  return {
    code: 'UNKNOWN_OUTCOME',
    message:
      'Não foi possível confirmar se o cadastro foi concluído. Verifique sua conexão e tente novamente. Se a conta já existir, siga a orientação de acesso ou reenvio.',
  };
}

@Injectable({
  providedIn: 'root',
})
export class MockAuthData {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(AUTH_API_URL);
  private readonly clock = inject(AUTH_CLOCK);
  private readonly generateToken = inject(AUTH_TOKEN_GENERATOR);

  createAccount(data: {
    email: string;
    password: string;
    registrationId?: string;
  }): Observable<MockAuthAccount> {
    const normalizedEmail = normalizeEmail(data.email);
    const id = crypto.randomUUID();
    const registrationId = data.registrationId ?? crypto.randomUUID();
    // TODO #22: sal e resumo da senha simulados; na E3 o Supabase Auth guarda a senha.
    const passwordSalt = crypto.randomUUID();

    return defer(() => from(hashPassword(data.password, passwordSalt))).pipe(
      switchMap((passwordHash) => {
        const account: MockAuthAccount = {
          id,
          email: normalizedEmail,
          emailConfirmedAt: null,
          confirmationLinks: [],
          lastMessage: null,
          registrationId,
          passwordSalt,
          passwordHash,
        };

        return this.http.post<MockAuthAccount>(`${this.apiUrl}/mockAuthAccounts`, account);
      }),
    );
  }

  findAccountByEmail(email: string): Observable<MockAuthAccount | null> {
    const params = new HttpParams().set('email', normalizeEmail(email));

    return this.http
      .get<MockAuthAccount[]>(`${this.apiUrl}/mockAuthAccounts`, { params })
      .pipe(map((accounts) => accounts[0] ?? null));
  }

  // TODO #22: retomada da sessão simulada; na E3 o Supabase Auth devolve a sessão e a conta.
  /** Conta pelo id guardado na sessão; conta inexistente (404) volta como `null`. */
  findAccountById(id: string): Observable<MockAuthAccount | null> {
    return this.http
      .get<MockAuthAccount>(`${this.apiUrl}/mockAuthAccounts/${encodeURIComponent(id)}`)
      .pipe(
        catchError((error: unknown) =>
          error instanceof HttpErrorResponse && error.status === 404
            ? of(null)
            : throwError(() => error),
        ),
      );
  }

  findUserByAuthUserId(authUserId: string): Observable<User | null> {
    const params = new HttpParams().set('authUserId', authUserId);

    return this.http
      .get<User[]>(`${this.apiUrl}/users`, { params })
      .pipe(map((users) => users[0] ?? null));
  }

  createUser(data: { firstName: string; lastName: string; authUserId: string }): Observable<User> {
    const id = crypto.randomUUID();
    const user: User = {
      id,
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      authUserId: data.authUserId,
      recoveryStreak: 0,
      infractionCount: 0,
      blockCount: 0,
    };

    return this.http.post<User>(`${this.apiUrl}/users`, user);
  }

  registerOrReconcileAccount(data: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    registrationId?: string;
  }): Observable<RegisterAccountResult> {
    const normalizedEmail = normalizeEmail(data.email);

    return this.http.get<MockAuthAccount[]>(`${this.apiUrl}/mockAuthAccounts`).pipe(
      switchMap((accounts) => {
        const existingAccount = accounts.find(
          (account) =>
            normalizeEmail(account.email) === normalizedEmail ||
            (!!data.registrationId && account.registrationId === data.registrationId),
        );

        if (!existingAccount) {
          return this.createAccount({
            email: normalizedEmail,
            password: data.password,
            registrationId: data.registrationId,
          }).pipe(
            switchMap((authAccount) =>
              this.createUser({
                firstName: data.firstName,
                lastName: data.lastName,
                authUserId: authAccount.id,
              }).pipe(
                map((user) => ({
                  status: 'created' as const,
                  authAccount,
                  user,
                })),
              ),
            ),
            // Uma gravação já iniciada sem resposta impede afirmar se a conta
            // ou o perfil foram persistidos (CA12).
            catchError(() => throwError(() => createUnknownOutcomeError())),
          );
        }

        const existingStatus: RegisterAccountStatus = existingAccount.emailConfirmedAt
          ? 'existing-confirmed'
          : 'existing-pending';

        return this.reconcileUserForAccount(existingAccount, existingStatus, data).pipe(
          catchError(() => throwError(() => createUnknownOutcomeError())),
        );
      }),
    );
  }

  private reconcileUserForAccount(
    account: MockAuthAccount,
    status: RegisterAccountStatus,
    data: { firstName: string; lastName: string },
  ): Observable<RegisterAccountResult> {
    return this.http.get<User[]>(`${this.apiUrl}/users`).pipe(
      switchMap((users) => {
        const existingUser = users.find((user) => user.authUserId === account.id);
        if (existingUser) {
          return of<RegisterAccountResult>({
            status,
            authAccount: account,
            user: existingUser,
          });
        }

        return this.createUser({
          firstName: data.firstName,
          lastName: data.lastName,
          authUserId: account.id,
        }).pipe(
          map((user) => ({
            status,
            authAccount: account,
            user,
          })),
        );
      }),
    );
  }

  sendConfirmationMessage(account: MockAuthAccount): Observable<MockAuthAccount> {
    return this.publishConfirmationMessage(account);
  }

  resendConfirmationMessage(account: MockAuthAccount): Observable<MockAuthAccount> {
    return this.publishConfirmationMessage(account);
  }

  resendConfirmationByToken(token: string): Observable<MockAuthAccount | null> {
    // TODO #22: o json-server não filtra arrays aninhados; a migração para o
    // Supabase deve localizar o link pelo token sem trazer todas as contas ao navegador.
    return this.http.get<MockAuthAccount[]>(`${this.apiUrl}/mockAuthAccounts`).pipe(
      switchMap((accounts) => {
        const account = accounts.find((candidate) =>
          candidate.confirmationLinks.some((link) => link.token === token),
        );

        if (!account) {
          return of<MockAuthAccount | null>(null);
        }

        if (account.emailConfirmedAt) {
          return of<MockAuthAccount | null>(account);
        }

        return this.resendConfirmationMessage(account);
      }),
    );
  }

  private publishConfirmationMessage(account: MockAuthAccount): Observable<MockAuthAccount> {
    const now = this.clock();
    const issuedAt = now.toISOString();
    const expiresAt = new Date(now.getTime() + TWENTY_FOUR_HOURS_MS).toISOString();
    const token = this.generateToken();

    const newLink: ConfirmationLink = {
      token,
      issuedAt,
      expiresAt,
      status: 'active',
    };

    const confirmationLinks = account.confirmationLinks.map((link) =>
      link.status === 'active' ? { ...link, status: 'superseded' as const } : link,
    );

    const lastMessage: MockAuthMessage = {
      recipient: account.email,
      link: `/auth/confirm-email?token=${token}`,
      sentAt: issuedAt,
    };

    return this.http.patch<MockAuthAccount>(`${this.apiUrl}/mockAuthAccounts/${account.id}`, {
      confirmationLinks: [...confirmationLinks, newLink],
      lastMessage,
    });
  }

  // TODO #22: envio simulado do link de recuperação; na E3 o Supabase Auth envia o e-mail.
  /**
   * Emite um link de recuperação válido por 1 hora e substitui os ativos, num único PATCH.
   * A mensagem não é gravada: volta para a caixa de demonstração da tela (US03 CA1).
   */
  issuePasswordResetLink(account: MockAuthAccount): Observable<MockAuthMessage> {
    const now = this.clock();
    const issuedAt = now.toISOString();
    const token = this.generateToken();

    const newLink: PasswordResetLink = {
      token,
      issuedAt,
      expiresAt: new Date(now.getTime() + ONE_HOUR_MS).toISOString(),
      status: 'active',
    };

    const passwordResetLinks = (account.passwordResetLinks ?? []).map((link) =>
      link.status === 'active' ? { ...link, status: 'superseded' as const } : link,
    );

    return this.http
      .patch<MockAuthAccount>(`${this.apiUrl}/mockAuthAccounts/${account.id}`, {
        passwordResetLinks: [...passwordResetLinks, newLink],
      })
      .pipe(
        map(() => ({
          recipient: account.email,
          link: `/auth/reset-password?token=${token}`,
          sentAt: issuedAt,
        })),
      );
  }

  /**
   * Conta dona do link de recuperação, só se o link ainda vale: `active` e emitido há
   * menos de 1 hora. Token vazio, desconhecido, substituído, usado ou vencido dá `null` (US03 CA4).
   */
  findUsablePasswordResetLink(token: string): Observable<MockAuthAccount | null> {
    if (!token) {
      return of(null);
    }

    // TODO #22: o json-server não filtra arrays aninhados; a migração para o
    // Supabase deve localizar o link pelo token sem trazer todas as contas ao navegador.
    return this.http.get<MockAuthAccount[]>(`${this.apiUrl}/mockAuthAccounts`).pipe(
      map((accounts) => {
        const now = this.clock().getTime();

        return (
          accounts.find((account) =>
            (account.passwordResetLinks ?? []).some(
              (link) =>
                link.token === token &&
                link.status === 'active' &&
                now < new Date(link.expiresAt).getTime(),
            ),
          ) ?? null
        );
      }),
    );
  }

  // TODO #22: troca de senha simulada; na E3 o Supabase Auth troca a senha.
  /**
   * Grava, num único PATCH, sal novo, resumo novo e o link como `used`, para que nunca
   * fique link usado sem senha trocada. Não toca em `emailConfirmedAt` nem `blockedUntil` (US03 CA2, CA3).
   */
  savePasswordReset(
    account: MockAuthAccount,
    token: string,
    newPassword: string,
  ): Observable<MockAuthAccount> {
    const passwordSalt = crypto.randomUUID();

    return defer(() => from(hashPassword(newPassword, passwordSalt))).pipe(
      switchMap((passwordHash) =>
        this.http.patch<MockAuthAccount>(`${this.apiUrl}/mockAuthAccounts/${account.id}`, {
          passwordSalt,
          passwordHash,
          passwordResetLinks: (account.passwordResetLinks ?? []).map((link) =>
            link.token === token ? { ...link, status: 'used' as const } : link,
          ),
        }),
      ),
    );
  }

  confirmEmail(token: string): Observable<ConfirmationResult> {
    // TODO #22: o json-server não filtra arrays aninhados; a migração para o
    // Supabase deve localizar o link pelo token sem trazer todas as contas ao navegador.
    return this.http.get<MockAuthAccount[]>(`${this.apiUrl}/mockAuthAccounts`).pipe(
      switchMap((accounts) => {
        let match: { account: MockAuthAccount; link: ConfirmationLink } | null = null;

        for (const account of accounts) {
          const link = account.confirmationLinks.find((candidate) => candidate.token === token);
          if (link) {
            match = { account, link };
            break;
          }
        }

        if (!match) {
          return of<ConfirmationResult>({ status: 'invalid', account: null });
        }

        const { account, link } = match;

        if (link.status === 'used') {
          return of<ConfirmationResult>({ status: 'already-confirmed', account });
        }

        if (link.status !== 'active') {
          return of<ConfirmationResult>({ status: 'invalid', account: null });
        }

        if (account.emailConfirmedAt) {
          return of<ConfirmationResult>({ status: 'already-confirmed', account });
        }

        const now = this.clock();
        if (now.getTime() >= new Date(link.expiresAt).getTime()) {
          return of<ConfirmationResult>({ status: 'invalid', account: null });
        }

        const emailConfirmedAt = now.toISOString();
        const confirmationLinks = account.confirmationLinks.map((candidate) =>
          candidate.token === token ? { ...candidate, status: 'used' as const } : candidate,
        );

        return this.http
          .patch<MockAuthAccount>(`${this.apiUrl}/mockAuthAccounts/${account.id}`, {
            emailConfirmedAt,
            confirmationLinks,
          })
          .pipe(map((saved) => ({ status: 'confirmed' as const, account: saved })));
      }),
    );
  }
}
