export interface Vehicle {
  id: string;
  userId: string;
  licensePlate: string;
  color: string;
  passengerCapacity: number;
}

export interface CreateVehicleInput {
  licensePlate: string;
  color: string;
  passengerCapacity: number;
}

export interface UpdateVehicleInput {
  color: string;
  passengerCapacity: number;
}

export type TripStatus = 'scheduled' | 'active' | 'completed' | 'cancelled';

export interface TripSummary {
  id: string;
  vehicleId: string;
  departureAt: string;
  status: TripStatus;
}

export type VehicleErrorCode =
  | 'VEHICLE_LIMIT_REACHED'
  | 'DUPLICATE_LICENSE_PLATE'
  | 'VEHICLE_HAS_ACTIVE_FUTURE_TRIPS'
  | 'VALIDATION_ERROR'
  | 'NETWORK_ERROR';

export interface VehicleServiceError {
  code: VehicleErrorCode;
  message: string;
  fieldErrors?: Partial<Record<keyof CreateVehicleInput, string>>;
}

