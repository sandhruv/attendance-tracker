import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  PermissionsAndroid,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import {useNetInfo} from '@react-native-community/netinfo';
import {useQuery, useQueryClient} from '@tanstack/react-query';

import {api} from '../api/client';
import {ErrorState, InfoRow, OfflineBanner, PrimaryButton} from '../components/ui';
import type {AttendanceSession} from '../types/api';
import {useAuthStore} from '../store/authStore';
import {
  assertTrackingBridge,
  locationEvents,
  NativeTrackingStatus,
  PendingNativeLocation,
} from '../services/locationTracking';
import {syncDurableLocationQueue} from '../services/locationSync';
import {createEventId} from '../utils/ids';
import {errorMessage} from '../utils/errors';
import {COLORS, styles} from '../theme';

export async function requestLocationPermissions(): Promise<void> {
  const fine = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION, {
    title: 'Location for your active shift',
    message: 'AttendTrack uses location while you are checked in to record your shift route.',
    buttonPositive: 'Continue',
    buttonNegative: 'Not now',
  });
  if (fine !== PermissionsAndroid.RESULTS.GRANTED) {
    throw new Error('Location permission is required to check in. You can enable it in app settings.');
  }
  if (Number(Platform.Version) >= 29) {
    const background = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION,
      {
        title: 'Location during your active shift',
        message: 'Allow location access all the time so Android can continue the visible tracking service when the screen is locked.',
        buttonPositive: 'Continue',
        buttonNegative: 'Not now',
      },
    );
    if (background !== PermissionsAndroid.RESULTS.GRANTED) {
      Alert.alert(
        'Background location permission needed',
        'Open app settings and allow location access all the time to track a shift while the screen is locked.',
        [
          {text: 'Cancel', style: 'cancel'},
          {text: 'Open settings', onPress: () => Linking.openSettings().catch(error => Alert.alert('Unable to open settings', errorMessage(error)))},
        ],
      );
      throw new Error('Background location permission is required for a locked-screen shift.');
    }
  }
  if (Number(Platform.Version) >= 33) {
    const notification = await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS' as never, {
      title: 'Shift tracking notification',
      message: 'Android shows a persistent notification while location tracking is active.',
      buttonPositive: 'Allow',
      buttonNegative: 'Not now',
    });
    if (notification !== PermissionsAndroid.RESULTS.GRANTED) {
      throw new Error('Notification permission is required so Android can show the active tracking notice.');
    }
  }
}

