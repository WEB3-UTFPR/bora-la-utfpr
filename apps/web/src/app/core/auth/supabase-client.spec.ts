import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { RememberMeStorage } from './remember-me-storage';
import { SUPABASE_CLIENT } from './supabase-client';

describe('SUPABASE_CLIENT', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should point to the team project from the environment', () => {
    expect(environment.supabaseUrl).toBe('https://lwzpfulqjrtpllrdmvos.supabase.co');
    expect(environment.supabasePublishableKey).toBe(
      'sb_publishable_-wCmyBj1UeAZJvqWvu_xbg_5o4QmrOW',
    );
  });

  it('should send requests to the environment URL with the environment key', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('[]', { status: 200 }));
    TestBed.configureTestingModule({});
    const client = TestBed.inject(SUPABASE_CLIENT);

    await client.from('users').select('id');

    const request = fetchSpy.mock.calls
      .map(([input, init]) => new Request(input, init))
      .find((candidate) => candidate.url.includes('/rest/v1/users'));
    expect(request?.url.startsWith(`${environment.supabaseUrl}/rest/v1/users`)).toBe(true);
    expect(request?.headers.get('apikey')).toBe(environment.supabasePublishableKey);
  });

  it('should keep the auth session in the "remember me" storage', async () => {
    const getItem = vi.fn<(key: string) => string | null>(() => null);
    const rememberMeStorage = { getItem, setItem: vi.fn(), removeItem: vi.fn() };
    TestBed.configureTestingModule({
      providers: [{ provide: RememberMeStorage, useValue: rememberMeStorage }],
    });
    const client = TestBed.inject(SUPABASE_CLIENT);

    await client.auth.getSession();

    expect(getItem).toHaveBeenCalledWith('sb-lwzpfulqjrtpllrdmvos-auth-token');
  });
});
