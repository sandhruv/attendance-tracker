import {api} from '../src/api/client';
import {syncDurableLocationQueue} from '../src/services/locationSync';

const mockNative = {
  getPendingLocations: jest.fn(),
  markLocationsSynced: jest.fn(),
  syncPendingLocations: jest.fn(),
};

jest.mock('../src/api/client', () => ({api: {post: jest.fn()}}));
jest.mock('../src/services/locationTracking', () => ({
  assertTrackingBridge: () => mockNative,
}));

describe('syncDurableLocationQueue', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('marks only server-confirmed event IDs and keeps rejected entries queued', async () => {
    mockNative.getPendingLocations.mockResolvedValue([
      {
        client_event_id: 'accepted-id',
        sessionId: 'session-one',
        eventType: 'movement',
        latitude: 12.1,
        longitude: 77.1,
        accuracy: 5,
        altitude: null,
        speed: null,
        bearing: null,
        timestamp: '2026-12-28T04:00:00Z',
        isMocked: false,
        provider: 'fused',
      },
      {
        client_event_id: 'other-session-id',
        sessionId: 'session-two',
        eventType: 'periodic_ping',
        latitude: 12.2,
        longitude: 77.2,
        accuracy: 8,
        altitude: null,
        speed: null,
        bearing: null,
        timestamp: '2026-12-28T04:01:00Z',
        isMocked: false,
        provider: 'fused',
      },
    ]);
    (api.post as jest.Mock).mockResolvedValue({
      data: {
        results: [
          {client_event_id: 'accepted-id', status: 'inserted'},
          {client_event_id: 'rejected-id', status: 'rejected'},
        ],
      },
    });

    await expect(syncDurableLocationQueue()).resolves.toBe(1);
    expect(api.post).toHaveBeenCalledWith(
      '/attendance/pings/batch',
      expect.objectContaining({
        session_id: 'session-one',
        locations: [expect.objectContaining({client_event_id: 'accepted-id'})],
      }),
    );
    expect(mockNative.markLocationsSynced).toHaveBeenCalledWith(['accepted-id']);
    expect(mockNative.syncPendingLocations).toHaveBeenCalledTimes(1);
  });

  it('does not send an empty local queue', async () => {
    mockNative.getPendingLocations.mockResolvedValue([]);

    await expect(syncDurableLocationQueue()).resolves.toBe(0);
    expect(api.post).not.toHaveBeenCalled();
    expect(mockNative.markLocationsSynced).not.toHaveBeenCalled();
  });
});
