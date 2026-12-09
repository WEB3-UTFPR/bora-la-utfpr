import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  catchError,
  defer,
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
import { AuthService } from '../auth/auth';
import { SUPABASE_CLIENT } from '../auth/supabase-client';
import {
  CreateVehicleInput,
  TripSummary,
  UpdateVehicleInput,
  Vehicle,
  VehicleServiceError,
} from './vehicle.model';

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

/** Colunas da tabela `vehicles` que o app lê; `owner_id` fica só no banco (RLS). */
const VEHICLE_COLUMNS = 'id,user_id,license_plate,color,passenger_capacity';

interface VehicleRow {
  id: string;
  user_id: string;
  license_plate: string;
  color: string;
  passenger_capacity: number;
}

function toVehicle(row: VehicleRow): Vehicle {
  return {
    id: row.id,
    userId: row.user_id,
    licensePlate: row.license_plate,
    color: row.color,
    passengerCapacity: row.passenger_capacity,
  };
}

/** Quem entrou: o perfil do json-server e o usuário do Supabase, dono das linhas (RLS). */
interface VehicleOwner {
  userId: string;
  ownerId: string;
}

const NETWORK_ERROR: VehicleServiceError = {
  code: 'NETWORK_ERROR',
  message: SERVER_UNAVAILABLE_MESSAGE,
};

