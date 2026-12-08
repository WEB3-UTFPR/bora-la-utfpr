import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { AUTH_CLOCK } from './auth-clock';
import {
  AUTH_API_URL,
  AUTH_TOKEN_GENERATOR,
  MockAuthData,
  RegisterAccountResult,
} from './mock-auth-data';
import {
  AuthError,
  ConfirmationLink,
  ConfirmationResult,
  ConfirmationStatus,
  MockAuthAccount,
  MockAuthMessage,
  PasswordResetLink,
  User,
} from './auth.model';
import { hashPassword } from './password-hash';
import { API_BASE_URL } from '../api/api-base-url';

describe('MockAuthData', () => {
  let service: MockAuthData;
  let httpMock: HttpTestingController;
  const baseUrl = 'http://localhost:3000';
  const fixedNow = new Date('2026-11-27T12:00:00.000Z');
  const fixedToken = 'token-fixo-123';
  let currentNow: Date;
  let generatedToken: string;

  beforeEach(() => {
    currentNow = fixedNow;
    generatedToken = fixedToken;

    TestBed.configureTestingModule({
      providers: [
        MockAuthData,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AUTH_API_URL, useValue: baseUrl },
        { provide: AUTH_CLOCK, useValue: () => currentNow },
        { provide: AUTH_TOKEN_GENERATOR, useValue: () => generatedToken },
      ],
    });

    service = TestBed.inject(MockAuthData);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('createAccount', () => {
    it('should POST mockAuthAccounts with normalized email and null emailConfirmedAt', async () => {
      let createdAccount: MockAuthAccount | undefined;

      service
        .createAccount({ email: '  Test.User@Exemplo.com  ', password: 'senhaSegura123' })
        .subscribe((account) => {
          createdAccount = account;
        });

      const req = await vi.waitFor(() => httpMock.expectOne(`${baseUrl}/mockAuthAccounts`));
      expect(req.request.method).toBe('POST');
      expect(req.request.body.email).toBe('test.user@exemplo.com');
      expect(req.request.body.emailConfirmedAt).toBeNull();
      expect(req.request.body.confirmationLinks).toEqual([]);
      expect(req.request.body.lastMessage).toBeNull();
      expect(req.request.body.password).toBeUndefined();

      req.flush(req.request.body);
      expect(createdAccount?.email).toBe('test.user@exemplo.com');
    });

    it('should store a salted password digest instead of the password (CA10)', async () => {
      service.createAccount({ email: 'ana@exemplo.com', password: 'senhaSegura123' }).subscribe();

      const req = await vi.waitFor(() => httpMock.expectOne(`${baseUrl}/mockAuthAccounts`));
      const body = req.request.body as MockAuthAccount & { password?: unknown };

      expect(body.passwordSalt).toEqual(expect.any(String));
      expect(body.passwordSalt).not.toBe('');
      expect(body.passwordHash).toBe(await hashPassword('senhaSegura123', body.passwordSalt!));
      expect(body.password).toBeUndefined();
      expect(JSON.stringify(body)).not.toContain('senhaSegura123');

      req.flush(body);
    });

    it('should generate a different salt for each account (CA10)', async () => {
      service.createAccount({ email: 'ana@exemplo.com', password: 'senhaSegura123' }).subscribe();
      const first = await vi.waitFor(() => httpMock.expectOne(`${baseUrl}/mockAuthAccounts`));
      first.flush(first.request.body);

      service.createAccount({ email: 'bia@exemplo.com', password: 'senhaSegura123' }).subscribe();
      const second = await vi.waitFor(() => httpMock.expectOne(`${baseUrl}/mockAuthAccounts`));
      second.flush(second.request.body);

      expect(second.request.body.passwordSalt).not.toBe(first.request.body.passwordSalt);
      expect(second.request.body.passwordHash).not.toBe(first.request.body.passwordHash);
    });
  });

  describe('findAccountByEmail (US02 — entrar)', () => {
    const account: MockAuthAccount = {
      id: 'auth-demo-driver',
      email: 'motorista@demo.boralautfpr.com.br',
      emailConfirmedAt: '2026-11-27T12:00:00.000Z',
      confirmationLinks: [],
      lastMessage: null,
      registrationId: 'reg-auth-demo-driver',
      passwordSalt: 'sal',
      passwordHash: 'resumo',
    };

    it('should GET mockAuthAccounts filtered by the normalized email and return the account', () => {
      let found: MockAuthAccount | null | undefined;
      service.findAccountByEmail('  Motorista@Demo.BoraLaUTFPR.com.br ').subscribe((result) => {
        found = result;
      });

      const req = httpMock.expectOne(
        (request) =>
          request.url === `${baseUrl}/mockAuthAccounts` &&
          request.params.get('email') === 'motorista@demo.boralautfpr.com.br',
      );
      expect(req.request.method).toBe('GET');
      req.flush([account]);

      expect(found).toEqual(account);
    });

    it('should return null when no account has the email', () => {
      let found: MockAuthAccount | null | undefined;
      service.findAccountByEmail('ninguem@exemplo.com').subscribe((result) => {
        found = result;
      });

      httpMock
        .expectOne(
          (request) =>
            request.url === `${baseUrl}/mockAuthAccounts` &&
            request.params.get('email') === 'ninguem@exemplo.com',
        )
        .flush([]);

      expect(found).toBeNull();
    });
  });

  describe('findAccountById (US02 — retomar a sessão)', () => {
    const account: MockAuthAccount = {
      id: 'auth-demo-driver',
      email: 'motorista@demo.boralautfpr.com.br',
      emailConfirmedAt: '2026-11-27T12:00:00.000Z',
      confirmationLinks: [],
      lastMessage: null,
      registrationId: 'reg-auth-demo-driver',
    };

    it('should GET mockAuthAccounts/:id and return the account', () => {
      let found: MockAuthAccount | null | undefined;
      service.findAccountById('auth-demo-driver').subscribe((result) => {
        found = result;
      });

      const req = httpMock.expectOne(`${baseUrl}/mockAuthAccounts/auth-demo-driver`);
      expect(req.request.method).toBe('GET');
      req.flush(account);

      expect(found).toEqual(account);
    });

    it('should return null when the account does not exist (404)', () => {
      let found: MockAuthAccount | null | undefined;
      service.findAccountById('auth-apagada').subscribe((result) => {
        found = result;
      });

      httpMock
        .expectOne(`${baseUrl}/mockAuthAccounts/auth-apagada`)
        .flush('Not Found', { status: 404, statusText: 'Not Found' });

      expect(found).toBeNull();
    });

    it('should let other errors through', () => {
      let caught: unknown;
      service.findAccountById('auth-demo-driver').subscribe({
        error: (error: unknown) => (caught = error),
      });

      httpMock
        .expectOne(`${baseUrl}/mockAuthAccounts/auth-demo-driver`)
        .flush('Erro', { status: 500, statusText: 'Internal Server Error' });

      expect(caught).toBeInstanceOf(HttpErrorResponse);
      expect((caught as HttpErrorResponse).status).toBe(500);
    });

    it('should encode the id so a stored value cannot point to another resource', () => {
      service.findAccountById('../users').subscribe();

      httpMock
        .expectOne(`${baseUrl}/mockAuthAccounts/..%2Fusers`)
        .flush('Not Found', { status: 404, statusText: 'Not Found' });
    });
  });

  describe('findUserByAuthUserId (US02 — entrar)', () => {
    it('should GET users filtered by authUserId and return the profile', () => {
      const user: User = {
        id: 'user-demo-1',
        firstName: 'Marina',
        lastName: 'Demo',
        authUserId: 'auth-demo-driver',
        recoveryStreak: 0,
        infractionCount: 0,
        blockCount: 0,
      };
      let found: User | null | undefined;
      service.findUserByAuthUserId('auth-demo-driver').subscribe((result) => {
        found = result;
      });

      const req = httpMock.expectOne(
        (request) =>
          request.url === `${baseUrl}/users` &&
          request.params.get('authUserId') === 'auth-demo-driver',
      );
      expect(req.request.method).toBe('GET');
      req.flush([user]);

      expect(found).toEqual(user);
    });

    it('should return null when the account has no profile', () => {
      let found: User | null | undefined;
      service.findUserByAuthUserId('auth-sem-perfil').subscribe((result) => {
        found = result;
      });

      httpMock
        .expectOne(
          (request) =>
            request.url === `${baseUrl}/users` &&
            request.params.get('authUserId') === 'auth-sem-perfil',
        )
        .flush([]);

      expect(found).toBeNull();
    });
  });

  describe('createUser', () => {
    it('should POST users with zeroed counters and linked authUserId as passenger profile', () => {
      let createdUser: User | undefined;

      service
        .createUser({
          firstName: '  João  ',
          lastName: '  Silva  ',
          authUserId: 'auth-123',
        })
        .subscribe((user) => {
          createdUser = user;
        });

      const req = httpMock.expectOne(`${baseUrl}/users`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body.firstName).toBe('João');
      expect(req.request.body.lastName).toBe('Silva');
      expect(req.request.body.authUserId).toBe('auth-123');
      expect(req.request.body.recoveryStreak).toBe(0);
      expect(req.request.body.infractionCount).toBe(0);
      expect(req.request.body.blockCount).toBe(0);
      expect(req.request.body.password).toBeUndefined();

      req.flush(req.request.body);
      expect(createdUser?.firstName).toBe('João');
      expect(createdUser?.recoveryStreak).toBe(0);
    });
  });

  describe('sendConfirmationMessage', () => {
    it('should PATCH mockAuthAccounts with active 24h confirmation link and lastMessage', () => {
      const account: MockAuthAccount = {
        id: 'acc-1',
        email: 'ana@exemplo.com',
        emailConfirmedAt: null,
        confirmationLinks: [],
        lastMessage: null,
        registrationId: 'reg-1',
      };

      let updatedAccount: MockAuthAccount | undefined;
      service.sendConfirmationMessage(account).subscribe((acc) => {
        updatedAccount = acc;
      });

      const req = httpMock.expectOne(`${baseUrl}/mockAuthAccounts/acc-1`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body.confirmationLinks).toEqual([
        {
          token: fixedToken,
          issuedAt: '2026-11-27T12:00:00.000Z',
          expiresAt: '2026-11-28T12:00:00.000Z',
          status: 'active',
        },
      ]);
      expect(req.request.body.lastMessage).toEqual({
        recipient: 'ana@exemplo.com',
        link: `/auth/confirm-email?token=${fixedToken}`,
        sentAt: '2026-11-27T12:00:00.000Z',
      });

      const responseAccount: MockAuthAccount = {
        ...account,
        ...req.request.body,
      };
      req.flush(responseAccount);

      expect(updatedAccount).toEqual(responseAccount);
    });
  });

  describe('confirmEmail', () => {
    const usedLink: ConfirmationLink = {
      token: 'tok-used',
      issuedAt: '2026-11-27T10:00:00.000Z',
      expiresAt: '2026-11-28T10:00:00.000Z',
      status: 'used',
    };

    const activeAccount = (
      linkOverrides: Partial<ConfirmationLink> = {},
      accountOverrides: Partial<MockAuthAccount> = {},
    ): MockAuthAccount => ({
      id: 'acc-confirm',
      email: 'ana@exemplo.com',
      emailConfirmedAt: null,
      confirmationLinks: [
        {
          token: 'tok-active',
          issuedAt: '2026-11-27T11:00:00.000Z',
          expiresAt: '2026-11-28T11:00:00.000Z',
          status: 'active',
          ...linkOverrides,
        },
      ],
      lastMessage: null,
      registrationId: 'reg-confirm',
      ...accountOverrides,
    });

    interface ConfirmationCase {
      label: string;
      token: string;
      account: MockAuthAccount;
      expectedStatus: ConfirmationStatus;
    }

    const confirmationCases: ConfirmationCase[] = [
      {
        label: 'an active link issued less than 24 hours ago',
        token: 'tok-active',
        account: activeAccount(),
        expectedStatus: 'confirmed',
      },
      {
        label: 'an unknown token',
        token: 'tok-unknown',
        account: activeAccount(),
        expectedStatus: 'invalid',
      },
      {
        label: 'a link issued exactly 24 hours ago',
        token: 'tok-active',
        account: activeAccount({
          issuedAt: '2026-11-26T12:00:00.000Z',
          expiresAt: '2026-11-27T12:00:00.000Z',
        }),
        expectedStatus: 'invalid',
      },
      {
        label: 'a link older than 24 hours',
        token: 'tok-active',
        account: activeAccount({
          issuedAt: '2026-11-26T11:00:00.000Z',
          expiresAt: '2026-11-27T11:00:00.000Z',
        }),
        expectedStatus: 'invalid',
      },
      {
        label: 'a link superseded by a resend',
        token: 'tok-active',
        account: activeAccount({ status: 'superseded' }),
        expectedStatus: 'invalid',
      },
    ];

    it.each(confirmationCases)('should interpret $label', ({ token, account, expectedStatus }) => {
      let result: ConfirmationResult | undefined;

      service.confirmEmail(token).subscribe((res) => {
        result = res;
      });

      const getRequest = httpMock.expectOne(`${baseUrl}/mockAuthAccounts`);
      expect(getRequest.request.method).toBe('GET');
      getRequest.flush([account]);

      if (expectedStatus === 'confirmed') {
        const patchRequest = httpMock.expectOne(`${baseUrl}/mockAuthAccounts/acc-confirm`);
        expect(patchRequest.request.method).toBe('PATCH');
        // Corpo inteiro: confirma apenas o e-mail e consome o link, sem papel de motorista.
        expect(patchRequest.request.body).toEqual({
          emailConfirmedAt: fixedNow.toISOString(),
          confirmationLinks: [{ ...account.confirmationLinks[0], status: 'used' }],
        });

        patchRequest.flush({ ...account, ...patchRequest.request.body });

        expect(result?.status).toBe('confirmed');
        expect(result?.account?.emailConfirmedAt).toBe(fixedNow.toISOString());
        return;
      }

      httpMock.expectNone(`${baseUrl}/mockAuthAccounts/acc-confirm`);
      expect(result).toEqual({ status: expectedStatus, account: null });
    });

    it('should report an already-confirmed email for a used link without writing', () => {
      const account: MockAuthAccount = activeAccount(usedLink, {
        emailConfirmedAt: '2026-11-27T10:00:00.000Z',
      });
      let result: ConfirmationResult | undefined;

      service.confirmEmail('tok-used').subscribe((res) => {
        result = res;
      });

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([account]);
      httpMock.expectNone(`${baseUrl}/mockAuthAccounts/acc-confirm`);

      expect(result?.status).toBe('already-confirmed');
      expect(result?.account).toEqual(account);
    });

    it('should not rewrite a confirmed account when another active link is opened', () => {
      const secondActiveLink: ConfirmationLink = {
        token: 'tok-active-2',
        issuedAt: '2026-11-27T11:30:00.000Z',
        expiresAt: '2026-11-28T11:30:00.000Z',
        status: 'active',
      };
      const account = activeAccount(
        {},
        {
          emailConfirmedAt: '2026-11-27T10:00:00.000Z',
          confirmationLinks: [usedLink, secondActiveLink],
        },
      );
      let result: ConfirmationResult | undefined;

      service.confirmEmail('tok-active-2').subscribe((res) => {
        result = res;
      });

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([account]);
      httpMock.expectNone(`${baseUrl}/mockAuthAccounts/acc-confirm`);

      expect(result).toEqual({ status: 'already-confirmed', account });
    });
  });

  describe('resendConfirmationMessage (CA5 & CA9 — reenvio concluído)', () => {
    const previousActiveLink: ConfirmationLink = {
      token: 'tok-old',
      issuedAt: '2026-11-27T12:00:00.000Z',
      expiresAt: '2026-11-28T12:00:00.000Z',
      status: 'active',
    };

    const usedLink: ConfirmationLink = {
      token: 'tok-used',
      issuedAt: '2026-11-26T12:00:00.000Z',
      expiresAt: '2026-11-27T12:00:00.000Z',
      status: 'used',
    };

    const pendingAccount = (): MockAuthAccount => ({
      id: 'acc-resend',
      email: 'ana@exemplo.com',
      emailConfirmedAt: null,
      confirmationLinks: [previousActiveLink, usedLink],
      lastMessage: {
        recipient: 'ana@exemplo.com',
        link: '/auth/confirm-email?token=tok-old',
        sentAt: '2026-11-27T12:00:00.000Z',
      },
      registrationId: 'reg-resend',
    });

    it('should supersede the previous active link and publish a new 24h link in a single PATCH', () => {
      const account = pendingAccount();
      currentNow = new Date('2026-11-28T13:00:00.000Z');
      generatedToken = 'tok-new';

      let updatedAccount: MockAuthAccount | undefined;
      service.resendConfirmationMessage(account).subscribe((saved) => {
        updatedAccount = saved;
      });

      const req = httpMock.expectOne(`${baseUrl}/mockAuthAccounts/acc-resend`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({
        confirmationLinks: [
          { ...previousActiveLink, status: 'superseded' },
          usedLink,
          {
            token: 'tok-new',
            issuedAt: '2026-11-28T13:00:00.000Z',
            expiresAt: '2026-11-29T13:00:00.000Z',
            status: 'active',
          },
        ],
        lastMessage: {
          recipient: 'ana@exemplo.com',
          link: '/auth/confirm-email?token=tok-new',
          sentAt: '2026-11-28T13:00:00.000Z',
        },
      });

      req.flush({ ...account, ...req.request.body });
      expect(updatedAccount?.lastMessage?.link).toBe('/auth/confirm-email?token=tok-new');
      expect(updatedAccount?.emailConfirmedAt).toBeNull();
      httpMock.expectNone(`${baseUrl}/mockAuthAccounts`);
    });
  });

  describe('resendConfirmationByToken (CA5 — recuperação a partir do link)', () => {
    const account: MockAuthAccount = {
      id: 'acc-token',
      email: 'bia@exemplo.com',
      emailConfirmedAt: null,
      confirmationLinks: [
        {
          token: 'tok-expired',
          issuedAt: '2026-11-26T12:00:00.000Z',
          expiresAt: '2026-11-27T12:00:00.000Z',
          status: 'active',
        },
      ],
      lastMessage: {
        recipient: 'bia@exemplo.com',
        link: '/auth/confirm-email?token=tok-expired',
        sentAt: '2026-11-26T12:00:00.000Z',
      },
      registrationId: 'reg-token',
    };

    it('should locate the account by token and publish a new link', () => {
      generatedToken = 'tok-new';

      let savedAccount: MockAuthAccount | null | undefined;
      service.resendConfirmationByToken('tok-expired').subscribe((saved) => {
        savedAccount = saved;
      });

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([account]);

      const req = httpMock.expectOne(`${baseUrl}/mockAuthAccounts/acc-token`);
      expect(req.request.method).toBe('PATCH');
      req.flush({ ...account, ...req.request.body });

      expect(savedAccount?.lastMessage?.link).toBe('/auth/confirm-email?token=tok-new');
      expect(savedAccount?.confirmationLinks.map((link) => link.status)).toEqual([
        'superseded',
        'active',
      ]);
    });

    it('should return null for an unknown token without writing', () => {
      let savedAccount: MockAuthAccount | null | undefined;
      service.resendConfirmationByToken('tok-unknown').subscribe((saved) => {
        savedAccount = saved;
      });

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([account]);
      httpMock.expectNone(`${baseUrl}/mockAuthAccounts/acc-token`);

      expect(savedAccount).toBeNull();
    });

    it('should not resend a link for an already-confirmed account', () => {
      const confirmedAccount: MockAuthAccount = {
        ...account,
        emailConfirmedAt: '2026-11-27T10:00:00.000Z',
      };

      let savedAccount: MockAuthAccount | null | undefined;
      service.resendConfirmationByToken('tok-expired').subscribe((saved) => {
        savedAccount = saved;
      });

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([confirmedAccount]);
      httpMock.expectNone(`${baseUrl}/mockAuthAccounts/acc-token`);

      expect(savedAccount).toEqual(confirmedAccount);
    });
  });

  describe('registerOrReconcileAccount (CA7 — prevenção de duplicação e reconciliação parcial)', () => {
    const existingAccount: MockAuthAccount = {
      id: 'acc-existing',
      email: 'ana@exemplo.com',
      emailConfirmedAt: null,
      confirmationLinks: [],
      lastMessage: null,
      registrationId: 'reg-existing',
    };

    const existingUser: User = {
      id: 'usr-existing',
      firstName: 'Ana',
      lastName: 'Silva',
      authUserId: 'acc-existing',
      recoveryStreak: 0,
      infractionCount: 0,
      blockCount: 0,
    };

    it('should create account and user when email does not exist yet', async () => {
      let result: RegisterAccountResult | undefined;

      service
        .registerOrReconcileAccount({
          firstName: 'Ana',
          lastName: 'Silva',
          password: 'senhaSegura123',
          email: '  Ana.Nova@Exemplo.com  ',
        })
        .subscribe((res) => {
          result = res;
        });

      const getAccountsReq = httpMock.expectOne(`${baseUrl}/mockAuthAccounts`);
      expect(getAccountsReq.request.method).toBe('GET');
      getAccountsReq.flush([existingAccount]);

      const postAccountReq = await vi.waitFor(() =>
        httpMock.expectOne(`${baseUrl}/mockAuthAccounts`),
      );
      expect(postAccountReq.request.method).toBe('POST');
      expect(postAccountReq.request.body.email).toBe('ana.nova@exemplo.com');
      const createdAccount: MockAuthAccount = postAccountReq.request.body;
      // CA10: a conta guarda o resumo com sal, nunca a senha.
      expect(createdAccount.passwordHash).toBe(
        await hashPassword('senhaSegura123', createdAccount.passwordSalt!),
      );
      expect(postAccountReq.request.body.password).toBeUndefined();
      postAccountReq.flush(createdAccount);

      const postUserReq = httpMock.expectOne(`${baseUrl}/users`);
      expect(postUserReq.request.method).toBe('POST');
      expect(postUserReq.request.body.authUserId).toBe(createdAccount.id);
      // CA10: o perfil não recebe a senha nem o resumo.
      expect(postUserReq.request.body.password).toBeUndefined();
      expect(postUserReq.request.body.passwordHash).toBeUndefined();
      expect(postUserReq.request.body.passwordSalt).toBeUndefined();
      const createdUser: User = postUserReq.request.body;
      postUserReq.flush(createdUser);

      expect(result).toEqual({
        status: 'created',
        authAccount: createdAccount,
        user: createdUser,
      });
    });

    it('should detect duplicate email with case/whitespace variations without creating a second account or user', () => {
      let result: RegisterAccountResult | undefined;

      service
        .registerOrReconcileAccount({
          firstName: 'Ana',
          lastName: 'Silva',
          password: 'senhaSegura123',
          email: '  ANA@EXEMPLO.COM  ',
        })
        .subscribe((res) => {
          result = res;
        });

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([existingAccount]);

      const getUsersReq = httpMock.expectOne(`${baseUrl}/users`);
      expect(getUsersReq.request.method).toBe('GET');
      getUsersReq.flush([existingUser]);

      httpMock.expectNone(`${baseUrl}/mockAuthAccounts`);
      httpMock.expectNone(`${baseUrl}/users`);

      expect(result).toEqual({
        status: 'existing-pending',
        authAccount: existingAccount,
        user: existingUser,
      });
    });

    it('should return existing-confirmed when existing account already has emailConfirmedAt', () => {
      const confirmedAccount: MockAuthAccount = {
        ...existingAccount,
        emailConfirmedAt: '2026-11-27T12:00:00.000Z',
      };
      let result: RegisterAccountResult | undefined;

      service
        .registerOrReconcileAccount({
          firstName: 'Ana',
          lastName: 'Silva',
          password: 'senhaSegura123',
          email: 'ana@exemplo.com',
        })
        .subscribe((res) => {
          result = res;
        });

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([confirmedAccount]);
      httpMock.expectOne(`${baseUrl}/users`).flush([existingUser]);

      expect(result).toEqual({
        status: 'existing-confirmed',
        authAccount: confirmedAccount,
        user: existingUser,
      });
    });

    it('should report an unknown outcome when a write loses its response after the account was persisted', async () => {
      let caughtError: AuthError | undefined;
      service
        .registerOrReconcileAccount({
          firstName: 'Ana',
          lastName: 'Silva',
          password: 'senhaSegura123',
          email: 'ana@exemplo.com',
          registrationId: 'reg-attempt',
        })
        .subscribe({
          error: (error: AuthError) => {
            caughtError = error;
          },
        });

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([]);

      const postAccountReq = await vi.waitFor(() =>
        httpMock.expectOne(`${baseUrl}/mockAuthAccounts`),
      );
      const persistedAccount: MockAuthAccount = {
        ...existingAccount,
        id: 'acc-partial',
        registrationId: 'reg-attempt',
      };
      postAccountReq.flush(persistedAccount);

      httpMock
        .expectOne(`${baseUrl}/users`)
        .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

      expect(caughtError?.code).toBe('UNKNOWN_OUTCOME');
      expect(caughtError?.message).toContain('Não foi possível confirmar');
      expect(caughtError?.message).not.toContain('falhou');
    });

    it('should reconcile a partial account after an unknown outcome without creating a second account', () => {
      let result: RegisterAccountResult | undefined;
      service
        .registerOrReconcileAccount({
          firstName: 'Ana',
          lastName: 'Silva',
          password: 'senhaSegura123',
          email: 'ana@exemplo.com',
          registrationId: 'reg-attempt',
        })
        .subscribe((res) => {
          result = res;
        });

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([existingAccount]);

      const getUsersReq = httpMock.expectOne(`${baseUrl}/users`);
      getUsersReq.flush([]);

      const postUserReq = httpMock.expectOne(`${baseUrl}/users`);
      expect(postUserReq.request.method).toBe('POST');
      expect(postUserReq.request.body.authUserId).toBe(existingAccount.id);
      const createdUser: User = postUserReq.request.body;
      postUserReq.flush(createdUser);

      httpMock.expectNone(`${baseUrl}/mockAuthAccounts`);

      expect(result).toEqual({
        status: 'existing-pending',
        authAccount: existingAccount,
        user: createdUser,
      });
    });

    it('should reconcile a partially persisted account without profile by creating only the missing user', () => {
      let result: RegisterAccountResult | undefined;

      service
        .registerOrReconcileAccount({
          firstName: 'Ana',
          lastName: 'Silva',
          password: 'senhaSegura123',
          email: 'ana@exemplo.com',
        })
        .subscribe((res) => {
          result = res;
        });

      httpMock.expectOne(`${baseUrl}/mockAuthAccounts`).flush([existingAccount]);
      httpMock.expectOne(`${baseUrl}/users`).flush([]);

      const postUserReq = httpMock.expectOne(`${baseUrl}/users`);
      expect(postUserReq.request.method).toBe('POST');
      expect(postUserReq.request.body.authUserId).toBe(existingAccount.id);
      const createdUser: User = postUserReq.request.body;
      postUserReq.flush(createdUser);

      expect(result).toEqual({
        status: 'existing-pending',
        authAccount: existingAccount,
        user: createdUser,
      });
    });
  });

  describe('issuePasswordResetLink (US03 CA1 — pedir o link de recuperação)', () => {
    const previousActiveLink: PasswordResetLink = {
      token: 'reset-old',
      issuedAt: '2026-11-27T11:30:00.000Z',
      expiresAt: '2026-11-27T12:30:00.000Z',
      status: 'active',
    };

    const usedLink: PasswordResetLink = {
      token: 'reset-used',
      issuedAt: '2026-11-26T12:00:00.000Z',
      expiresAt: '2026-11-26T13:00:00.000Z',
      status: 'used',
    };

    const confirmationMessage = {
      recipient: 'ana@exemplo.com',
      link: '/auth/confirm-email?token=tok-confirm',
      sentAt: '2026-11-20T12:00:00.000Z',
    };

    const account = (passwordResetLinks?: PasswordResetLink[]): MockAuthAccount => ({
      id: 'acc-reset',
      email: 'ana@exemplo.com',
      emailConfirmedAt: '2026-11-20T12:05:00.000Z',
      confirmationLinks: [],
      lastMessage: confirmationMessage,
      registrationId: 'reg-reset',
      passwordSalt: 'sal-antigo',
      passwordHash: 'resumo-antigo',
      ...(passwordResetLinks ? { passwordResetLinks } : {}),
    });

    it('should supersede the previous active link and add a new 1h link in a single PATCH', () => {
      currentNow = new Date('2026-11-27T12:00:00.000Z');
      generatedToken = 'reset-new';

      let message: MockAuthMessage | undefined;
      service.issuePasswordResetLink(account([previousActiveLink, usedLink])).subscribe((sent) => {
        message = sent;
      });

      const req = httpMock.expectOne(`${baseUrl}/mockAuthAccounts/acc-reset`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({
        passwordResetLinks: [
          { ...previousActiveLink, status: 'superseded' },
          usedLink,
          {
            token: 'reset-new',
            issuedAt: '2026-11-27T12:00:00.000Z',
            expiresAt: '2026-11-27T13:00:00.000Z',
            status: 'active',
          },
        ],
      });

      req.flush({ ...account([previousActiveLink, usedLink]), ...req.request.body });
      expect(message).toEqual({
        recipient: 'ana@exemplo.com',
        link: '/auth/reset-password?token=reset-new',
        sentAt: '2026-11-27T12:00:00.000Z',
      });
    });

    it('should start the list for an account that never asked for a link', () => {
      currentNow = new Date('2026-11-27T12:00:00.000Z');
      generatedToken = 'reset-first';

      service.issuePasswordResetLink(account()).subscribe();

      const req = httpMock.expectOne(`${baseUrl}/mockAuthAccounts/acc-reset`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({
        passwordResetLinks: [
          {
            token: 'reset-first',
            issuedAt: '2026-11-27T12:00:00.000Z',
            expiresAt: '2026-11-27T13:00:00.000Z',
            status: 'active',
          },
        ],
      });
      req.flush({ ...account(), ...req.request.body });
    });
  });

  describe('findUsablePasswordResetLink (US03 CA4 — conferir o link de recuperação)', () => {
    const activeLink: PasswordResetLink = {
      token: 'reset-active',
      issuedAt: '2026-11-27T11:30:00.000Z',
      expiresAt: '2026-11-27T12:30:00.000Z',
      status: 'active',
    };

    const account = (link: Partial<PasswordResetLink> = {}): MockAuthAccount => ({
      id: 'acc-reset',
      email: 'ana@exemplo.com',
      emailConfirmedAt: null,
      confirmationLinks: [],
      lastMessage: null,
      registrationId: 'reg-reset',
      passwordSalt: 'sal-antigo',
      passwordHash: 'resumo-antigo',
      passwordResetLinks: [{ ...activeLink, ...link }],
    });

    const otherAccount: MockAuthAccount = {
      id: 'acc-other',
      email: 'bia@exemplo.com',
      emailConfirmedAt: null,
      confirmationLinks: [],
      lastMessage: null,
      registrationId: 'reg-other',
    };

    interface ResetLinkCase {
      label: string;
      token: string;
      account: MockAuthAccount;
      usable: boolean;
    }

    const cases: ResetLinkCase[] = [
      {
        label: 'an active link issued less than 1 hour ago',
        token: 'reset-active',
        account: account(),
        usable: true,
      },
      { label: 'an unknown token', token: 'reset-unknown', account: account(), usable: false },
      {
        label: 'a link superseded by a new request',
        token: 'reset-active',
        account: account({ status: 'superseded' }),
        usable: false,
      },
      {
        label: 'a link already used',
        token: 'reset-active',
        account: account({ status: 'used' }),
        usable: false,
      },
      {
        label: 'a link issued exactly 1 hour ago',
        token: 'reset-active',
        account: account({
          issuedAt: '2026-11-27T11:00:00.000Z',
          expiresAt: '2026-11-27T12:00:00.000Z',
        }),
        usable: false,
      },
      {
        label: 'a link issued more than 1 hour ago',
        token: 'reset-active',
        account: account({
          issuedAt: '2026-11-27T10:00:00.000Z',
          expiresAt: '2026-11-27T11:00:00.000Z',
        }),
        usable: false,
      },
    ];

    it.each(cases)('should judge $label', ({ token, account: stored, usable }) => {
      let found: MockAuthAccount | null | undefined;
      service.findUsablePasswordResetLink(token).subscribe((result) => (found = result));

      const req = httpMock.expectOne(`${baseUrl}/mockAuthAccounts`);
      expect(req.request.method).toBe('GET');
      req.flush([otherAccount, stored]);

      expect(found).toEqual(usable ? stored : null);
    });

    it('should judge an empty token invalid without asking the server', () => {
      let found: MockAuthAccount | null | undefined;
      service.findUsablePasswordResetLink('').subscribe((result) => (found = result));

      httpMock.expectNone(`${baseUrl}/mockAuthAccounts`);
      expect(found).toBeNull();
    });
  });

  describe('savePasswordReset (US03 CA2, CA3 — trocar a senha)', () => {
    const usedLink: PasswordResetLink = {
      token: 'reset-used',
      issuedAt: '2026-11-26T12:00:00.000Z',
      expiresAt: '2026-11-26T13:00:00.000Z',
      status: 'used',
    };
    const activeLink: PasswordResetLink = {
      token: 'reset-active',
      issuedAt: '2026-11-27T11:30:00.000Z',
      expiresAt: '2026-11-27T12:30:00.000Z',
      status: 'active',
    };
    const account: MockAuthAccount = {
      id: 'acc-reset',
      email: 'ana@exemplo.com',
      emailConfirmedAt: null,
      confirmationLinks: [],
      lastMessage: null,
      registrationId: 'reg-reset',
      passwordSalt: 'sal-antigo',
      passwordHash: 'resumo-antigo',
      blockedUntil: '2026-12-01T12:00:00.000Z',
      passwordResetLinks: [usedLink, activeLink],
    };

    it('should write a new salt, the new hash and the link as used in a single PATCH, never the password', async () => {
      const newPassword = 'novaSenha123';
      const saved = firstValueFrom(service.savePasswordReset(account, 'reset-active', newPassword));

      const req = await vi.waitFor(() =>
        httpMock.expectOne({ method: 'PATCH', url: `${baseUrl}/mockAuthAccounts/acc-reset` }),
      );
      const body = req.request.body as Partial<MockAuthAccount>;

      // Só estes três campos: e-mail pendente e bloqueio continuam como estavam (CA3).
      expect(Object.keys(body).sort()).toEqual([
        'passwordHash',
        'passwordResetLinks',
        'passwordSalt',
      ]);
      expect(body.passwordSalt).toEqual(expect.any(String));
      expect(body.passwordSalt).not.toBe('sal-antigo');
      expect(body.passwordHash).toBe(await hashPassword(newPassword, body.passwordSalt!));
      expect(body.passwordResetLinks).toEqual([usedLink, { ...activeLink, status: 'used' }]);
      expect(JSON.stringify(body)).not.toContain(newPassword);

      req.flush({ ...account, ...body });
      await expect(saved).resolves.toEqual({ ...account, ...body });
    });
  });
});

describe('AUTH_API_URL', () => {
  it('should reuse the API_BASE_URL address', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: API_BASE_URL, useValue: 'https://api.example.test' }],
    });

    expect(TestBed.inject(AUTH_API_URL)).toBe('https://api.example.test');
  });
});
