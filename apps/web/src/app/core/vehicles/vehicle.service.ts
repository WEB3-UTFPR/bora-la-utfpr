import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  catchError,
  distinctUntilChanged,
  map,
  Observable,
  of,
  startWith,
  switchMap,
  tap,
  throwError,
} from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { CreateVehicleInput, TripSummary, Vehicle, VehicleServiceError } from './vehicle.model';

export const ACTIVE_DEMO_USER_ID = 'user-demo-1';
export const MAX_VEHICLES_PER_USER = 3;
export const VEHICLE_LIMIT_REACHED_MESSAGE =
  'Você já atingiu o limite máximo de 3 veículos cadastrados.';
export const DUPLICATE_LICENSE_PLATE_MESSAGE = 'Esta placa já está cadastrada nos seus veículos.';
export const VEHICLE_HAS_FUTURE_TRIPS_MESSAGE =
  'Não é possível remover este veículo porque ele possui viagens futuras vinculadas. Troque o veículo dessas viagens ou cancele-as primeiro.';
export const SERVER_UNAVAILABLE_MESSAGE =
  'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';

export function normalizeLicensePlate(plate: string): string {
  return plate.replace(/[\s-]/g, '').toUpperCase();
}

@Injectable({
  providedIn: 'root',
})
export class VehicleService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  // TODO #22: Substituir o userId de demonstração e chamadas ao json-server por sessão JWT do AuthService e tabelas do Supabase com RLS na Entrega 3.
  private readonly activeUserId = signal<string>(ACTIVE_DEMO_USER_ID);
  private readonly reloadTrigger = signal<number>(0);

  private readonly loadedVehiclesState = signal<Vehicle[]>([]);
  private readonly isLoadingState = signal<boolean>(true);
  private readonly errorState = signal<VehicleServiceError | null>(null);

  private readonly queryParams$ = toObservable(
    computed(() => ({
      userId: this.activeUserId(),
      reload: this.reloadTrigger(),
    })),
  );

  private readonly initialLoad = toSignal(
    this.queryParams$.pipe(
      startWith({
        userId: this.activeUserId(),
        reload: this.reloadTrigger(),
      }),
      distinctUntilChanged(
        (prev, curr) => prev.userId === curr.userId && prev.reload === curr.reload,
      ),
      tap(() => {
        this.isLoadingState.set(true);
        this.errorState.set(null);
      }),
      switchMap(({ userId }) =>
        this.http
          .get<Vehicle[]>(`${this.apiBaseUrl}/vehicles?userId=${encodeURIComponent(userId)}`)
          .pipe(
            map((items) => items.filter((vehicle) => vehicle.userId === userId)),
            tap((items) => {
              this.loadedVehiclesState.set(items);
              this.isLoadingState.set(false);
            }),
            catchError(() => {
              this.isLoadingState.set(false);
              this.errorState.set({
                code: 'NETWORK_ERROR',
                message: SERVER_UNAVAILABLE_MESSAGE,
              });
              return of([] as Vehicle[]);
            }),
          ),
      ),
    ),
    { initialValue: [] as Vehicle[] },
  );

  // TODO #6: Consumir vehicles() e canOfferTrips() na publicação de viagem avulsa (US05).
  // TODO #8: Consumir vehicles() e canOfferTrips() na criação de programação recorrente (US06).
  readonly vehicles = computed<Vehicle[]>(() => {
    this.initialLoad();
    return this.loadedVehiclesState();
  });

  readonly isLoading = computed<boolean>(() => this.isLoadingState());
  readonly error = computed<VehicleServiceError | null>(() => this.errorState());
  readonly vehicleCount = computed<number>(() => this.vehicles().length);
  readonly hasVehicles = computed<boolean>(() => this.vehicleCount() > 0);
  readonly canOfferTrips = computed<boolean>(() => this.hasVehicles());
  readonly hasReachedLimit = computed<boolean>(() => this.vehicleCount() >= MAX_VEHICLES_PER_USER);

  reload(): void {
    this.reloadTrigger.update((current) => current + 1);
  }

  createVehicle(input: CreateVehicleInput): Observable<Vehicle> {
    const currentVehicles = this.vehicles();
    if (currentVehicles.length >= MAX_VEHICLES_PER_USER) {
      const limitError: VehicleServiceError = {
        code: 'VEHICLE_LIMIT_REACHED',
        message: VEHICLE_LIMIT_REACHED_MESSAGE,
      };
      return throwError(() => limitError);
    }

    const normalizedPlate = normalizeLicensePlate(input.licensePlate);
    const hasDuplicatePlate = currentVehicles.some(
      (vehicle) => normalizeLicensePlate(vehicle.licensePlate) === normalizedPlate,
    );
    if (hasDuplicatePlate) {
      const duplicateError: VehicleServiceError = {
        code: 'DUPLICATE_LICENSE_PLATE',
        message: DUPLICATE_LICENSE_PLATE_MESSAGE,
      };
      return throwError(() => duplicateError);
    }

    const payload: Omit<Vehicle, 'id'> = {
      userId: this.activeUserId(),
      licensePlate: normalizedPlate,
      color: input.color.trim(),
      passengerCapacity: Number(input.passengerCapacity),
    };

    return this.http.post<Vehicle>(`${this.apiBaseUrl}/vehicles`, payload).pipe(
      tap((createdVehicle) => {
        this.loadedVehiclesState.update((vehicles) => [...vehicles, createdVehicle]);
      }),
      catchError(() => {
        const networkError: VehicleServiceError = {
          code: 'NETWORK_ERROR',
          message: SERVER_UNAVAILABLE_MESSAGE,
        };
        return throwError(() => networkError);
      }),
    );
  }

  removeVehicle(vehicleId: string): Observable<void> {
    const networkError: VehicleServiceError = {
      code: 'NETWORK_ERROR',
      message: SERVER_UNAVAILABLE_MESSAGE,
    };
    const blockedError: VehicleServiceError = {
      code: 'VEHICLE_HAS_ACTIVE_FUTURE_TRIPS',
      message: VEHICLE_HAS_FUTURE_TRIPS_MESSAGE,
    };

    return this.http
      .get<TripSummary[]>(`${this.apiBaseUrl}/trips?vehicleId=${encodeURIComponent(vehicleId)}`)
      .pipe(
        catchError(() => throwError(() => networkError)),
        switchMap((trips) => {
          const now = Date.now();
          const hasActiveFutureTrip = trips.some(
            (trip) =>
              trip.vehicleId === vehicleId &&
              trip.status !== 'cancelled' &&
              trip.status !== 'completed' &&
              new Date(trip.departureAt).getTime() > now,
          );
          if (hasActiveFutureTrip) {
            return throwError(() => blockedError);
          }
          return this.http
            .delete<unknown>(`${this.apiBaseUrl}/vehicles/${encodeURIComponent(vehicleId)}`)
            .pipe(catchError(() => throwError(() => networkError)));
        }),
        tap(() => {
          this.loadedVehiclesState.update((vehicles) =>
            vehicles.filter((vehicle) => vehicle.id !== vehicleId),
          );
        }),
        map(() => undefined),
      );
  }
}
