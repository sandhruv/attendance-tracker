import React, {useState} from 'react';
import {Alert, FlatList, Pressable, RefreshControl, Text, TextInput, View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import type {CompositeScreenProps} from '@react-navigation/native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useQuery, useQueryClient} from '@tanstack/react-query';

import {api, createEmployee} from '../api/client';
import {Chip, EmptyState, ErrorState, ListSkeleton, OfflineBanner, PrimaryButton, StatusPill} from '../components/ui';
import type {EmployeeListPage} from '../types/api';
import {useNetInfo} from '@react-native-community/netinfo';
import type {MainTabParamList, RootStackParamList} from '../navigation/navigationTypes';
import {errorMessage} from '../utils/errors';
import {COLORS, styles} from '../theme';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'People'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function PeopleScreen({navigation}: Props): React.JSX.Element {
  const isFocused = useIsFocused();
  const network = useNetInfo();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'employee' | 'hr'>('employee');
  const [busy, setBusy] = useState(false);

  const query = useQuery({
    queryKey: ['hr', 'accounts', search],
    queryFn: async () =>
      (await api.get<EmployeeListPage>('/hr/employees', {params: {page: 1, page_size: 100, ...(search.trim() ? {search: search.trim()} : {})}})).data,
    enabled: isFocused,
  });

  const submit = async () => {
    if (!name.trim() || !email.trim() || password.length < 8) {
      Alert.alert('Check the form', 'Name, email and a password of at least 8 characters are required.');
      return;
    }
    setBusy(true);
    try {
      await createEmployee({name: name.trim(), email: email.trim().toLowerCase(), password, role});
      await queryClient.invalidateQueries({queryKey: ['hr', 'accounts']});
      setShowForm(false);
      setName('');
      setEmail('');
      setPassword('');
      setRole('employee');
      Alert.alert('Account created', 'The new user can sign in with these credentials.');
    } catch (error) {
      Alert.alert('Could not create account', errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.flex}>
      <OfflineBanner offline={network.isConnected === false} />
      <View style={styles.pageContent}>
        <View style={styles.rowBetween}>
          <View>
            <Text style={styles.eyebrow}>ADMIN</Text>
            <Text style={styles.titleSmall}>Accounts</Text>
          </View>
          <Pressable onPress={() => setShowForm(value => !value)} style={styles.textButton} accessibilityRole="button">
            <Text style={styles.linkText}>{showForm ? 'Close' : '+ Add'}</Text>
          </Pressable>
        </View>
        {showForm ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>New account</Text>
            <Text style={styles.label}>Full name</Text>
            <TextInput onChangeText={setName} placeholder="Name" placeholderTextColor={COLORS.secondary} style={styles.input} value={name} />
            <Text style={[styles.label, styles.spacedLabel]}>Email</Text>
            <TextInput autoCapitalize="none" keyboardType="email-address" onChangeText={setEmail} placeholder="name@company.com" placeholderTextColor={COLORS.secondary} style={styles.input} value={email} />
            <Text style={[styles.label, styles.spacedLabel]}>Password (min 8)</Text>
            <TextInput autoCapitalize="none" onChangeText={setPassword} placeholder="Temporary password" placeholderTextColor={COLORS.secondary} secureTextEntry style={styles.input} value={password} />
            <View style={[styles.filterRow, {marginTop: 14}]}>
              <Chip label="Employee" selected={role === 'employee'} onPress={() => setRole('employee')} />
              <Chip label="HR" selected={role === 'hr'} onPress={() => setRole('hr')} />
            </View>
            <PrimaryButton title={busy ? 'Creating…' : 'Create account'} disabled={busy} onPress={submit} />
          </View>
        ) : null}
        <TextInput
          accessibilityLabel="Search accounts"
          onChangeText={setSearch}
          placeholder="Search name or email"
          placeholderTextColor={COLORS.secondary}
          style={styles.input}
          value={search}
        />
      </View>
      {query.isLoading ? (
        <ListSkeleton rows={3} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch().catch(() => undefined)} />
      ) : (
        <FlatList
          data={query.data?.items ?? []}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => query.refetch().then(() => undefined, () => undefined)} />}
          ListHeaderComponent={<Text style={styles.helperText}>{query.data?.total ?? 0} account(s)</Text>}
          ListEmptyComponent={<EmptyState text="No accounts found." />}
          renderItem={({item}) => (
            <Pressable
              onPress={() => navigation.navigate('EmployeeDetail', {employeeId: item.id})}
              style={styles.employeeCard}
              accessibilityRole="button">
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <View style={styles.rowCenter}>
                  <StatusPill value={item.role === 'hr' ? 'HR' : 'Employee'} tone={item.role === 'hr' ? 'good' : 'stale'} />
                  {!item.is_active ? <StatusPill value="Disabled" tone="danger" /> : null}
                </View>
              </View>
              <Text style={styles.bodyText}>{item.email}</Text>
              <Text style={styles.linkText}>Manage ›</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
