import { toLocalDateKey } from './local-date';
import { lastOccurrenceDate } from './recurrence';
import { toLocalDateKey as toLocalDateKeyFromService } from './trip.service';

describe('toLocalDateKey', () => {
  it('should give the calendar day in the local time zone as YYYY-MM-DD', () => {
    expect(toLocalDateKey(new Date(2099, 0, 5, 23, 59))).toBe('2099-01-05');
    expect(toLocalDateKey(new Date(2099, 11, 31, 0, 0))).toBe('2099-12-31');
  });

  it('should be the one rule of "which day is it" for the search and the occurrences', () => {
    // A busca da US07 e as ocorrências da US06 precisam concordar sobre o dia (CA4).
    expect(toLocalDateKeyFromService).toBe(toLocalDateKey);
    const now = new Date(2027, 1, 20, 10, 0);
    expect(
      lastOccurrenceDate(
        { scheduleId: 's', startDate: '2027-03-01', timesByDay: { 1: '23:30' } },
        now,
      ),
    ).toBe(toLocalDateKey(new Date(2027, 7, 30, 23, 30)));
  });
});
