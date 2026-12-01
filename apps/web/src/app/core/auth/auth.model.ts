// TODO #22: Modelo de dados e contratos de autenticação simulada para o MVP (E2).
// Será substituído pelo Supabase Auth na E3 (Issue #22).

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  authUserId: string;
  recoveryStreak: number;
  infractionCount: number;
  blockCount: number;
}

export type ConfirmationLinkStatus = 'active' | 'superseded' | 'used';

export interface ConfirmationLink {
  token: string;
  issuedAt: string;
  expiresAt: string;
  status: ConfirmationLinkStatus;
}

export interface MockAuthMessage {
  recipient: string;
  link: string;
  sentAt: string;
}

export interface MockAuthAccount {
  id: string;
  email: string;
  emailConfirmedAt: string | null;
  confirmationLinks: ConfirmationLink[];
  lastMessage: MockAuthMessage | null;
  registrationId: string;
}

export type ConfirmationStatus = 'confirmed' | 'already-confirmed' | 'invalid';

export interface ConfirmationResult {
  status: ConfirmationStatus;
  account: MockAuthAccount | null;
}

export interface SignUpPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export type SignUpDeliveryStatus = 'delivered' | 'failed' | 'unknown';

export interface SignUpResult {
  user: User;
  authAccount: MockAuthAccount;
  deliveryStatus: SignUpDeliveryStatus;
}

export interface AuthError {
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
}
