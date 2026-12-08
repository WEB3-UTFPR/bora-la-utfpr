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

export type PasswordResetLinkStatus = 'active' | 'superseded' | 'used';

// TODO #22: link de recuperação da senha simulado; na E3 o Supabase Auth emite o link.
export interface PasswordResetLink {
  token: string;
  issuedAt: string;
  expiresAt: string;
  status: PasswordResetLinkStatus;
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
  // TODO #22: resumo da senha (SHA-256 com sal) da conta simulada. Opcionais porque
  // contas criadas pela US01 antes da US02 não os têm.
  passwordSalt?: string;
  passwordHash?: string;
  /** Data e hora (ISO) até quando a conta está bloqueada (RN18). */
  // TODO #14: preenchido à mão nos dados de demonstração; na US12 o bloqueio passa a ser aplicado pelo sistema.
  blockedUntil?: string | null;
  // TODO #22: links de recuperação da senha (US03). Opcional porque contas criadas
  // antes da US03 não o têm.
  passwordResetLinks?: PasswordResetLink[];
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

/** Resultado do pedido de recuperação: a mensagem só existe quando a conta existe (US03 CA5). */
export interface PasswordResetRequestResult {
  demoMessage: MockAuthMessage | null;
}

/** Situação do link de recuperação ao abrir a tela de nova senha (US03 CA4). */
export type PasswordResetTokenStatus = 'valid' | 'invalid';

/** Resultado da troca de senha: trocada, ou link que não vale mais (US03 CA2, CA4). */
export type PasswordResetStatus = 'reset' | 'invalid';

export interface SignInPayload {
  email: string;
  password: string;
  rememberMe: boolean;
}
