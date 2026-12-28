import {NativeEventEmitter, NativeModules, Platform} from 'react-native';

export interface NativeLocation {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  altitude: number | null;
  speed: number | null;
  bearing: number | null;
  timestamp: string;
  isMocked: boolean;
  provider: string;
}

export interface PendingNativeLocation extends NativeLocation {
  client_event_id: string;
  sessionId: string;
  eventType: 'movement' | 'periodic_ping';
}

export interface NativeTrackingStatus {
  fineLocation: boolean;
  coarseLocation: boolean;
  backgroundLocation: boolean;
  notifications: boolean;
  locationServicesEnabled: boolean;
  foregroundService: boolean;
}

interface LocationTrackingBridge {
  startTracking(sessionId: string): Promise<void>;
  stopTracking(): Promise<void>;
  isTracking(): Promise<boolean>;
  getCurrentLocation(): Promise<NativeLocation>;
  getPendingLocationCount(): Promise<number>;
  getLastLocation(): Promise<PendingNativeLocation | null>;
  getTrackingStatus(): Promise<NativeTrackingStatus>;
  getPendingLocations(): Promise<PendingNativeLocation[]>;
  markLocationsSynced(eventIds: string[]): Promise<void>;
  syncPendingLocations(): Promise<void>;
  setSyncCredentials(accessToken: string, apiBaseUrl: string): Promise<void>;
  clearSyncCredentials(): Promise<void>;
}

const bridge = NativeModules.LocationTracking as
  | LocationTrackingBridge
  | undefined;

export function assertTrackingBridge(): LocationTrackingBridge {
  if (Platform.OS !== 'android' || !bridge) {
    throw new Error('Native Android location tracking is not available in this build.');
  }
  return bridge;
}

export const locationEvents = bridge
  ? new NativeEventEmitter(NativeModules.LocationTracking)
  : null;
