import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  PermissionsAndroid,
} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {useNetInfo} from '@react-native-community/netinfo';
import {NavigationContainer, useIsFocused} from '@react-navigation/native';
import {createNativeStackNavigator, NativeStackScreenProps} from '@react-navigation/native-stack';
import {QueryClient, QueryClientProvider, useQuery, useQueryClient} from '@tanstack/react-query';
import {Controller, useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {z} from 'zod';
import MapView, {Marker, Polyline} from 'react-native-maps';

import {api, login, logout} from './src/api/client';
import {API_BASE_URL} from './src/config/api';
import {loadAuth} from './src/storage/authStorage';
import {useAuthStore} from './src/store/authStore';
import type {
  ActiveEmployee,
  ActiveEmployeePage,
  AttendancePage,
  AttendanceSession,
  EmployeeDayRoutes,
} from './src/types/api';
import type {RootStackParamList} from './src/navigation/navigationTypes';
import {
  assertTrackingBridge,
  locationEvents,
  NativeTrackingStatus,
  PendingNativeLocation,
} from './src/services/locationTracking';
import {syncDurableLocationQueue} from './src/services/locationSync';
import {createEventId} from './src/utils/ids';
import {errorMessage} from './src/utils/errors';

const Stack = createNativeStackNavigator<RootStackParamList>();
const queryClient = new QueryClient({
  defaultOptions: {queries: {retry: 1, staleTime: 15_000}},
});
const COLORS = {
  primary: '#2563EB',
  primaryDark: '#1D4ED8',
  success: '#16A34A',
  danger: '#DC2626',
  background: '#F8FAFC',
  card: '#FFFFFF',
  text: '#0F172A',
  secondary: '#64748B',
  border: '#E2E8F0',
};
const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});
type LoginValues = z.infer<typeof loginSchema>;

