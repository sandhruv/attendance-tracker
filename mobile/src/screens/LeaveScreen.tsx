import React from 'react';
import {View, Text, ScrollView, StyleSheet, Platform, RefreshControl, Button} from 'react-native';
import {useAuthStore} from '../store/authStore';
import {useQuery} from '@tanstack/react-query';
import {PrimaryButton} from '../components/ui';
import {COLORS, SPACING, radiuses, SHADOW, styles, SectionHeader, PremiumCard} from '../theme';
import {fetchMyLeaves, createLeave} from '../api/client';

export function LeaveScreen(): React.JSX.Element {
  const user = useAuthStore(state => state.user);
  const {data: leaves, isLoading, refetch} = useQuery({
    queryKey: ['my-leaves'],
    queryFn: fetchMyLeaves,
    enabled: !!user,
  });

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={(
        <RefreshControl
          refreshing={isLoading}
          onRefresh={refetch}
          tintColor={COLORS.primary}
        />
      )}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Leave</Text>
        <Text style={styles.headerSubtitle}>Manage your leave requests</Text>
      </View>

      <SectionHeader title="Leave Balance" subtitle="Your remaining leave days" />

      <PremierCard style={styles.leaveBalanceCard}>
        <View style={styles.balanceRow}>
          <Text style={styles.balanceLabel}>Annual</Text>
          <Text style={styles.balanceValue}>{leaves?.items.filter((l: any) => l.type === 'annual').length || 0} days</Text>
        </View>
        <View style={styles.balanceRow}>
          <Text style={styles.balanceLabel}>Sick</Text>
          <Text style={styles.balanceValue}>{leaves?.items.filter((l: any) => l.type === 'sick').length || 0} days</Text>
        </View>
        <View style={styles.balanceRow}>
          <Text style={styles.balanceLabel}>Unpaid</Text>
          <Text style={styles.balanceValue}>{leaves?.items.filter((l: any) => l.type === 'unpaid').length || 0} days</Text>
        </View>
      </PremierCard>

      <SectionHeader title="Leave History" subtitle="Your past and pending leave requests" />

      {isLoading ? (
        <PremierCard>
          <Text style={{padding: 20, color: COLORS.secondary}}>Loading leave history...</Text>
        </PremierCard>
      ) : (
        <View style={styles.leaveList}>
          {leaves?.items.map((leave: any) => (
            <PremierCard
              key={leave.id}
              style={styles.leaveItem}
            >
              <View style={styles.leaveHeader}>
                <Text style={styles.leaveTypeLabel}>{leave.type}</Text>
                <Text style={styles.leaveStatus} tone={leave.status}>
                  {leave.status}
                </Text>
              </View>
              <View style={styles.leaveMeta}>
                <Text style={styles.leaveDates}>{start_date} - {end_date}</Text>
                <Text style={styles.leaveReason}>{leave.reason}</Text>
              </View>
            </PremierCard>
          ))}
          {!(leaves?.items.length && !isLoading) && (
            <Text style={styles.emptyState}>No leave requests found</Text>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 32,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  leaveBalanceCard: {
    padding: 24,
    borderRadius: radiuses.lg,
    backgroundColor: COLORS.card,
    ...SHADOW.card,
    marginBottom: 24,
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  balanceLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  balanceValue: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '500',
  },
  leaveList: {
    marginTop: 24,
  },
  leaveItem: {
    padding: 20,
    borderRadius: radiuses.lg,
    backgroundColor: COLORS.card,
    ...SHADOW.card,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  leaveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  leaveTypeLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  leaveStatus: {
    fontSize: 11,
    fontWeight: '800',
    padding: 4,
    borderRadius: radiuses.pill,
  },
  leaveMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  leaveDates: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  leaveReason: {
    fontSize: 12,
    color: COLORS.text,
    flex: 1,
  },
  emptyState: {
    padding: 20,
    textAlign: 'center',
    color: COLORS.textMuted,
  },
});