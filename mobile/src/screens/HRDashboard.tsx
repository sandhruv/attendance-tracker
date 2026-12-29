import React from 'react';
import {View, Text, ScrollView, StyleSheet, Platform, RefreshControl, Image as ImageComponent} from 'react-native';
import {useAuthStore} from '../store/authStore';
import {useQuery} from '@tanstack/react-query';
import {PrimaryButton} from '../components/ui';
import {COLORS, SPACING, radiuses, SHADOW, styles, SectionHeader, PremiumCard, StatusPill} from '../theme';
import {fetchLeaveRequests, reviewLeave} from '../api/client';
import {createLeave} from '../api/client';

export function HRDashboard(): React.JSX.Element {
  const user = useAuthStore(state => state.user);
  const {data: leaveRequests, isLoading, refetch} = useQuery({
    queryKey: ['leave-requests'],
    queryFn: () => fetchLeaveRequests({status: 'pending'}),
    enabled: !!user,
  });

  const handleApprove = async (leaveId: string, note?: string) => {
    try {
      await reviewLeave(leaveId, 'approved', note);
      Alert.alert('Success', 'Leave request approved');
      refetch();
    } catch (error) {
      Alert.alert('Error', 'Failed to approve leave request');
    }
  };

  const handleReject = async (leaveId: string, note?: string) => {
    try {
      await reviewLeave(leaveId, 'rejected', note);
      Alert.alert('Success', 'Leave request rejected');
      refetch();
    } catch (error) {
      Alert.alert('Error', 'Failed to reject leave request');
    }
  };

  const handleCreateLeave = async () => {
    const {type, start_date, end_date, reason} = await Alert.alert(
      'Create Leave',
      'Leave request form would open here',
      ['OK'],
      {cancelable: true}
    );
  };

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
        <Text style={styles.headerTitle}>HR Dashboard</Text>
        <Text style={styles.headerSubtitle}>Manage team leave and attendance</Text>
      </View>

      <SectionHeader title="Pending Leave Requests" subtitle={leaveRequests?.total || 0} />

      {isLoading ? (
        <PremierCard>
          <Text style={{padding: 20, color: COLORS.secondary}}>Loading leave requests...</Text>
        </PremierCard>
      ) : (
        <View style={styles.leaveRequests}>
          {leaveRequests?.items.map((leave: any) => (
            <PremierCard
              key={leave.id}
              style={styles.requestCard}
            >
              <View style={styles.requestHeader}>
                <Text style={styles.requestEmployee}>{leave.employee_name}</Text>
                <StatusPill tone={leave.status} value={leave.status} />
              </View>
              <View style={styles.requestDetails}>
                <Text style={styles.requestType}>Type: {leave.type}</Text>
                <Text style={styles.requestDates}>Dates: {start_date} - {end_date}</Text>
              </View>
              <View style={styles.requestActions}>
                <PrimaryButton
                  title="Approve"
                  variant="secondary"
                  size="small"
                  onPress={() => handleApprove(leave.id)}
                />
                <PrimaryButton
                  title="Reject"
                  variant="danger"
                  size="small"
                  onPress={() => handleReject(leave.id)}
                />
              </View>
            </PremierCard>
          ))}
          {!(leaveRequests?.items.length && !isLoading) && (
            <Text style={styles.emptyState}>No pending requests</Text>
          )}
        </View>
      )}

      <SectionHeader title="Add New Leave" subtitle="Create a new leave request" />

      <View style={styles.leaveForm}>
        <PrimaryButton title="Create Leave Request" variant="secondary" onPress={handleCreateLeave} style={{width: '100%', marginTop: 8}} />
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
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  leaveRequests: {
    marginTop: 24,
  },
  requestCard: {
    padding: 20,
    borderRadius: radiuses.lg,
    backgroundColor: COLORS.card,
    ...SHADOW.card,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  requestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  requestEmployee: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  requestDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  requestType: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  requestDates: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  emptyState: {
    padding: 20,
    textAlign: 'center',
    color: COLORS.textMuted,
  },
  leaveForm: {
    marginTop: 24,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
});