function App(): React.JSX.Element {
  const user = useAuthStore(state => state.user);
  const accessToken = useAuthStore(state => state.accessToken);
  const ready = useAuthStore(state => state.ready);

  useEffect(() => {
    queryClient.clear();
  }, [user?.id]);

  useEffect(() => {
    if (!accessToken) {
      return;
    }
    try {
      assertTrackingBridge().setSyncCredentials(accessToken, API_BASE_URL).catch(error => {
        Alert.alert('Background sync unavailable', errorMessage(error));
      });
    } catch (error) {
      Alert.alert('Background sync unavailable', errorMessage(error));
    }
  }, [accessToken]);

  useEffect(() => {
    let active = true;
    loadAuth()
      .then(auth => {
        if (active && auth) {
          useAuthStore.getState().setAuth(auth);
        } else if (active) {
          useAuthStore.getState().setReady(true);
        }
      })
      .catch(error => {
        if (active) {
          useAuthStore.getState().setReady(true);
          Alert.alert('Secure storage unavailable', errorMessage(error));
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <NavigationContainer>
          <StatusBar barStyle="dark-content" />
          {!ready ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color={COLORS.primary} />
            </View>
          ) : (
            <Stack.Navigator
              key={user?.id ?? 'signed-out'}
              screenOptions={{
                headerStyle: {backgroundColor: COLORS.background},
                headerShadowVisible: false,
                headerTintColor: COLORS.text,
                contentStyle: {backgroundColor: COLORS.background},
              }}>
              {!user ? (
                <Stack.Screen name="Login" component={LoginScreen} options={{headerShown: false}} />
              ) : user.role === 'employee' ? (
                <>
                  <Stack.Screen name="Employee" component={EmployeeDashboard} options={{title: 'My shift'}} />
                  <Stack.Screen name="History" component={AttendanceHistory} options={{title: 'Attendance history'}} />
                </>
              ) : user.role === 'hr' ? (
                <>
                  <Stack.Screen name="HR" component={HRDashboard} options={{title: 'Workforce'}} />
                  <Stack.Screen name="EmployeeRoute" component={EmployeeRouteScreen} options={{title: 'Recorded route'}} />
                </>
              ) : (
                <Stack.Screen name="Login" component={LoginScreen} options={{headerShown: false}} />
              )}
            </Stack.Navigator>
          )}
        </NavigationContainer>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}

type LoginProps = NativeStackScreenProps<RootStackParamList, 'Login'>;

function LoginScreen(_props: LoginProps): React.JSX.Element {
  const [busy, setBusy] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const {control, handleSubmit, formState: {errors}} = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {email: '', password: ''},
  });

  const submit = async (values: LoginValues) => {
    setBusy(true);
    try {
      const user = await login(values.email.trim(), values.password);
      if (user.role !== 'employee' && user.role !== 'hr') {
        await logout();
        throw new Error('This account has an unsupported role.');
      }
    } catch (error) {
      Alert.alert('Sign in failed', errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.loginContent} keyboardShouldPersistTaps="handled">
        <View style={styles.brandMark}><Text style={styles.brandMarkText}>AT</Text></View>
        <Text style={styles.eyebrow}>ATTENDTRACK</Text>
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>Sign in to manage your workday.</Text>
        <View style={styles.card}>
          <Text style={styles.label}>Work email</Text>
          <Controller
            control={control}
            name="email"
            render={({field: {onChange, onBlur, value}}) => (
              <TextInput
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                onBlur={onBlur}
                onChangeText={onChange}
                placeholder="you@company.com"
                placeholderTextColor={COLORS.secondary}
                style={styles.input}
                value={value}
              />
            )}
          />
          {errors.email ? <Text style={styles.errorText}>{errors.email.message}</Text> : null}
          <Text style={[styles.label, styles.spacedLabel]}>Password</Text>
          <Controller
            control={control}
            name="password"
            render={({field: {onChange, onBlur, value}}) => (
              <TextInput
                autoCapitalize="none"
                onBlur={onBlur}
                onChangeText={onChange}
                placeholder="Enter your password"
                placeholderTextColor={COLORS.secondary}
                secureTextEntry={!passwordVisible}
                style={styles.input}
                value={value}
              />
            )}
          />
          <Pressable onPress={() => setPasswordVisible(value => !value)} accessibilityRole="button">
            <Text style={styles.linkText}>{passwordVisible ? 'Hide password' : 'Show password'}</Text>
          </Pressable>
          {errors.password ? <Text style={styles.errorText}>{errors.password.message}</Text> : null}
          <PrimaryButton title="Sign in" disabled={busy} onPress={handleSubmit(submit)} />
          {busy ? <ActivityIndicator style={styles.inlineLoader} color={COLORS.primary} /> : null}
        </View>
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Location transparency</Text>
          <Text style={styles.noticeText}>
            Location is collected only during an active, confirmed shift. A persistent Android
            notification indicates tracking, and authorized HR staff can view recorded locations.
          </Text>
        </View>
        <Text style={styles.footer}>Use your organization-provided account.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type EmployeeProps = NativeStackScreenProps<RootStackParamList, 'Employee'>;

function EmployeeDashboard({navigation}: EmployeeProps): React.JSX.Element {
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
  const session = currentQuery.data;
  const isCheckedIn = session?.status === 'checked_in';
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

  const signOut = async () => {
    try {
      if (isCheckedIn) {
        Alert.alert('Shift still active', 'Check out before signing out so tracking stops at the right time.');
        return;
      }
      await logout();
    } catch (error) {
      Alert.alert('Could not sign out', errorMessage(error));
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.pageContent}
      refreshControl={<RefreshControl refreshing={currentQuery.isRefetching} onRefresh={() => currentQuery.refetch().then(() => undefined, () => undefined)} />}>
      <View style={styles.rowBetween}>
        <View>
          <Text style={styles.eyebrow}>EMPLOYEE</Text>
          <Text style={styles.titleSmall}>Hello, {user?.name.split(' ')[0]}</Text>
        </View>
        <Pressable onPress={signOut} accessibilityRole="button" style={styles.textButton}>
          <Text style={styles.linkText}>Sign out</Text>
        </Pressable>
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
            <PrimaryButton
              title={isCheckedIn ? 'Check out' : 'Check in'}
              variant={isCheckedIn ? 'danger' : 'primary'}
              disabled={actionBusy}
              onPress={workAction}
            />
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
      <PrimaryButton title="Attendance history" variant="secondary" onPress={() => navigation.navigate('History')} />
    </ScrollView>
  );
}

async function requestLocationPermissions(): Promise<void> {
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

type HRProps = NativeStackScreenProps<RootStackParamList, 'HR'>;

function HRDashboard({navigation}: HRProps): React.JSX.Element {
  const isFocused = useIsFocused();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'checked_in' | 'checked_out'>('all');
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['hr', 'employees', search, filter, page],
    queryFn: async () =>
      (await api.get<ActiveEmployeePage>('/hr/active-employees', {
        params: {
          page,
          page_size: 25,
          ...(search.trim() ? {search: search.trim()} : {}),
          ...(filter !== 'all' ? {status: filter} : {}),
        },
      })).data,
    enabled: isFocused,
    refetchInterval: isFocused ? 30_000 : false,
  });
  const user = useAuthStore(state => state.user);
  const filtered = query.data?.items ?? [];
  useEffect(() => setPage(1), [search, filter]);

  return (
    <View style={styles.flex}>
      <View style={styles.pageContent}>
        <View style={styles.rowBetween}>
          <View>
            <Text style={styles.eyebrow}>HR CONSOLE</Text>
            <Text style={styles.titleSmall}>Team overview</Text>
          </View>
          <Pressable onPress={() => logout().catch(error => Alert.alert('Could not sign out', errorMessage(error)))} accessibilityRole="button" style={styles.textButton}>
            <Text style={styles.linkText}>Sign out</Text>
          </Pressable>
        </View>
        <Text style={styles.bodyText}>Signed in as {user?.name}</Text>
        {query.data ? (
          <View style={styles.statsRow}>
            <StatCard label="Team" value={query.data.total_employees} />
            <StatCard label="Working" value={query.data.checked_in_count} />
            <StatCard label="Away" value={query.data.checked_out_count} />
            <StatCard label="Stale GPS" value={query.data.stale_location_count} />
          </View>
        ) : null}
        <TextInput
          accessibilityLabel="Search employees"
          onChangeText={setSearch}
          placeholder="Search name or email"
          placeholderTextColor={COLORS.secondary}
          style={styles.input}
          value={search}
        />
        <View style={styles.filterRow}>
          {(['all', 'checked_in', 'checked_out'] as const).map(value => (
            <Pressable key={value} onPress={() => setFilter(value)} style={[styles.filterChip, filter === value && styles.filterChipSelected]}>
              <Text style={[styles.filterText, filter === value && styles.filterTextSelected]}>
                {value === 'all' ? 'Everyone' : value === 'checked_in' ? 'Checked in' : 'Checked out'}
              </Text>
            </Pressable>
          ))}
          <Pressable onPress={() => query.refetch().catch(() => undefined)} style={styles.refreshButton}>
            <Text style={styles.linkText}>Refresh</Text>
          </Pressable>
        </View>
        <View style={styles.rowBetween}>
          <Text style={styles.helperText}>{query.data ? `Page ${page} · ${query.data.total} matching employees` : ''}</Text>
          <View style={styles.rowBetween}>
            <Pressable disabled={page <= 1} onPress={() => setPage(value => value - 1)} style={styles.pageButton}>
              <Text style={styles.linkText}>Previous</Text>
            </Pressable>
            <Pressable
              disabled={!query.data || page * query.data.page_size >= query.data.total}
              onPress={() => setPage(value => value + 1)}
              style={styles.pageButton}>
              <Text style={styles.linkText}>Next</Text>
            </Pressable>
          </View>
        </View>
      </View>
      {query.isLoading ? (
        <View style={styles.centered}><ActivityIndicator color={COLORS.primary} /></View>
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch().catch(() => undefined)} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={employee => employee.employee_id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => query.refetch().then(() => undefined, () => undefined)} />}
          ListEmptyComponent={<EmptyState text="No matching employees." />}
          renderItem={({item}) => (
            <EmployeeCard employee={item} onPress={() => navigation.navigate('EmployeeRoute', {employeeId: item.employee_id, employeeName: item.name})} />
          )}
        />
      )}
    </View>
  );
}

type RouteProps = NativeStackScreenProps<RootStackParamList, 'EmployeeRoute'>;

function EmployeeRouteScreen({route}: RouteProps): React.JSX.Element {
  const today = new Date().toISOString().slice(0, 10);
  const [day, setDay] = useState(today);
  const query = useQuery({
    queryKey: ['hr', 'route', route.params.employeeId, day],
    queryFn: async () =>
      (await api.get<EmployeeDayRoutes>(`/hr/employee-route/${route.params.employeeId}`, {params: {date: day}})).data,
  });
  const points = query.data?.sessions.flatMap(session => session.points) ?? [];
  const initialRegion = points.length
    ? {latitude: points[0].latitude, longitude: points[0].longitude, latitudeDelta: 0.02, longitudeDelta: 0.02}
    : {latitude: 20.5937, longitude: 78.9629, latitudeDelta: 25, longitudeDelta: 25};

  return (
    <View style={styles.flex}>
      <View style={styles.routeHeader}>
        <Text style={styles.cardTitle}>{route.params.employeeName}</Text>
        <TextInput accessibilityLabel="Route date" onChangeText={setDay} placeholder="YYYY-MM-DD" style={[styles.input, styles.dateInput]} value={day} />
        <Text style={styles.helperText}>Recorded GPS points only; connecting lines do not represent the road travelled.</Text>
      </View>
      {query.isLoading ? (
        <View style={styles.centered}><ActivityIndicator color={COLORS.primary} /></View>
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch().catch(() => undefined)} />
      ) : (
        <>
          <MapView style={styles.map} initialRegion={initialRegion}>
            {query.data?.sessions.map(session => {
              const coords = session.points.map(point => ({latitude: point.latitude, longitude: point.longitude}));
              return (
                <React.Fragment key={session.session_id}>
                  {coords.length > 1 ? <Polyline coordinates={coords} strokeColor={COLORS.primary} strokeWidth={4} /> : null}
                  {coords.map((coordinate, index) => (
                    <Marker
                      key={`${session.session_id}-${index}`}
                      coordinate={coordinate}
                      pinColor={index === 0 ? '#16A34A' : index === coords.length - 1 ? '#DC2626' : '#2563EB'}
                      title={index === 0 ? 'First recorded point' : index === coords.length - 1 ? 'Last recorded point' : 'Recorded location'}
                      description={new Date(session.points[index].timestamp).toLocaleString()}
                    />
                  ))}
                </React.Fragment>
              );
            })}
          </MapView>
          <Text style={styles.mapFooter}>{points.length ? `${points.length} recorded location(s)` : 'No recorded locations for this date.'}</Text>
        </>
      )}
    </View>
  );
}

type HistoryProps = NativeStackScreenProps<RootStackParamList, 'History'>;

function AttendanceHistory(_props: HistoryProps): React.JSX.Element {
  const user = useAuthStore(state => state.user);
  const query = useQuery({
    queryKey: ['attendance', 'history', user?.id],
    queryFn: async () => (await api.get<AttendancePage>('/attendance/history')).data,
  });
  return query.isLoading ? (
    <View style={styles.centered}><ActivityIndicator color={COLORS.primary} /></View>
  ) : query.isError ? (
    <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch().catch(() => undefined)} />
  ) : (
    <FlatList
      data={query.data?.items ?? []}
      keyExtractor={item => item.session_id}
      contentContainerStyle={styles.listContent}
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => query.refetch().then(() => undefined, () => undefined)} />}
      ListEmptyComponent={<EmptyState text="No attendance history yet." />}
      renderItem={({item}) => (
        <View style={styles.employeeCard}>
          <Text style={styles.cardTitle}>{new Date(item.check_in_time).toLocaleDateString()}</Text>
          <Text style={styles.bodyText}>
            In {new Date(item.check_in_time).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
            {item.check_out_time ? ` · Out ${new Date(item.check_out_time).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}` : ' · Active'}
          </Text>
          <Text style={styles.helperText}>{item.duration_minutes ?? '—'} minutes · {item.status.replace('_', ' ')}</Text>
        </View>
      )}
    />
  );
}

