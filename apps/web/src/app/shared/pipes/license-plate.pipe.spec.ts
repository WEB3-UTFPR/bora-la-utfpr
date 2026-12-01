import { LicensePlatePipe } from './license-plate.pipe';

describe('LicensePlatePipe', () => {
  let pipe: LicensePlatePipe;

  beforeEach(() => {
    pipe = new LicensePlatePipe();
  });

  it('should format old standard Brazilian license plates with a hyphen (AAA1234 -> AAA-1234)', () => {
    expect(pipe.transform('ABC1234')).toBe('ABC-1234');
    expect(pipe.transform('abc-1234')).toBe('ABC-1234');
  });

  it('should format Mercosul license plates in uppercase without hyphen (AAA1A23 -> AAA1A23)', () => {
    expect(pipe.transform('ABC1D23')).toBe('ABC1D23');
    expect(pipe.transform('abc-1d23')).toBe('ABC1D23');
  });

  it('should return an empty string for null or empty input', () => {
    expect(pipe.transform('')).toBe('');
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
  });
});

