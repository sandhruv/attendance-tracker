import React, {useEffect, useState} from 'react';
import {FlatList, Pressable, RefreshControl, Text, TextInput, View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import type {CompositeScreenProps} from '@react-navigation/native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useQuery} from '@tanstack/react-query';

import {api} from '../api/client';
import {Chip, EmptyState, ErrorState, ListSkeleton, OfflineBanner, StatCard, StatusPill} from '../components/ui';
import type {ActiveEmployee, ActiveEmployeePage} from '../types/api';
import {useNetInfo} from '@react-native-community/netinfo';
import type {MainTabParamList, RootStackParamList} from '../navigation/navigationTypes';
import {errorMessage} from '../utils/errors';
import {COLORS, styles} from '../theme';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Team'>,
  NativeStackScreenProps<RootStackParamList>
>;

function EmployeeCard({employee, onPress}: {employee: ActiveEmployee; onPress: () => void}): React.JSX.Element {
  return (
    <Pressable onPress={onPress} style={styles.employeeCard} accessibilityRole="button">
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>{employee.name}</Text>
        <StatusPill value={employee.status === 'checked_in' ? 'Checked in' : 'Checked out'} tone={employee.status === 'checked_in' ? 'good' : 'stale'} />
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
      <Text style={styles.linkText}>View employee ›</Text>
    </Pressable>
  );
}

export function HRDashboard({navigation}: Props): React.JSX.Element {
  const isFocused = useIsFocused();
  const network = useNetInfo();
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
  const filtered = query.data?.items ?? [];
  useEffect(() => setPage(1), [search, filter]);

  return (
    <View style={styles.flex}>
      <OfflineBanner offline={network.isConnected === false} />
      <View style={styles.pageContent}>
        <View>
          <Text style={styles.eyebrow}>HR CONSOLE</Text>
          <Text style={styles.titleSmall}>Team overview</Text>
        </View>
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
          <Chip label="Everyone" selected={filter === 'all'} onPress={() => setFilter('all')} />
          <Chip label="Checked in" selected={filter === 'checked_in'} onPress={() => setFilter('checked_in')} />
          <Chip label="Checked out" selected={filter === 'checked_out'} onPress={() => setFilter('checked_out')} />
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
        <ListSkeleton rows={3} />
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
            <EmployeeCard
              employee={item}
              onPress={() => navigation.navigate('EmployeeDetail', {employeeId: item.employee_id})}
            />
          )}
        />
      )}
    </View>
  );
}
