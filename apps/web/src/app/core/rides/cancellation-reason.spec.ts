import { hasValidReason } from './cancellation-reason';

describe('hasValidReason', () => {
  it.each(['', '   ', 'não vou', 'não  vou '])(
    'should refuse "%s", which has fewer than three words (CA6, RN14)',
    (text) => {
      expect(hasValidReason(text)).toBe(false);
    },
  );

  it.each(['não vou conseguir', '  não   vou   conseguir  ', 'o carro quebrou hoje'])(
    'should accept "%s", which has at least three words (CA6, RN14)',
    (text) => {
      expect(hasValidReason(text)).toBe(true);
    },
  );
});
