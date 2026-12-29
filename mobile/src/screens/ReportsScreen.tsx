import React, {useState} from 'react';
import {Alert, FlatList, Pressable, RefreshControl, Share, Text, View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {useQuery} from '@tanstack/react-query';

import {api, fetchAttendanceCsv} from '../api/client';
import {Chip, EmptyState, ErrorState, ListSkeleton, OfflineBanner, PrimaryButton, StatCard, StatusPill} from '../components/ui';
import type {AttendanceSummaryPage} from '../types/api';
import {useNetInfo} from '@react-native-community/netinfo';
import {errorMessage} from '../utils/errors';
import {styles} from '../theme';

function isoDaysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}

export function ReportsScreen(): React.JSX.Element {
  const isFocused = useIsFocused();
  const network = useNetInfo();
  const [range, setRange] = useState<'today' | 'week' | 'month' | 'all'>('week');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const startDate = range === 'today' ? isoDaysAgo(0) : range === 'week' ? isoDaysAgo(6) : range === 'month' ? isoDaysAgo(29) : undefined;
  const query = useQuery({
    queryKey: ['hr', 'summary', range, page],
    queryFn: async () =>
      (await api.get<AttendanceSummaryPage>('/hr/attendance-summary', {
        params: {page, page_size: 25, ...(startDate ? {start_date: startDate} : {})},
      })).data,
    enabled: isFocused,
  });

  const items = query.data?.items ?? [];
  const totalMinutes = items.reduce((sum, item) => sum + (item.duration_minutes ?? 0), 0);
  const uniqueEmployees = new Set(items.map(item => item.employee_id)).size;

  const exportCsv = async () => {
    setExporting(true);
    try {
      const csv = await fetchAttendanceCsv({start_date: startDate});
      await Share.share({message: csv, title: 'AttendTrack attendance export'});
    } catch (error) {
      Alert.alert('Export failed', errorMessage(error));
    } finally {
      setExporting(false);
    }
  };

  return (
    <View style={styles.flex}>
      <OfflineBanner offline={network.isConnected === false} />
      <View style={styles.pageContent}>
        <View>
          <Text style={styles.eyebrow}>REPORTS</Text>
          <Text style={styles.titleSmall}>Attendance summary</Text>
        </View>
        <View style={styles.filterRow}>
          <Chip label="Today" selected={range === 'today'} onPress={() => {setRange('today'); setPage(1);}} />
          <Chip label="7 days" selected={range === 'week'} onPress={() => {setRange('week'); setPage(1);}} />
          <Chip label="30 days" selected={range === 'month'} onPress={() => {setRange('month'); setPage(1);}} />
          <Chip label="All" selected={range === 'all'} onPress={() => {setRange('all'); setPage(1);}} />
        </View>
        {query.data ? (
          <View style={styles.statsRow}>
            <StatCard label="Sessions" value={query.data.total} />
            <StatCard label="Employees" value={uniqueEmployees} />
            <StatCard label="Tracked" value={`${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`} />
            <StatCard label="Late" value={items.filter(item => item.late).length} />
          </View>
        ) : null}
        <PrimaryButton title={exporting ? 'Preparing CSV…' : 'Export CSV & share'} variant="secondary" disabled={exporting || query.isLoading} onPress={exportCsv} />
        <View style={styles.rowBetween}>
          <Text style={styles.helperText}>{query.data ? `Page ${page} · ${query.data.total} sessions` : ''}</Text>
          <View style={styles.rowBetween}>
            <Pressable disabled={page <= 1} onPress={() => setPage(value => value - 1)} style={styles.pageButton}>
              <Text style={[styles.linkText, page <= 1 && {opacity: 0.4}]}>Previous</Text>
            </Pressable>
            <Pressable
              disabled={!query.data || page * query.data.page_size >= query.data.total}
              onPress={() => setPage(value => value + 1)}
              style={styles.pageButton}>
              <Text style={[styles.linkText, !query.data || page * query.data.page_size >= query.data.total ? {opacity: 0.4} : null]}>Next</Text>
            </Pressable>
          </View>
        </View>
      </View>
      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch().catch(() => undefined)} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => item.session_id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => query.refetch().then(() => undefined, () => undefined)} />}
          ListEmptyComponent={<EmptyState text="No sessions in this range." />}
          renderItem={({item}) => (
            <View style={styles.employeeCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{item.employee_name}</Text>
                <View style={styles.rowCenter}>
                  {item.late ? <StatusPill value="Late" tone="danger" /> : null}
                  <StatusPill value={item.status === 'checked_in' ? 'Active' : 'Done'} tone={item.status === 'checked_in' ? 'good' : 'stale'} />
                </View>
              </View>
              <Text style={styles.bodyText}>
                {new Date(item.check_in_time).toLocaleDateString()} · {new Date(item.check_in_time).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                {item.check_out_time ? ` – ${new Date(item.check_out_time).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}` : ''}
              </Text>
              <Text style={styles.helperText}>{item.duration_minutes ?? '—'} min · {item.location_count} GPS points</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}