function EmployeeCard({employee, onPress}: {employee: ActiveEmployee; onPress: () => void}): React.JSX.Element {
  return (
    <Pressable onPress={onPress} style={styles.employeeCard} accessibilityRole="button">
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>{employee.name}</Text>
        <StatusPill value={employee.status === 'checked_in' ? 'Checked in' : 'Checked out'} good={employee.status === 'checked_in'} />
      </View>
      <Text style={styles.bodyText}>{employee.email}</Text>
      <Text style={styles.helperText}>
        {employee.last_updated
          ? `${employee.location_freshness === 'recent' ? 'Recent' : 'Stale'} location · ${new Date(employee.last_updated).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}`
          : 'Location unavailable'}
      </Text>
      {employee.latitude !== null && employee.longitude !== null ? (
        <Text style={styles.helperText}>
          {employee.latitude.toFixed(5)}, {employee.longitude.toFixed(5)}
          {employee.accuracy !== null ? ` · ±${Math.round(employee.accuracy)} m` : ''}
        </Text>
      ) : null}
      <Text style={styles.linkText}>View recorded route ›</Text>
    </Pressable>
  );
}

function PrimaryButton({
  title,
  onPress,
  disabled = false,
  variant = 'primary',
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{disabled}}
      disabled={disabled}
      onPress={onPress}
      style={[styles.primaryButton, variant === 'secondary' && styles.secondaryButton, variant === 'danger' && styles.dangerButton, disabled && styles.disabledButton]}>
      <Text style={[styles.primaryButtonText, variant === 'secondary' && styles.secondaryButtonText]}>{title}</Text>
    </Pressable>
  );
}

