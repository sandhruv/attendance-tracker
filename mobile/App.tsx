import React, {useEffect} from 'react';
import {ActivityIndicator, Alert, View} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {StatusBar} from 'react-native';

import {EmployeeDashboard} from './src/screens/EmployeeDashboard';
import {EmployeeDetailScreen} from './src/screens/EmployeeDetailScreen';
import {EmployeeRouteScreen} from './src/screens/EmployeeRouteScreen';
import {HRDashboard} from './src/screens/HRDashboard';
import {LeaveScreen} from './src/screens/LeaveScreen';
import {LoginScreen} from './src/screens/LoginScreen';
import {PeopleScreen} from './src/screens/PeopleScreen';
import {ProfileScreen} from './src/screens/ProfileScreen';
import {ReportsScreen} from './src/screens/ReportsScreen';
import {AttendanceHistory} from './src/screens/AttendanceHistory';
import {API_BASE_URL} from './src/config/api';
import {loadAuth} from './src/storage/authStorage';
import {useAuthStore} from './src/store/authStore';
import type {MainTabParamList, RootStackParamList} from './src/navigation/navigationTypes';
import {assertTrackingBridge} from './src/services/locationTracking';
import {errorMessage} from './src/utils/errors';
import {COLORS, styles} from './src/theme';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();
const queryClient = new QueryClient({
  defaultOptions: {queries: {retry: 1, staleTime: 15_000}},
});

function MainTabs(): React.JSX.Element {
  const user = useAuthStore(state => state.user);
  const tabOptions = {
    headerStyle: {backgroundColor: COLORS.background},
    headerShadowVisible: false,
    headerTintColor: COLORS.text,
    tabBarActiveTintColor: COLORS.primary,
    tabBarInactiveTintColor: COLORS.secondary,
    tabBarStyle: {backgroundColor: COLORS.card, borderTopColor: COLORS.border},
  };
  return (
    <Tab.Navigator screenOptions={tabOptions}>
      {user?.role === 'hr' ? (
        <>
          <Tab.Screen name="Team" component={HRDashboard} options={{title: 'Team'}} />
          <Tab.Screen name="Leave" component={LeaveScreen} options={{title: 'Leave'}} />
          <Tab.Screen name="Reports" component={ReportsScreen} options={{title: 'Reports'}} />
          <Tab.Screen name="People" component={PeopleScreen} options={{title: 'People'}} />
          <Tab.Screen name="Profile" component={ProfileScreen} options={{title: 'Profile'}} />
        </>
      ) : (
        <>
          <Tab.Screen name="Shift" component={EmployeeDashboard} options={{title: 'My shift'}} />
          <Tab.Screen name="History" component={AttendanceHistory} options={{title: 'History'}} />
          <Tab.Screen name="Leave" component={LeaveScreen} options={{title: 'Leave'}} />
          <Tab.Screen name="Profile" component={ProfileScreen} options={{title: 'Profile'}} />
        </>
      )}
    </Tab.Navigator>
  );
}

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
              ) : (
                <>
                  <Stack.Screen name="Main" component={MainTabs} options={{headerShown: false}} />
                  <Stack.Screen name="EmployeeRoute" component={EmployeeRouteScreen} options={{title: 'Recorded route'}} />
                  <Stack.Screen name="EmployeeDetail" component={EmployeeDetailScreen} options={{title: 'Account'}} />
                </>
              )}
            </Stack.Navigator>
          )}
        </NavigationContainer>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}

export default App;
