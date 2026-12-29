import React, {useEffect, useState} from 'react';
import {ActivityIndicator, View, StatusBar, Platform} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';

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
import {SplashScreen} from './src/screens/SplashScreen';
import {API_BASE_URL} from './src/config/api';
import {loadAuth} from './src/storage/authStorage';
import {useAuthStore} from './src/store/authStore';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator;

function MainTabs({user}: {user: any}) {
  return (
    <Tab.Navigator>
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
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <StatusBar barStyle="dark-content" />
        {!ready ? (
          <View style={{flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC'}}>
            <ActivityIndicator size="large" color="#1E293B" />
          </View>
        ) : (
          <>
            <Stack.Navigator
              screenOptions={{
                headerStyle: {backgroundColor: '#1E293B'},
                headerTitleStyle: {color: '#FFFFFF', fontWeight: '700'},
                headerBackTitleStyle: {color: '#FFFFFF'},
                headerShown: false,
              }}>
              {!user ? (
                <Stack.Screen name="Login" component={LoginScreen} />
              ) : (
                <>
                  <Stack.Screen name="Main" component={MainTabs} />
                  <Stack.Screen name="EmployeeRoute" component={EmployeeRouteScreen} options={{title: 'Recorded route'}} />
                  <Stack.Screen name="EmployeeDetail" component={EmployeeDetailScreen} options={{title: 'Account'}} />
                </>
              )}
            </Stack.Navigator>
          </>
        )}
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

export default App;