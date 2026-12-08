import { extractLinkToken } from './link-token';

describe('extractLinkToken', () => {
  it('should read the token from a password reset link', () => {
    expect(extractLinkToken('/auth/reset-password?token=abc')).toBe('abc');
  });

  it('should read the token from an e-mail confirmation link', () => {
    expect(extractLinkToken('/auth/confirm-email?token=xyz')).toBe('xyz');
  });

  it('should return an empty token when the link has no query string', () => {
    expect(extractLinkToken('/auth/reset-password')).toBe('');
  });

  it('should return an empty token when the query string has no token', () => {
    expect(extractLinkToken('/auth/reset-password?other=1')).toBe('');
  });
});
