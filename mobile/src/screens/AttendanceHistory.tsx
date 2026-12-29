import React from 'react';
import {FlatList, RefreshControl, Text, View} from 'react-native';
import {useQuery} from '@tanstack/react-query';

import {api} from '../api/client';
import {EmptyState, ErrorState, ListSkeleton, StatusPill} from '../components/ui';
import type {AttendancePage} from '../types/api';
import {useAuthStore} from '../store/authStore';
import {errorMessage} from '../utils/errors';
import {styles} from '../theme';

export function AttendanceHistory(): React.JSX.Element {
  const user = useAuthStore(state => state.user);
  const query = useQuery({
    queryKey: ['attendance', 'history', user?.id],
    queryFn: async () => (await api.get<AttendancePage>('/attendance/history')).data,
  });
  if (query.isLoading) {
    return <ListSkeleton rows={5} />;
  }
  if (query.isError) {
    return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch().catch(() => undefined)} />;
  }
  const items = query.data?.items ?? [];
  const totalMinutes = items.reduce((sum, item) => sum + (item.duration_minutes ?? 0), 0);
  return (
    <FlatList
      data={items}
      keyExtractor={item => item.session_id}
      contentContainerStyle={styles.listContent}
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => query.refetch().then(() => undefined, () => undefined)} />}
      ListHeaderComponent={
        <View style={[styles.employeeCard, styles.statsRow]}>
          <View style={{flex: 1}}>
            <Text style={styles.statNumber}>{items.length}</Text>
            <Text style={styles.statLabel}>Sessions</Text>
          </View>
          <View style={{flex: 1}}>
            <Text style={styles.statNumber}>{Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m</Text>
            <Text style={styles.statLabel}>Total tracked</Text>
          </View>
        </View>
      }
      ListEmptyComponent={<EmptyState text="No attendance history yet." />}
      renderItem={({item}) => (
        <View style={styles.employeeCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>{new Date(item.check_in_time).toLocaleDateString()}</Text>
            <StatusPill value={item.status === 'checked_in' ? 'Active' : 'Done'} tone={item.status === 'checked_in' ? 'good' : 'stale'} />
          </View>
          <Text style={styles.bodyText}>
            In {new Date(item.check_in_time).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
            {item.check_out_time ? ` · Out ${new Date(item.check_out_time).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}` : ''}
          </Text>
          <Text style={styles.helperText}>{item.duration_minutes ?? '—'} minutes tracked</Text>
        </View>
      )}
    />
  );
}
