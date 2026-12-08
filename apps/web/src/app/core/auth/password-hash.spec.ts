import { hashPassword } from './password-hash';

describe('hashPassword (CA10 — resumo da senha com sal)', () => {
  it('should return the hexadecimal SHA-256 of salt followed by password (known vector)', async () => {
    // SHA-256("abc"), vetor do FIPS 180-2: sal "a" + senha "bc".
    await expect(hashPassword('bc', 'a')).resolves.toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('should return the same digest for the same salt and password', async () => {
    const first = await hashPassword('senhaForte123', 'sal-fixo');
    const second = await hashPassword('senhaForte123', 'sal-fixo');

    expect(first).toBe(second);
    expect(first).toMatch(/^[0-9a-f]{64}$/);
  });

  it('should return a different digest when the password changes', async () => {
    const original = await hashPassword('senhaForte123', 'sal-fixo');
    const otherPassword = await hashPassword('senhaForte124', 'sal-fixo');

    expect(otherPassword).not.toBe(original);
  });

  it('should return a different digest when the salt changes', async () => {
    const original = await hashPassword('senhaForte123', 'sal-fixo');
    const otherSalt = await hashPassword('senhaForte123', 'outro-sal');

    expect(otherSalt).not.toBe(original);
  });

  it('should never return the password itself', async () => {
    const digest = await hashPassword('senhaForte123', 'sal-fixo');

    expect(digest).not.toContain('senhaForte123');
  });
});
