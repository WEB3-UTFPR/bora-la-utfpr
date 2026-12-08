import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { throwError } from 'rxjs';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Address, AddressServiceError } from './address.model';
import { AddressService, normalizeCep, VIACEP_BASE_URL } from './address.service';

const VIACEP_URL = 'https://viacep.com.br/ws/85053525/json/';

const VIACEP_FOUND = {
  cep: '85053-525',
  logradouro: 'Avenida Professora Laura Pacheco Bastos',
  complemento: '',
  bairro: 'Industrial',
  localidade: 'Guarapuava',
  uf: 'PR',
  ibge: '4109401',
  gia: '',
  ddd: '42',
  siafi: '7583',
};

describe('AddressService', () => {
  let service: AddressService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AddressService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should point to the public ViaCEP API, not to the json-server', () => {
    expect(TestBed.inject(VIACEP_BASE_URL)).toBe('https://viacep.com.br/ws');
  });

  it('should GET the ViaCEP address and convert it to Address (CA8, ID20)', () => {
    let received: Address | undefined;

    service.lookupCep('85053525').subscribe((address) => (received = address));

    const request = httpMock.expectOne(VIACEP_URL);
    expect(request.request.method).toBe('GET');
    request.flush(VIACEP_FOUND);

    expect(received).toEqual({
      street: 'Avenida Professora Laura Pacheco Bastos',
      neighborhood: 'Industrial',
      city: 'Guarapuava',
      state: 'PR',
    });
  });

  it('should accept a CEP typed with mask and query only its 8 digits', () => {
    service.lookupCep('85053-525').subscribe();

    httpMock.expectOne(VIACEP_URL).flush(VIACEP_FOUND);
  });

  it('should turn the ViaCEP { erro: true } answer into CEP_NOT_FOUND (CA8)', () => {
    let error: AddressServiceError | undefined;

    service.lookupCep('85053525').subscribe({ error: (err: AddressServiceError) => (error = err) });

    httpMock.expectOne(VIACEP_URL).flush({ erro: true });

    expect(error).toEqual({
      code: 'CEP_NOT_FOUND',
      message: 'CEP não encontrado. Confira os números ou preencha o endereço manualmente.',
    });
  });

  it('should also treat the { erro: "true" } answer as CEP_NOT_FOUND', () => {
    let error: AddressServiceError | undefined;

    service.lookupCep('85053525').subscribe({ error: (err: AddressServiceError) => (error = err) });

    httpMock.expectOne(VIACEP_URL).flush({ erro: 'true' });

    expect(error?.code).toBe('CEP_NOT_FOUND');
  });

  it('should turn a ViaCEP network failure into CEP_SERVICE_UNAVAILABLE (CA8)', () => {
    let error: AddressServiceError | undefined;

    service.lookupCep('85053525').subscribe({ error: (err: AddressServiceError) => (error = err) });

    httpMock.expectOne(VIACEP_URL).error(new ProgressEvent('error'));

    expect(error).toEqual({
      code: 'CEP_SERVICE_UNAVAILABLE',
      message: 'Não foi possível consultar o CEP agora. Preencha o endereço manualmente.',
    });
  });

  it('should turn a ViaCEP server error into CEP_SERVICE_UNAVAILABLE (CA8)', () => {
    let error: AddressServiceError | undefined;

    service.lookupCep('85053525').subscribe({ error: (err: AddressServiceError) => (error = err) });

    httpMock
      .expectOne(VIACEP_URL)
      .flush('fora do ar', { status: 503, statusText: 'Service Unavailable' });

    expect(error?.code).toBe('CEP_SERVICE_UNAVAILABLE');
  });

  it('should not disguise an internal defect as a ViaCEP failure', () => {
    // Defeito interno que não vem da resposta: a consulta falha antes de chegar à rede.
    const defect = new Error('defeito interno');
    vi.spyOn(TestBed.inject(HttpClient), 'get').mockReturnValue(throwError(() => defect));
    let error: unknown;

    service.lookupCep('85053525').subscribe({ error: (err: unknown) => (error = err) });

    expect(error).toBe(defect);
    expect(error).not.toEqual(expect.objectContaining({ code: 'CEP_SERVICE_UNAVAILABLE' }));
  });

  it('should normalize a CEP to its digits only', () => {
    expect(normalizeCep('85053-525')).toBe('85053525');
    expect(normalizeCep(' 85.053-525 ')).toBe('85053525');
    expect(normalizeCep('')).toBe('');
  });
});
