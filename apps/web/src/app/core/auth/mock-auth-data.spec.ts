import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AUTH_API_URL, AUTH_CLOCK, AUTH_TOKEN_GENERATOR, MockAuthData } from './mock-auth-data';
import { MockAuthAccount, User } from './auth.model';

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
});
