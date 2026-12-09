import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from './api-base-url';
import { errorInterceptor } from './error.interceptor';
import { ServerStatusService } from './server-status.service';

const API = 'https://api.example.test';
const VIACEP = 'https://viacep.com.br/ws/01001000/json';

describe('errorInterceptor (#39)', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let status: ServerStatusService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: API_BASE_URL, useValue: API },
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    status = TestBed.inject(ServerStatusService);
  });

  afterEach(() => httpMock.verify());

  /** Faz a requisição, responde com erro e devolve o status que chegou a quem chamou. */
  function failWith(url: string, statusCode: number): number | undefined {
    let received: number | undefined;
    http.get(url).subscribe({ error: (e) => (received = e.status) });
    const request = httpMock.expectOne(url);
    if (statusCode === 0) {
      request.error(new ProgressEvent('error'));
    } else {
      request.flush({}, { status: statusCode, statusText: 'Erro' });
    }
    return received;
  }

  it('should mark the server unavailable on 5xx and pass the error on', () => {
    expect(failWith(`${API}/trips`, 503)).toBe(503);
    expect(status.isUnavailable()).toBe(true);
  });

  it('should mark the server unavailable on status 0 and pass the error on', () => {
    expect(failWith(`${API}/trips`, 0)).toBe(0);
    expect(status.isUnavailable()).toBe(true);
  });

  it('should mark the server available again on a successful response', () => {
    status.markUnavailable();
    http.get(`${API}/trips`).subscribe();
    httpMock.expectOne(`${API}/trips`).flush([]);
    expect(status.isUnavailable()).toBe(false);
  });

  it('should not mark the server unavailable on 404', () => {
    expect(failWith(`${API}/trips/9`, 404)).toBe(404);
    expect(status.isUnavailable()).toBe(false);
  });

  it('should ignore outside APIs like ViaCEP', () => {
    expect(failWith(VIACEP, 500)).toBe(500);
    expect(status.isUnavailable()).toBe(false);

    status.markUnavailable();
    http.get(VIACEP).subscribe();
    httpMock.expectOne(VIACEP).flush({});
    expect(status.isUnavailable()).toBe(true);
  });
});
