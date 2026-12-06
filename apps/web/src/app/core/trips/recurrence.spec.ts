import { buildOccurrences, lastOccurrenceDate, Occurrence } from './recurrence';

/** Data e hora locais, como a tela informa (US05). */
function at(date: string, time: string): Date {
  return new Date(`${date}T${time}`);
}

function datesOf(occurrences: Occurrence[]): string[] {
  return occurrences.map((occurrence) => occurrence.date);
}

describe('buildOccurrences', () => {
  // 2027-03-01 é segunda-feira; 2027-09-01, seis meses depois, é quarta-feira.
  const MONDAY_AND_WEDNESDAY = {
    scheduleId: 'schedule-1',
    startDate: '2027-03-01',
    timesByDay: { 1: '07:30', 3: '07:30' },
  };

  it('should create one occurrence per marked day, from the first one until six months after it', () => {
    const occurrences = buildOccurrences(MONDAY_AND_WEDNESDAY, at('2027-02-20', '12:00'));
    const dates = datesOf(occurrences);

    expect(dates[0]).toBe('2027-03-01');
    expect(dates.slice(0, 4)).toEqual(['2027-03-01', '2027-03-03', '2027-03-08', '2027-03-10']);
    // A data de seis meses depois entra (inclusive), e nada passa dela.
    expect(dates.at(-1)).toBe('2027-09-01');
    expect(dates.every((date) => date <= '2027-09-01')).toBe(true);
    // 27 segundas (01/03 a 30/08) e 27 quartas (03/03 a 01/09).
    expect(occurrences).toHaveLength(54);
    expect(
      occurrences.every((occurrence) => [1, 3].includes(at(occurrence.date, '00:00').getDay())),
    ).toBe(true);
  });

  it('should return the occurrences in chronological order', () => {
    const occurrences = buildOccurrences(
      { scheduleId: 'schedule-1', startDate: '2027-03-01', timesByDay: { 1: '18:00', 2: '07:00' } },
      at('2027-02-20', '12:00'),
    );
    const instants = occurrences.map((occurrence) => new Date(occurrence.departureAt).getTime());

    expect(instants).toEqual([...instants].sort((a, b) => a - b));
  });

  it('should use the same time on every marked day when there is a single time (CA3)', () => {
    const occurrences = buildOccurrences(MONDAY_AND_WEDNESDAY, at('2027-02-20', '12:00'));

    expect(occurrences.every((occurrence) => occurrence.time === '07:30')).toBe(true);
    expect(occurrences[0].departureAt).toBe(at('2027-03-01', '07:30').toISOString());
  });

  it('should use the time of each day when the times differ by day (CA2)', () => {
    const occurrences = buildOccurrences(
      { scheduleId: 'schedule-1', startDate: '2027-03-01', timesByDay: { 1: '07:30', 5: '18:15' } },
      at('2027-02-20', '12:00'),
    );

    for (const occurrence of occurrences) {
      const weekday = at(occurrence.date, '00:00').getDay();
      expect(occurrence.time).toBe(weekday === 1 ? '07:30' : '18:15');
      expect(occurrence.departureAt).toBe(at(occurrence.date, occurrence.time).toISOString());
    }
    expect(occurrences.slice(0, 2).map(({ date, time }) => `${date} ${time}`)).toEqual([
      '2027-03-01 07:30',
      '2027-03-05 18:15',
    ]);
  });

  it('should leave out the occurrences that already passed and count six months from the first future one', () => {
    // 2026-12-07 é segunda: às 08:00 a viagem de segunda (07:30) já passou.
    const occurrences = buildOccurrences(
      { scheduleId: 'schedule-1', startDate: '2026-12-07', timesByDay: { 1: '07:30', 2: '07:30' } },
      at('2026-12-07', '08:00'),
    );
    const dates = datesOf(occurrences);

    expect(dates).not.toContain('2026-12-07');
    expect(dates[0]).toBe('2026-12-08');
    expect(dates.at(-1)).toBe('2027-06-08');
    expect(
      occurrences.every(
        (occurrence) => new Date(occurrence.departureAt) > at('2026-12-07', '08:00'),
      ),
    ).toBe(true);
  });

  it('should move the first occurrence to the next week when the only marked day of this week already passed', () => {
    const occurrences = buildOccurrences(
      { scheduleId: 'schedule-1', startDate: '2026-12-07', timesByDay: { 1: '07:30' } },
      at('2026-12-07', '08:00'),
    );

    expect(datesOf(occurrences)[0]).toBe('2026-12-14');
    expect(datesOf(occurrences).at(-1)).toBe('2027-06-14');
  });

  it('should return an empty list when no day is marked', () => {
    expect(
      buildOccurrences(
        { scheduleId: 'schedule-1', startDate: '2027-03-01', timesByDay: {} },
        at('2027-02-20', '12:00'),
      ),
    ).toEqual([]);
  });

  it('should end on the last day of February when the first occurrence is on August 31 (non-leap year)', () => {
    // 2028-08-31 é quinta; 2029-02-28 é quarta; 2029-03-01 é quinta.
    const occurrences = buildOccurrences(
      { scheduleId: 'schedule-1', startDate: '2028-08-31', timesByDay: { 3: '07:30', 4: '07:30' } },
      at('2028-08-01', '12:00'),
    );
    const dates = datesOf(occurrences);

    expect(dates[0]).toBe('2028-08-31');
    expect(dates.at(-1)).toBe('2029-02-28');
    expect(dates).not.toContain('2029-03-01');
  });

  it('should end on February 29 when the first occurrence is on August 31 before a leap year', () => {
    // 2027-08-31 é terça; 2028-02-29 é terça; 2028-03-01 é quarta.
    const occurrences = buildOccurrences(
      { scheduleId: 'schedule-1', startDate: '2027-08-31', timesByDay: { 2: '07:30', 3: '07:30' } },
      at('2027-08-01', '12:00'),
    );
    const dates = datesOf(occurrences);

    expect(dates[0]).toBe('2027-08-31');
    expect(dates.at(-1)).toBe('2028-02-29');
    expect(dates).not.toContain('2028-03-01');
  });

  it('should give each occurrence the fixed id <scheduleId>-<AAAAMMDD>-<HHmm> (CA8)', () => {
    const occurrences = buildOccurrences(MONDAY_AND_WEDNESDAY, at('2027-02-20', '12:00'));

    expect(occurrences[0].id).toBe('schedule-1-20270301-0730');
    expect(occurrences[1].id).toBe('schedule-1-20270303-0730');
    expect(new Set(occurrences.map((occurrence) => occurrence.id)).size).toBe(occurrences.length);
  });

  it('should generate the same ids for the same data (CA8)', () => {
    const first = buildOccurrences(MONDAY_AND_WEDNESDAY, at('2027-02-20', '12:00'));
    const again = buildOccurrences({ ...MONDAY_AND_WEDNESDAY }, at('2027-02-20', '12:00'));

    expect(again.map((occurrence) => occurrence.id)).toEqual(
      first.map((occurrence) => occurrence.id),
    );
  });
});

describe('lastOccurrenceDate', () => {
  it('should return the date of the last occurrence ("Válido até")', () => {
    expect(
      lastOccurrenceDate(
        {
          scheduleId: 'schedule-1',
          startDate: '2028-08-31',
          timesByDay: { 3: '07:30', 4: '07:30' },
        },
        at('2028-08-01', '12:00'),
      ),
    ).toBe('2029-02-28');
  });

  it('should return null when there is no occurrence', () => {
    expect(
      lastOccurrenceDate(
        { scheduleId: 'schedule-1', startDate: '2027-03-01', timesByDay: {} },
        at('2027-02-20', '12:00'),
      ),
    ).toBeNull();
  });
});
