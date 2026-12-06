import { normalizeEmail } from './normalize-email';

describe('normalizeEmail', () => {
  it('should trim the spaces around the e-mail and lower its case', () => {
    expect(normalizeEmail('  Motorista@Demo.BoraLaUTFPR.com.br ')).toBe(
      'motorista@demo.boralautfpr.com.br',
    );
  });

  it('should keep an already normalized e-mail as it is', () => {
    expect(normalizeEmail('ana@exemplo.com')).toBe('ana@exemplo.com');
  });
});
