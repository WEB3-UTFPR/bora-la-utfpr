import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AUTH_API_URL, AUTH_CLOCK, AUTH_TOKEN_GENERATOR, MockAuthData } from './mock-auth-data';
import {
  ConfirmationLink,
  ConfirmationResult,
  ConfirmationStatus,
  MockAuthAccount,
  User,
} from './auth.model';

describe('MockAuthData', () => {
  let service: MockAuthData;
  let httpMock: HttpTestingController;
  const baseUrl = 'http://localhost:3000';
  const fixedNow = new Date('2026-11-27T12:00:00.000Z');
  const fixedToken = 'token-fixo-123';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        MockAuthData,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AUTH_API_URL, useValue: baseUrl },
        { provide: AUTH_CLOCK, useValue: () => fixedNow },
        { provide: AUTH_TOKEN_GENERATOR, useValue: () => fixedToken },
      ],
    });

    service = TestBed.inject(MockAuthData);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('createAccount', () => {
    it('should POST mockAuthAccounts with normalized email and null emailConfirmedAt', () => {
      let createdAccount: MockAuthAccount | undefined;

      service.createAccount({ email: '  Test.User@Exemplo.com  ' }).subscribe((account) => {
        createdAccount = account;
      });

      const req = httpMock.expectOne(`${baseUrl}/mockAuthAccounts`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body.email).toBe('test.user@exemplo.com');
      expect(req.request.body.emailConfirmedAt).toBeNull();
      expect(req.request.body.confirmationLinks).toEqual([]);
      expect(req.request.body.lastMessage).toBeNull();
      expect(req.request.body.password).toBeUndefined();

      req.flush(req.request.body);
      expect(createdAccount?.email).toBe('test.user@exemplo.com');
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
});
