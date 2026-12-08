import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { API_BASE_URL } from './api-base-url';

describe('API_BASE_URL', () => {
  const originalApiBaseUrl = environment.apiBaseUrl;

  afterEach(() => {
    environment.apiBaseUrl = originalApiBaseUrl;
  });

  it('should return the API address configured in the environment', () => {
    environment.apiBaseUrl = 'https://api.example.test';

    expect(TestBed.inject(API_BASE_URL)).toBe('https://api.example.test');
  });

  it('should point to the local json-server when running with the development configuration', () => {
    expect(TestBed.inject(API_BASE_URL)).toBe('http://localhost:3000');
  });
});