@Injectable({
  providedIn: 'root',
})
export class VehicleService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly authService = inject(AuthService);
  private readonly supabase = inject(SUPABASE_CLIENT);

  // Quem entrou (US02 CA1); sem sessão, ninguém: nada é carregado nem cadastrado.
  // Os veículos moram no Supabase (#36); TODO #22: só as viagens continuam no json-server.
  private readonly activeOwner = computed<VehicleOwner | null>(
    () => {
      const user = this.authService.isSignedIn() ? this.authService.currentUser() : null;
      return user ? { userId: user.id, ownerId: user.authUserId } : null;
    },
    { equal: (a, b) => a?.userId === b?.userId && a?.ownerId === b?.ownerId },
  );
  private readonly reloadTrigger = signal<number>(0);
  private listedUserId: string | null = null;

  private readonly loadedVehiclesState = signal<Vehicle[]>([]);
  private readonly isLoadingState = signal<boolean>(true);
  private readonly errorState = signal<VehicleServiceError | null>(null);

  private readonly queryParams$ = toObservable(
    computed(() => ({
      owner: this.activeOwner(),
      reload: this.reloadTrigger(),
    })),
  );

  private readonly initialLoad = toSignal(
    this.queryParams$.pipe(
      startWith({
        owner: this.activeOwner(),
        reload: this.reloadTrigger(),
      }),
      distinctUntilChanged(
        (prev, curr) => prev.owner === curr.owner && prev.reload === curr.reload,
      ),
      tap(({ owner }) => {
        const userId = owner?.userId ?? null;
        // A lista de outra pessoa não fica à vista enquanto a nova carrega.
        if (userId !== this.listedUserId) {
          this.listedUserId = userId;
          this.loadedVehiclesState.set([]);
        }
        this.isLoadingState.set(userId !== null);
        this.errorState.set(null);
      }),
      switchMap(({ owner }) =>
        owner === null
          ? of([] as Vehicle[])
          : this.query<VehicleRow[]>(() =>
              this.supabase
                .from('vehicles')
                .select(VEHICLE_COLUMNS)
                .eq('owner_id', owner.ownerId)
                .order('created_at', { ascending: true }),
            ).pipe(
              map((rows) => rows.map(toVehicle)),
              tap((items) => {
                this.loadedVehiclesState.set(items);
                this.isLoadingState.set(false);
              }),
              catchError(() => {
                this.isLoadingState.set(false);
                this.errorState.set(NETWORK_ERROR);
                return of([] as Vehicle[]);
              }),
            ),
      ),
    ),
    { initialValue: [] as Vehicle[] },
  );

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
    const userId = this.activeOwner()?.userId ?? null;
    if (userId === null) {
      // As telas de veículos exigem sessão (signedInGuard): chegar aqui sem ela é defeito.
      return throwError(() => new Error('Cadastro de veículo sem pessoa conectada.'));
    }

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

    // `owner_id` não vai: o banco grava `auth.uid()` e o RLS confere.
    const payload: Omit<VehicleRow, 'id'> = {
      user_id: userId,
      license_plate: normalizedPlate,
      color: input.color.trim(),
      passenger_capacity: Number(input.passengerCapacity),
    };

    return this.query<VehicleRow>(() =>
      this.supabase.from('vehicles').insert(payload).select(VEHICLE_COLUMNS).single(),
    ).pipe(
      map(toVehicle),
      tap((createdVehicle) => {
        this.loadedVehiclesState.update((vehicles) => [...vehicles, createdVehicle]);
      }),
      catchError(() => throwError(() => NETWORK_ERROR)),
    );
  }

  /** Só cor e capacidade mudam; a placa fica (US04 CA8). */
  updateVehicle(vehicleId: string, input: UpdateVehicleInput): Observable<Vehicle> {
    const changes: Pick<VehicleRow, 'color' | 'passenger_capacity'> = {
      color: input.color.trim(),
      passenger_capacity: Number(input.passengerCapacity),
    };

    return this.query<VehicleRow | null>(() =>
      this.supabase
        .from('vehicles')
        .update(changes)
        .eq('id', vehicleId)
        .select(VEHICLE_COLUMNS)
        .single(),
    ).pipe(
      map((updatedRow) => {
        // O RLS barra o UPDATE sem erro, só sem linha: a ausência é falha.
        if (!updatedRow) {
          throw NETWORK_ERROR;
        }
        return toVehicle(updatedRow);
      }),
      tap((updatedVehicle) => {
        this.loadedVehiclesState.update((vehicles) =>
          vehicles.map((vehicle) => (vehicle.id === vehicleId ? updatedVehicle : vehicle)),
        );
      }),
      catchError(() => throwError(() => NETWORK_ERROR)),
    );
  }

  removeVehicle(vehicleId: string): Observable<void> {
    const blockedError: VehicleServiceError = {
      code: 'VEHICLE_HAS_ACTIVE_FUTURE_TRIPS',
      message: VEHICLE_HAS_FUTURE_TRIPS_MESSAGE,
    };

    return this.http
      .get<TripSummary[]>(`${this.apiBaseUrl}/trips?vehicleId=${encodeURIComponent(vehicleId)}`)
      .pipe(
        catchError(() => throwError(() => NETWORK_ERROR)),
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
          // O RLS não devolve erro ao barrar um DELETE, só nenhuma linha apagada: pedimos
          // a linha de volta e tratamos a ausência como falha.
          return this.query<{ id: string }[] | null>(() =>
            this.supabase.from('vehicles').delete().eq('id', vehicleId).select('id'),
          ).pipe(
            map((deletedRows) => {
              if (!deletedRows?.length) {
                throw NETWORK_ERROR;
              }
            }),
            catchError(() => throwError(() => NETWORK_ERROR)),
          );
        }),
        tap(() => {
          this.loadedVehiclesState.update((vehicles) =>
            vehicles.filter((vehicle) => vehicle.id !== vehicleId),
          );
        }),
        map(() => undefined),
      );
  }

  /**
   * Uma consulta ao Supabase como Observable: sai só na inscrição; `error` preenchido ou a
   * promessa rejeitada (rede caída) viram erro, que cada chamada traduz em `NETWORK_ERROR`.
   */
  private query<T>(run: () => PromiseLike<{ data: unknown; error: unknown }>): Observable<T> {
    return defer(() => run()).pipe(
      map(({ data, error }) => {
        if (error) {
          throw error;
        }
        return data as T;
      }),
    );
  }
}
