import { TestBed } from '@angular/core/testing';
import { LAST_TRIP_SEARCH_KEY, TripSearchStore } from './trip-search.store';
import { TripSearch } from './trip.model';

const SEARCH: TripSearch = {
  placeId: 'place-centro',
  direction: 'from-campus',
  date: '2099-01-20',
};

describe('TripSearchStore', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2099, 0, 15, 6, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('should start without a remembered search when nothing was saved', () => {
    const store = TestBed.inject(TripSearchStore);

    expect(store.lastSearch()).toBeNull();
  });

  it('should save the last search in localStorage when it changes (effect, CA9)', () => {
    const store = TestBed.inject(TripSearchStore);

    store.lastSearch.set(SEARCH);
    TestBed.tick();

    expect(JSON.parse(localStorage.getItem(LAST_TRIP_SEARCH_KEY) ?? 'null')).toEqual(SEARCH);
  });

  it('should read the saved search when a new store starts, as when reopening the app (CA9)', () => {
    localStorage.setItem(LAST_TRIP_SEARCH_KEY, JSON.stringify(SEARCH));

    const store = TestBed.inject(TripSearchStore);

    expect(store.lastSearch()).toEqual(SEARCH);
  });

  it('should bring a saved date that already passed back as today (CA9)', () => {
    localStorage.setItem(LAST_TRIP_SEARCH_KEY, JSON.stringify({ ...SEARCH, date: '2099-01-10' }));

    const store = TestBed.inject(TripSearchStore);

    expect(store.lastSearch()).toEqual({ ...SEARCH, date: '2099-01-15' });
  });

  it('should save and read back the name of the chosen place, to show it in the detail (ID15)', () => {
    const store = TestBed.inject(TripSearchStore);

    store.lastSearch.set({ ...SEARCH, placeName: 'Centro' });
    TestBed.tick();
    TestBed.resetTestingModule();

    expect(TestBed.inject(TripSearchStore).lastSearch()).toEqual({
      ...SEARCH,
      placeName: 'Centro',
    });
  });

  it('should keep reading an old saved search without the place name', () => {
    localStorage.setItem(LAST_TRIP_SEARCH_KEY, JSON.stringify(SEARCH));

    const store = TestBed.inject(TripSearchStore);

    expect(store.lastSearch()).toEqual(SEARCH);
    expect(store.lastSearch()?.placeName).toBeUndefined();
  });

  it.each([
    ['not a string', 42],
    ['empty', ''],
  ])('should drop a saved place name that is %s and keep the search', (_label, placeName) => {
    localStorage.setItem(LAST_TRIP_SEARCH_KEY, JSON.stringify({ ...SEARCH, placeName }));

    const store = TestBed.inject(TripSearchStore);

    expect(store.lastSearch()).toEqual(SEARCH);
  });

  it.each([
    ['not JSON', '{not json'],
    ['missing fields', JSON.stringify({ placeId: 'place-centro' })],
    ['unknown direction', JSON.stringify({ ...SEARCH, direction: 'sideways' })],
    ['invalid date', JSON.stringify({ ...SEARCH, date: 'amanhã' })],
    ['not an object', JSON.stringify(42)],
  ])('should ignore a saved value that is %s', (_label, saved) => {
    localStorage.setItem(LAST_TRIP_SEARCH_KEY, saved);

    const store = TestBed.inject(TripSearchStore);

    expect(store.lastSearch()).toBeNull();
  });
});
