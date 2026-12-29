import React, {useState} from 'react';
import {Alert, ScrollView, Text, TextInput, View} from 'react-native';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import {api, resetEmployeePassword, updateEmployee} from '../api/client';
import {Chip, ErrorState, Loader, PrimaryButton, StatusPill} from '../components/ui';
import type {AttendanceSummaryPage, EmployeeListPage} from '../types/api';
import {useAuthStore} from '../store/authStore';
import type {RootStackParamList} from '../navigation/navigationTypes';
import {errorMessage} from '../utils/errors';
import {COLORS, styles} from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'EmployeeDetail'>;

export function EmployeeDetailScreen({route, navigation}: Props): React.JSX.Element {
  const me = useAuthStore(state => state.user);
  const queryClient = useQueryClient();
  const employeeId = route.params.employeeId;
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const query = useQuery({
    queryKey: ['hr', 'accounts', 'all'],
    queryFn: async () => (await api.get<EmployeeListPage>('/hr/employees', {params: {page: 1, page_size: 100}})).data,
  });
  const sessions = useQuery({
    queryKey: ['hr', 'summary', 'employee', employeeId],
    queryFn: async () =>
      (await api.get<AttendanceSummaryPage>('/hr/attendance-summary', {params: {employee_id: employeeId, page: 1, page_size: 10}})).data,
  });
  const employee = query.data?.items.find(item => item.id === employeeId);

  const run = async (action: () => Promise<void>, success: string) => {
    setBusy(true);
    try {
      await action();
      await queryClient.invalidateQueries({queryKey: ['hr']});
      Alert.alert(success);
    } catch (error) {
      Alert.alert('Action failed', errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  if (query.isLoading) {
    return <Loader />;
  }
  if (query.isError || !employee) {
    return <ErrorState message={query.error ? errorMessage(query.error) : 'Employee not found'} onRetry={() => query.refetch().catch(() => undefined)} />;
  }

  const isSelf = employee.id === me?.id;
  const totalMinutes = (sessions.data?.items ?? []).reduce((sum, item) => sum + (item.duration_minutes ?? 0), 0);

  return (
    <ScrollView contentContainerStyle={styles.pageContent}>
      <View>
        <Text style={styles.eyebrow}>{employee.role === 'hr' ? 'HR ACCOUNT' : 'EMPLOYEE ACCOUNT'}</Text>
        <Text style={styles.titleSmall}>{employee.name}</Text>
        <Text style={styles.bodyText}>{employee.email}</Text>
      </View>
      <View style={styles.rowCenter}>
        <StatusPill value={employee.is_active ? 'Active' : 'Disabled'} tone={employee.is_active ? 'good' : 'danger'} />
        <StatusPill value={employee.role === 'hr' ? 'HR' : 'Employee'} tone="stale" />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Role & access</Text>
        <View style={styles.filterRow}>
          <Chip label="Employee" selected={employee.role === 'employee'} onPress={() => isSelf ? undefined : run(() => updateEmployee(employee.id, {role: 'employee'}), 'Role updated')} />
          <Chip label="HR" selected={employee.role === 'hr'} onPress={() => isSelf ? undefined : run(() => updateEmployee(employee.id, {role: 'hr'}), 'Role updated')} />
        </View>
        {isSelf ? <Text style={styles.helperText}>You cannot change your own role.</Text> : null}
        <PrimaryButton
          title={employee.is_active ? 'Deactivate account' : 'Activate account'}
          variant={employee.is_active ? 'danger' : 'secondary'}
          disabled={busy || isSelf}
          onPress={() =>
            Alert.alert(
              employee.is_active ? 'Deactivate account?' : 'Activate account?',
              employee.is_active
                ? 'They will be signed out everywhere and cannot log in until reactivated.'
                : 'They will be able to sign in again.',
              [
                {text: 'Cancel', style: 'cancel'},
                {
                  text: employee.is_active ? 'Deactivate' : 'Activate',
                  onPress: () =>
                    run(async () => {
                      await updateEmployee(employee.id, {is_active: !employee.is_active});
                    }, employee.is_active ? 'Account deactivated' : 'Account activated'),
                },
              ],
            )
          }
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Reset password</Text>
        <TextInput
          autoCapitalize="none"
          onChangeText={setNewPassword}
          placeholder="New password (min 8 characters)"
          placeholderTextColor={COLORS.secondary}
          secureTextEntry
          style={styles.input}
          value={newPassword}
        />
        <PrimaryButton
          title={busy ? 'Working…' : 'Reset password'}
          variant="secondary"
          disabled={busy || newPassword.length < 8}
          onPress={() =>
            run(async () => {
              await resetEmployeePassword(employee.id, newPassword);
              setNewPassword('');
            }, 'Password reset · all sessions revoked')
          }
        />
        <Text style={styles.helperText}>The user will be signed out on all devices.</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Recent attendance</Text>
        <Text style={styles.statNumber}>{sessions.data?.total ?? '—'} sessions</Text>
        <Text style={styles.statLabel}>Last 10 · {Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m tracked</Text>
        {(sessions.data?.items ?? []).slice(0, 5).map(item => (
          <View key={item.session_id} style={styles.infoRow}>
            <Text style={styles.bodyText}>
              {new Date(item.check_in_time).toLocaleDateString()} · {new Date(item.check_in_time).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
            </Text>
            <Text style={styles.infoValue}>{item.duration_minutes ?? '—'} min</Text>
          </View>
        ))}
        {sessions.isError ? <Text style={styles.errorText}>Could not load sessions.</Text> : null}
      </View>

      <PrimaryButton
        title="View recorded route"
        variant="secondary"
        onPress={() => navigation.navigate('EmployeeRoute', {employeeId: employee.id, employeeName: employee.name})}
      />
    </ScrollView>
  );
}
