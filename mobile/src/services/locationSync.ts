import {api} from '../api/client';
import {assertTrackingBridge} from './locationTracking';

export async function syncDurableLocationQueue(): Promise<number> {
  const native = assertTrackingBridge();
  const pending = await native.getPendingLocations();
  const sessionId = pending[0]?.sessionId;
  if (!sessionId || pending.length === 0) {
    return 0;
  }
  await native.syncPendingLocations();
  const matchingSession = pending.filter(event => event.sessionId === sessionId);
  const {data} = await api.post<{
    results: Array<{client_event_id: string; status: string}>;
  }>('/attendance/pings/batch', {
    session_id: sessionId,
    locations: matchingSession.map(event => ({
      client_event_id: event.client_event_id,
      latitude: event.latitude,
      longitude: event.longitude,
      timestamp: event.timestamp,
      accuracy: event.accuracy,
      altitude: event.altitude,
      speed: event.speed,
      bearing: event.bearing,
      is_mocked: event.isMocked,
      provider: event.provider,
      event_type: event.eventType,
    })),
  });
  const confirmed = data.results
    .filter(result => result.status === 'inserted' || result.status === 'duplicate')
    .map(result => result.client_event_id);
  await native.markLocationsSynced(confirmed);
  return confirmed.length;
}
