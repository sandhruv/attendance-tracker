import React from 'react';
import {View, Text, ScrollView, StyleSheet, Platform, Image as ImageComponent, RefreshControl} from 'react-native';
import {useAuthStore} from '../store/authStore';
import {useQuery} from '@tanstack/react-query';
import {PrimaryButton} from '../components/ui';
import {COLORS, SPACING, radiuses, SHADOW, styles, SectionHeader, PremiumCard} from '../theme';
import {fetchMyLeaves} from '../api/client';
import {fetchAttendanceCsv} from '../api/client';

export function EmployeeDashboard(): React.JSX.Element {
  const user = useAuthStore(state => state.user);
  const {data: leaves, isLoading, refetch} = useQuery({
    queryKey: ['leaves'],
    queryFn: fetchMyLeaves,
    enabled: !!user,
  });

  const handleExport = async () => {
    try {
      const csv = await fetchAttendanceCsv({});
      // Trigger download
      const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'attendance-history.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      Alert.alert('Error', 'Failed to export attendance CSV');
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsHorizontalScrollIndicator={false}
      refreshControl={(
        <RefreshControl
          refreshing={isLoading}
          onRefresh={refetch}
          tintColor={COLORS.primary}
        />
      )}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Shift</Text>
        <PrimaryButton
          title="Export CSV"
          variant="secondary"
          onPress={handleExport}
          style={{marginTop: 8, marginRight: 16}}
        />
      </View>

      <SectionHeader title="Leave Balance" subtitle="Your remaining leave days" />

      {isLoading ? (
        <PremierCard>
          <Text style={{padding: 20, color: COLORS.secondary}}>Loading leave balance...</Text>
        </PremierCard>
      ) : (
        <PremierCard>
          <View style={styles.leaveBalance}>
            <Text style={styles.leaveBalanceTitle}>Annual Leave</Text>
            <Text style={styles.leaveBalanceCount}>{leaves?.items.length || 0} days</Text>
          </View>
          <View style={styles.leaveBalance}>
            <Text style={styles.leaveBalanceTitle}>Sick Leave</Text>
            <Text style={styles.leaveBalanceCount}>{leaves?.items.filter((l: any) => l.type === 'sick').length || 0} days</Text>
          </View>
        </PremierCard>
      )}

      <SectionHeader title="Quick Actions" subtitle="Choose an action below" />

      <View style={styles.actions}>
        <PremierCard onPress={() => {}} style={styles.actionCard}>
          <View style={styles.actionIcon}>
            <Text style={styles.actionIconText}>📋</Text>
          </View>
          <Text style={styles.actionTitle}>View History</Text>
        </PremierCard>

        <PremierCard onPress={() => {}} style={styles.actionCard}>
          <View style={styles.actionIcon}>
            <Text style={styles.actionIconText}>📅</Text>
          </View>
          <Text style={styles.actionTitle}>Request Leave</Text>
        </PremierCard>
      </View>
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
  actions: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 24,
  },
  actionCard: {
    flex: 1,
    padding: 24,
    borderRadius: radiuses.lg,
    backgroundColor: COLORS.card,
    ...SHADOW.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  actionIconText: {
    fontSize: 24,
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    textAlign: 'center',
  },
  leaveBalance: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  leaveBalanceTitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  leaveBalanceCount: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
});