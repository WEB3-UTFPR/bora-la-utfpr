import { TestBed } from '@angular/core/testing';
import { ConnectivityService } from './connectivity.service';

describe('ConnectivityService (CA8)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should start with navigator.onLine', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    const service = TestBed.inject(ConnectivityService);

    expect(service.isOnline()).toBe(false);
  });

  it('should become false when the window fires offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    const service = TestBed.inject(ConnectivityService);
    expect(service.isOnline()).toBe(true);

    window.dispatchEvent(new Event('offline'));

    expect(service.isOnline()).toBe(false);
  });

  it('should become true again when the window fires online', () => {
    const service = TestBed.inject(ConnectivityService);

    window.dispatchEvent(new Event('offline'));
    window.dispatchEvent(new Event('online'));

    expect(service.isOnline()).toBe(true);
  });

  it('should stop listening after the injector is destroyed', () => {
    const service = TestBed.inject(ConnectivityService);
    window.dispatchEvent(new Event('online'));

    TestBed.resetTestingModule();
    window.dispatchEvent(new Event('offline'));

    expect(service.isOnline()).toBe(true);
  });
});