function formatDuration(milliseconds: number): string {
  const totalMinutes = Math.floor(milliseconds / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${minutes.toString().padStart(2, '0')}m`;
}

export function EmployeeDashboard(): React.JSX.Element {
  const user = useAuthStore(state => state.user);
  const queryClientRef = useQueryClient();
  const [actionBusy, setActionBusy] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [pending, setPending] = useState(0);
  const [trackingStatus, setTrackingStatus] = useState<NativeTrackingStatus | null>(null);
  const [lastLocation, setLastLocation] = useState<PendingNativeLocation | null>(null);
  const [trackingMessage, setTrackingMessage] = useState<string | null>(null);
  const checkInEventId = useRef<string | null>(null);
  const checkOutEventId = useRef<string | null>(null);
  const network = useNetInfo();
  const currentQuery = useQuery({
    queryKey: ['attendance', 'current', user?.id],
    queryFn: async () => (await api.get<AttendanceSession | null>('/attendance/current')).data,
  });
  const historyQuery = useQuery({
    queryKey: ['attendance', 'history', 'week', user?.id],
    queryFn: async () =>
      (await api.get<{items: AttendanceSession[]; total: number}>('/attendance/history', {params: {page: 1, page_size: 100}})).data,
  });
  const session = currentQuery.data;
  const isCheckedIn = session?.status === 'checked_in';

  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - 6);
  weekStart.setHours(0, 0, 0, 0);
  const weekItems = (historyQuery.data?.items ?? []).filter(item => new Date(item.check_in_time) >= weekStart);
  const weekMinutes = weekItems.reduce((sum, item) => sum + (item.duration_minutes ?? 0), 0);
  const weekDays = new Set(weekItems.map(item => new Date(item.check_in_time).toDateString())).size;
  const [clock, setClock] = useState(Date.now());

  useEffect(() => {
    if (!isCheckedIn) {
      return;
    }
    const timer = setInterval(() => setClock(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, [isCheckedIn]);

  const refreshNativeState = async () => {
    try {
      const native = assertTrackingBridge();
      const [runtimeStatus, pendingCount, latest] = await Promise.all([
        native.getTrackingStatus(),
        native.getPendingLocationCount(),
        native.getLastLocation(),
      ]);
      setTracking(runtimeStatus.foregroundService);
      setTrackingStatus(runtimeStatus);
      setPending(pendingCount);
      setLastLocation(latest);
    } catch {
      setTracking(false);
      setTrackingStatus(null);
      setTrackingMessage('Could not read the native tracking status. Refresh the screen or reopen the app.');
    }
  };

  useEffect(() => {
    refreshNativeState().catch(error => Alert.alert('Tracking status unavailable', errorMessage(error)));
    const subscription = locationEvents?.addListener('locationCaptured', () => {
      syncDurableLocationQueue()
        .catch(error => Alert.alert('Location sync pending', errorMessage(error)))
        .finally(() => refreshNativeState().catch(error => Alert.alert('Tracking status unavailable', errorMessage(error))));
    });
    return () => subscription?.remove();
  }, []);

  const workAction = async () => {
    if (actionBusy) {
      return;
    }
    setActionBusy(true);
    setTrackingMessage(null);
    try {
      await requestLocationPermissions();
      const native = assertTrackingBridge();
      const location = await native.getCurrentLocation();
      if (location.isMocked) {
        throw new Error('Mock locations are not accepted. Disable mock-location apps and try again.');
      }
      if (location.accuracy !== null && location.accuracy > 100) {
        throw new Error('Location accuracy is too low. Move to an area with a clearer GPS signal.');
      }
      if (isCheckedIn && session) {
        if (!checkOutEventId.current) {
          checkOutEventId.current = createEventId();
        }
        await api.post('/attendance/check-out', {
          session_id: session.session_id,
          client_event_id: checkOutEventId.current,
          latitude: location.latitude,
          longitude: location.longitude,
          accuracy: location.accuracy,
          altitude: location.altitude,
          speed: location.speed,
          bearing: location.bearing,
          timestamp: location.timestamp,
          is_mocked: location.isMocked,
          provider: location.provider,
          event_type: 'check_out',
        });
        checkOutEventId.current = null;
        await queryClientRef.invalidateQueries({queryKey: ['attendance']});
        let stopError: string | null = null;
        let syncError: string | null = null;
        try {
          await native.stopTracking();
        } catch (error) {
          stopError = errorMessage(error);
        }
        try {
          await syncDurableLocationQueue();
        } catch (error) {
          syncError = errorMessage(error);
          try {
            setPending(await native.getPendingLocationCount());
          } catch {
            setPending(0);
          }
        }
        setTrackingMessage(
          stopError
            ? `Check-out is confirmed, but tracking could not stop: ${stopError}. Contact support.`
            : syncError
              ? `Check-out confirmed and tracking stopped. Queued locations remain pending sync: ${syncError}`
              : 'Your check-out was confirmed and location tracking has stopped.',
        );
      } else {
        if (!checkInEventId.current) {
          checkInEventId.current = createEventId();
        }
        const response = await api.post<{session_id: string}>('/attendance/check-in', {
          client_event_id: checkInEventId.current,
          latitude: location.latitude,
          longitude: location.longitude,
          accuracy: location.accuracy,
          altitude: location.altitude,
          speed: location.speed,
          bearing: location.bearing,
          timestamp: location.timestamp,
          is_mocked: location.isMocked,
          provider: location.provider,
          event_type: 'check_in',
        });
        checkInEventId.current = null;
        try {
          await native.startTracking(response.data.session_id);
          setTrackingMessage('Shift confirmed. Background location tracking is active.');
        } catch (error) {
          setTrackingMessage(
            `Shift is confirmed, but tracking did not start: ${errorMessage(error)} Open the app and retry tracking.`,
          );
        }
      }
      await queryClientRef.invalidateQueries({queryKey: ['attendance']});
      await refreshNativeState();
    } catch (error) {
      Alert.alert(isCheckedIn ? 'Could not check out' : 'Could not check in', errorMessage(error));
      await queryClientRef.invalidateQueries({queryKey: ['attendance', 'current', user?.id]});
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <View style={styles.flex}>
      <OfflineBanner offline={network.isConnected === false} />
      <ScrollView
        contentContainerStyle={styles.pageContent}
        refreshControl={<RefreshControl refreshing={currentQuery.isRefetching} onRefresh={() => currentQuery.refetch().then(() => undefined, () => undefined)} />}>
        <View>
          <Text style={styles.eyebrow}>EMPLOYEE</Text>
          <Text style={styles.titleSmall}>Hello, {user?.name.split(' ')[0]}</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.label}>TODAY · {new Date().toLocaleDateString()}</Text>
          {currentQuery.isLoading ? (
            <ActivityIndicator color={COLORS.primary} style={styles.cardLoader} />
          ) : currentQuery.isError ? (
            <ErrorState message={errorMessage(currentQuery.error)} onRetry={() => currentQuery.refetch().catch(() => undefined)} />
          ) : (
            <>
              <View style={styles.statusRow}>
                <View style={[styles.statusDot, {backgroundColor: isCheckedIn ? COLORS.success : COLORS.secondary}]} />
                <Text style={styles.statusText}>{isCheckedIn ? 'Checked in' : 'Checked out'}</Text>
              </View>
              {session?.check_in_time ? (
                <Text style={styles.bodyText}>Shift started {new Date(session.check_in_time).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}</Text>
              ) : null}
              {isCheckedIn && session?.check_in_time ? (
                <Text style={styles.helperText}>
                  Shift duration: {formatDuration(Math.max(0, clock - new Date(session.check_in_time).getTime()))}
                </Text>
              ) : null}
              {actionBusy ? <ActivityIndicator style={styles.inlineLoader} color={COLORS.primary} /> : null}
              {trackingMessage ? <Text style={styles.helperText}>{trackingMessage}</Text> : null}
              {isCheckedIn && session && !tracking ? (
                <PrimaryButton
                  title="Resume location tracking"
                  variant="secondary"
                  disabled={actionBusy}
                  onPress={async () => {
                    setActionBusy(true);
                    try {
                      await requestLocationPermissions();
                      await assertTrackingBridge().startTracking(session.session_id);
                      setTrackingMessage('Location tracking has resumed.');
                    } catch (error) {
                      setTrackingMessage(errorMessage(error));
                    } finally {
                      setActionBusy(false);
                      refreshNativeState().catch(error => Alert.alert('Tracking status unavailable', errorMessage(error)));
                    }
                  }}
                />
              ) : null}
            </>
          )}
        </View>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>This week</Text>
          {historyQuery.isLoading ? (
            <ActivityIndicator color={COLORS.primary} style={styles.cardLoader} />
          ) : historyQuery.isError ? (
            <ErrorState message={errorMessage(historyQuery.error)} onRetry={() => historyQuery.refetch().catch(() => undefined)} />
          ) : (
            <>
              <InfoRow label="Sessions" value={`${weekItems.length}`} />
              <InfoRow label="Days worked" value={`${weekDays}`} />
              <InfoRow label="Tracked time" value={`${Math.floor(weekMinutes / 60)}h ${weekMinutes % 60}m`} good={weekMinutes > 0} />
            </>
          )}
        </View>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Shift tracking</Text>
          <InfoRow
            label="Location permission"
            value={
              trackingStatus?.fineLocation
                ? trackingStatus.backgroundLocation
                  ? 'Precise · background allowed'
                  : 'Precise · background denied'
                : trackingStatus?.coarseLocation
                  ? 'Approximate only'
                  : 'Not granted'
            }
            good={Boolean(trackingStatus?.fineLocation && trackingStatus.backgroundLocation)}
          />
          <InfoRow
            label="Location services"
            value={trackingStatus?.locationServicesEnabled ? 'Enabled' : 'Disabled'}
            good={Boolean(trackingStatus?.locationServicesEnabled)}
          />
          <InfoRow
            label="Tracking notification"
            value={trackingStatus?.notifications ? 'Allowed' : 'Not allowed'}
            good={Boolean(trackingStatus?.notifications)}
          />
          <InfoRow label="Foreground service" value={tracking ? 'Active' : isCheckedIn ? 'Not active' : 'Stopped'} good={tracking} />
          <InfoRow
            label="Network"
            value={network.isConnected === null ? 'Unknown' : network.isConnected ? 'Connected' : 'Offline'}
            good={Boolean(network.isConnected)}
          />
          <InfoRow
            label="Last location"
            value={lastLocation ? new Date(lastLocation.timestamp).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}) : 'Unavailable'}
          />
          <InfoRow label="Queued locations" value={`${pending} pending`} />
        </View>
      </ScrollView>
      <View style={styles.stickyBar}>
        <PrimaryButton
          title={isCheckedIn ? 'Check out' : 'Check in'}
          variant={isCheckedIn ? 'danger' : 'primary'}
          disabled={actionBusy || currentQuery.isLoading}
          onPress={workAction}
        />
      </View>
    </View>
  );
}
