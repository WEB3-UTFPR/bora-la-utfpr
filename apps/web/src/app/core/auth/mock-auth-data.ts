import { inject, Injectable, InjectionToken } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { MockAuthAccount, User } from './auth.model';

// TODO #22: Mock de dados para autenticação e confirmação no MVP via json-server.
// Na E3 será substituído pela integração com o BaaS Supabase.

export const AUTH_API_URL = new InjectionToken<string>('AUTH_API_URL', {
  providedIn: 'root',
  factory: () => 'http://localhost:3000',
});

@Injectable({
  providedIn: 'root',
})
export class MockAuthData {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(AUTH_API_URL);

  createAccount(data: {
    email: string;
    registrationId?: string;
  }): Observable<MockAuthAccount> {
    const normalizedEmail = data.email.trim().toLowerCase();
    const id = crypto.randomUUID();
    const registrationId = data.registrationId ?? crypto.randomUUID();

    const account: MockAuthAccount = {
      id,
      email: normalizedEmail,
      emailConfirmedAt: null,
      confirmationLinks: [],
      lastMessage: null,
      registrationId,
    };

    return this.http.post<MockAuthAccount>(
      `${this.apiUrl}/mockAuthAccounts`,
      account
    );
  }

  createUser(data: {
    firstName: string;
    lastName: string;
    authUserId: string;
  }): Observable<User> {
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
}
