import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { AUTH_API_URL, MockAuthData } from './mock-auth-data';
import { MockAuthAccount, User } from './auth.model';

describe('MockAuthData', () => {
  let service: MockAuthData;
  let httpMock: HttpTestingController;
  const baseUrl = 'http://localhost:3000';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        MockAuthData,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AUTH_API_URL, useValue: baseUrl },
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

      service
        .createAccount({ email: '  Test.User@Exemplo.com  ' })
        .subscribe((account) => {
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
});
