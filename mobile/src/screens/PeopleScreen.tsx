import React from 'react';
import {View, Text, ScrollView, StyleSheet, Platform, RefreshControl, Image as ImageComponent, TouchableOpacity} from 'react-native';
import {useAuthStore} from '../store/authStore';
import {useQuery} from '@tanstack/react-query';
import {PrimaryButton} from '../components/ui';
import {COLORS, SPACING, radiuses, SHADOW, styles, SectionHeader, PremiumCard} from '../theme';

export function PeopleScreen(): React.JSX.Element {
  const user = useAuthStore(state => state.user);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>People</Text>
        <Text style={styles.headerSubtitle}>Team members and contacts</Text>
      </View>

      <SectionHeader title="Team Members" subtitle="Your team overview" />

      <PremierCard style={styles.teamCard}>
        <View style={styles.teamHeader}>
          <Text style={styles.teamTitle}>Total Team</Text>
          <Text style={styles.teamCount}>{user?.role === 'hr' ? '12' : 'N/A'}</Text>
        </View>
        <Text style={styles.teamDescription}>
          Team members actively working today
        </Text>
      </PremierCard>

      <SectionHeader title="Recent Activity" subtitle="Last 7 days" />

      <View style={styles.activityList}>
        {Array.from({length: 5}).map((_, index) => (
          <PremierCard
            key={index}
            style={styles.activityItem}
          >
            <View style={styles.activityInfo}>
              <Text style={styles.activityName}>John Doe</Text>
              <Text style={styles.activityTime}>Just checked in</Text>
            </View>
            <View style={styles.activityStatus}>
              <Circle status="good" />
            </View>
          </PremierCard>
        ))}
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
  teamCard: {
    padding: 24,
    borderRadius: radiuses.lg,
    backgroundColor: COLORS.card,
    ...SHADOW.card,
    marginBottom: 24,
  },
  teamHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  teamTitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  teamCount: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  teamDescription: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  activityList: {
    marginTop: 24,
  },
  activityItem: {
    padding: 16,
    borderRadius: radiuses.lg,
    backgroundColor: COLORS.card,
    ...SHADOW.card,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  activityInfo: {
    flex: 1,
    marginRight: 12,
  },
  activityName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  activityTime: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  activityStatus: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: {
    padding: 20,
    textAlign: 'center',
    color: COLORS.textMuted,
  },
  circle: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});