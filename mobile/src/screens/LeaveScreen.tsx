import React, {useState} from 'react';
import {Alert, FlatList, RefreshControl, Text, TextInput, View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {useNetInfo} from '@react-native-community/netinfo';

import {createLeave, fetchLeaveRequests, fetchMyLeaves, reviewLeave} from '../api/client';
import {Chip, EmptyState, ErrorState, ListSkeleton, OfflineBanner, PrimaryButton, StatusPill} from '../components/ui';
import type {LeavePublic, LeaveType} from '../types/api';
import {useAuthStore} from '../store/authStore';
import {errorMessage} from '../utils/errors';
import {COLORS, styles} from '../theme';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function formatDate(value: string): string {
  return value.slice(0, 10);
}

function statusTone(status: string): 'good' | 'stale' | 'danger' {
  if (status === 'approved') {
    return 'good';
  }
  if (status === 'rejected') {
    return 'danger';
  }
  return 'stale';
}

function LeaveCard({
  item,
  onReview,
}: {
  item: LeavePublic;
  onReview?: (id: string, status: 'approved' | 'rejected') => void;
}): React.JSX.Element {
  return (
    <View style={styles.employeeCard}>
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>
          {onReview ? item.employee_name : `${item.type.charAt(0).toUpperCase()}${item.type.slice(1)} leave`}
        </Text>
        <StatusPill value={item.status} tone={statusTone(item.status)} />
      </View>
      {onReview ? <Text style={styles.bodyText}>{item.employee_email}</Text> : null}
      <Text style={styles.bodyText}>
        {formatDate(item.start_date)} → {formatDate(item.end_date)}
      </Text>
      {item.reason ? <Text style={styles.helperText}>{item.reason}</Text> : null}
      {item.review_note ? <Text style={styles.helperText}>HR note: {item.review_note}</Text> : null}
      {onReview && item.status === 'pending' ? (
        <View style={styles.filterRow}>
          <Chip label="Approve" selected={false} onPress={() => onReview(item.id, 'approved')} />
          <Chip label="Reject" selected={false} onPress={() => onReview(item.id, 'rejected')} />
        </View>
      ) : null}
    </View>
  );
}

export function LeaveScreen(): React.JSX.Element {
  const isFocused = useIsFocused();
  const network = useNetInfo();
  const queryClient = useQueryClient();
  const role = useAuthStore(state => state.user?.role);
  const isHr = role === 'hr';

  const [type, setType] = useState<LeaveType>('annual');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | ''>(isHr ? 'pending' : '');

  const query = useQuery({
    queryKey: isHr ? ['hr', 'leave', filter] : ['leave', 'mine'],
    queryFn: () => (isHr ? fetchLeaveRequests(filter ? {status: filter} : {}) : fetchMyLeaves()),
    enabled: isFocused,
  });

  const submit = async () => {
    if (!DATE_RE.test(startDate) || !DATE_RE.test(endDate)) {
      Alert.alert('Check the dates', 'Use the YYYY-MM-DD format for both dates.');
      return;
    }
    setBusy(true);
    try {
      await createLeave({start_date: startDate, end_date: endDate, type, reason: reason.trim()});
      setStartDate('');
      setEndDate('');
      setReason('');
      await queryClient.invalidateQueries({queryKey: ['leave']});
      Alert.alert('Request submitted', 'Your HR team will review it shortly.');
    } catch (error) {
      Alert.alert('Could not submit request', errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const review = async (id: string, status: 'approved' | 'rejected') => {
    try {
      await reviewLeave(id, status);
      await queryClient.invalidateQueries({queryKey: ['hr', 'leave']});
    } catch (error) {
      Alert.alert('Could not update request', errorMessage(error));
    }
  };

  return (
    <View style={styles.flex}>
      <OfflineBanner offline={network.isConnected === false} />
      <View style={styles.pageContent}>
        <Text style={styles.eyebrow}>{isHr ? 'TEAM' : 'TIME OFF'}</Text>
        <Text style={styles.titleSmall}>{isHr ? 'Leave requests' : 'My leave'}</Text>
        {!isHr ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Request leave</Text>
            <View style={styles.filterRow}>
              {(['annual', 'sick', 'unpaid', 'other'] as LeaveType[]).map(option => (
                <Chip key={option} label={option} selected={type === option} onPress={() => setType(option)} />
              ))}
            </View>
            <Text style={[styles.label, styles.spacedLabel]}>From</Text>
            <TextInput
              onChangeText={setStartDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={COLORS.secondary}
              style={styles.input}
              value={startDate}
            />
            <Text style={[styles.label, styles.spacedLabel]}>To</Text>
            <TextInput
              onChangeText={setEndDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={COLORS.secondary}
              style={styles.input}
              value={endDate}
            />
            <Text style={[styles.label, styles.spacedLabel]}>Reason</Text>
            <TextInput
              multiline
              onChangeText={setReason}
              placeholder="Optional note for HR"
              placeholderTextColor={COLORS.secondary}
              style={[styles.input, {minHeight: 70}]}
              value={reason}
            />
            <PrimaryButton title={busy ? 'Submitting…' : 'Submit request'} disabled={busy} onPress={submit} />
          </View>
        ) : (
          <View style={styles.filterRow}>
            <Chip label="Pending" selected={filter === 'pending'} onPress={() => setFilter('pending')} />
            <Chip label="Approved" selected={filter === 'approved'} onPress={() => setFilter('approved')} />
            <Chip label="Rejected" selected={filter === 'rejected'} onPress={() => setFilter('rejected')} />
            <Chip label="All" selected={filter === ''} onPress={() => setFilter('')} />
          </View>
        )}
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
          refreshControl={
            <RefreshControl refreshing={query.isRefetching} onRefresh={() => query.refetch().then(() => undefined, () => undefined)} />
          }
          ListHeaderComponent={
            <Text style={styles.helperText}>{query.data?.total ?? 0} request(s)</Text>
          }
          ListEmptyComponent={<EmptyState text={isHr ? 'No leave requests here.' : 'You have not requested any leave yet.'} />}
          renderItem={({item}) => <LeaveCard item={item} onReview={isHr ? review : undefined} />}
        />
      )}
    </View>
  );
}