function InfoRow({label, value, good}: {label: string; value: string; good?: boolean}): React.JSX.Element {
  return <View style={styles.infoRow}><Text style={styles.bodyText}>{label}</Text><Text style={[styles.infoValue, good && styles.goodText]}>{value}</Text></View>;
}

function StatCard({label, value}: {label: string; value: number}): React.JSX.Element {
  return <View style={styles.statCard}><Text style={styles.statNumber}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>;
}

function StatusPill({value, good}: {value: string; good: boolean}): React.JSX.Element {
  return <Text style={[styles.statusPill, good ? styles.statusPillGood : styles.statusPillStale]}>{value}</Text>;
}

function EmptyState({text}: {text: string}): React.JSX.Element {
  return <Text style={styles.emptyState}>{text}</Text>;
}

function ErrorState({message, onRetry}: {message: string; onRetry: () => void}): React.JSX.Element {
  return <View style={styles.errorBox}><Text style={styles.errorText}>{message}</Text><Pressable onPress={onRetry} accessibilityRole="button"><Text style={styles.linkText}>Try again</Text></Pressable></View>;
}

function formatDuration(milliseconds: number): string {
  const totalMinutes = Math.floor(milliseconds / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${minutes.toString().padStart(2, '0')}m`;
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  screen: {flex: 1, backgroundColor: COLORS.background},
  centered: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24},
  loginContent: {flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: 48, paddingBottom: 36},
  pageContent: {padding: 20, gap: 16},
  brandMark: {width: 56, height: 56, borderRadius: 18, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 24},
  brandMarkText: {color: 'white', fontSize: 20, fontWeight: '800'},
  eyebrow: {color: COLORS.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, marginBottom: 6},
  title: {fontSize: 30, lineHeight: 36, color: COLORS.text, fontWeight: '800'},
  titleSmall: {fontSize: 24, lineHeight: 30, color: COLORS.text, fontWeight: '800'},
  subtitle: {fontSize: 15, color: COLORS.secondary, marginTop: 8, marginBottom: 24},
  card: {backgroundColor: COLORS.card, borderRadius: 18, borderWidth: 1, borderColor: COLORS.border, padding: 20, marginBottom: 16},
  cardTitle: {fontSize: 17, fontWeight: '700', color: COLORS.text, marginBottom: 10},
  label: {fontSize: 13, fontWeight: '700', color: COLORS.text, marginBottom: 8},
  spacedLabel: {marginTop: 16},
  input: {backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, color: COLORS.text, fontSize: 15},
  linkText: {color: COLORS.primary, fontWeight: '700', fontSize: 14, marginTop: 8},
  primaryButton: {backgroundColor: COLORS.primary, borderRadius: 12, minHeight: 50, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, marginTop: 18},
  dangerButton: {backgroundColor: COLORS.danger},
  secondaryButton: {backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE'},
  disabledButton: {opacity: 0.55},
  primaryButtonText: {color: '#FFFFFF', fontWeight: '800', fontSize: 15},
  secondaryButtonText: {color: COLORS.primaryDark},
  notice: {backgroundColor: '#EFF6FF', borderColor: '#BFDBFE', borderWidth: 1, borderRadius: 14, padding: 15, marginTop: 4},
  noticeTitle: {color: COLORS.text, fontWeight: '800', marginBottom: 6},
  noticeText: {color: COLORS.secondary, fontSize: 13, lineHeight: 19},
  footer: {textAlign: 'center', color: COLORS.secondary, fontSize: 12, marginTop: 22},
  errorText: {color: COLORS.danger, fontSize: 13, marginTop: 6},
  inlineLoader: {marginTop: 12},
  cardLoader: {margin: 20},
  rowBetween: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  textButton: {padding: 8},
  statusRow: {flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 12, marginBottom: 8},
  statusDot: {width: 10, height: 10, borderRadius: 5},
  statusText: {fontSize: 20, fontWeight: '800', color: COLORS.text},
  bodyText: {color: COLORS.secondary, fontSize: 14, lineHeight: 20},
  helperText: {color: COLORS.secondary, fontSize: 12, lineHeight: 17, marginTop: 6},
  infoRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: COLORS.border},
  infoValue: {color: COLORS.text, fontWeight: '700', fontSize: 13},
  goodText: {color: COLORS.success},
  statsRow: {flexDirection: 'row', gap: 8},
  statCard: {flex: 1, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, padding: 13, borderRadius: 14},
  statNumber: {fontSize: 22, fontWeight: '800', color: COLORS.text},
  statLabel: {fontSize: 11, color: COLORS.secondary, marginTop: 3},
  filterRow: {flexDirection: 'row', alignItems: 'center', gap: 7},
  filterChip: {borderRadius: 18, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card, paddingHorizontal: 10, paddingVertical: 7},
  filterChipSelected: {backgroundColor: COLORS.primary, borderColor: COLORS.primary},
  filterText: {fontSize: 11, color: COLORS.secondary, fontWeight: '700'},
  filterTextSelected: {color: '#FFFFFF'},
  refreshButton: {marginLeft: 'auto', padding: 4},
  pageButton: {paddingHorizontal: 7},
  listContent: {paddingHorizontal: 20, paddingBottom: 28, gap: 10},
  employeeCard: {backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: 16, padding: 16, marginBottom: 10},
  statusPill: {overflow: 'hidden', borderRadius: 16, paddingHorizontal: 9, paddingVertical: 5, fontSize: 11, fontWeight: '800'},
  statusPillGood: {color: COLORS.success, backgroundColor: '#DCFCE7'},
  statusPillStale: {color: COLORS.secondary, backgroundColor: '#F1F5F9'},
  emptyState: {textAlign: 'center', color: COLORS.secondary, marginTop: 32, padding: 24},
  errorBox: {margin: 20, padding: 16, borderRadius: 14, backgroundColor: '#FEF2F2'},
  routeHeader: {padding: 16, paddingBottom: 10},
  dateInput: {marginTop: 4},
  map: {flex: 1},
  mapFooter: {padding: 12, textAlign: 'center', color: COLORS.secondary, backgroundColor: COLORS.card},
});

export default App;
