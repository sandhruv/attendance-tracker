import React from 'react';
import {View, Text, ScrollView, StyleSheet, Platform, RefreshControl, Button} from 'react-native';
import {useAuthStore} from '../store/authStore';
import {useQuery} from '@tanstack/react-query';
import {PrimaryButton} from '../components/ui';
import {COLORS, SPACING, radiuses, SHADOW, styles, SectionHeader, PremiumCard, GradientBackground} from '../theme';
import {fetchAttendanceCsv} from '../api/client';

export function ReportsScreen(): React.JSX.Element {
  const user = useAuthStore(state => state.user);
  const {data: attendanceData, isLoading, refetch} = useQuery({
    queryKey: ['attendance-reports'],
    queryFn: () => fetchAttendanceCsv({start_date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], end_date: new Date().toISOString().split('T')[0]}),
    enabled: !!user,
  });

  const handleExport = async () => {
    try {
      if (attendanceData) {
        const blob = new Blob([attendanceData], {type: 'text/csv;charset=utf-8;'});
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', 'attendance-report.csv');
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to export attendance report');
    }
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
        <Text style={styles.headerTitle}>Reports</Text>
        <Text style={styles.headerSubtitle}>Attendance and team reports</Text>
      </View>

      <GradientBackground colors={GRADIENTS.primary}>
        <View style={styles.gradientContent}>
          <SectionHeader title="Attendance Summary" subtitle="Overview of team attendance" />

          {isLoading ? (
            <PremierCard>
              <Text style={{padding: 20, color: COLORS.secondary}}>Loading attendance data...</Text>
            </PremierCard>
          ) : (
            <PremierCard style={styles.summaryCard}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total Check-ins</Text>
                <Text style={styles.summaryValue}>{attendanceData?.length || 0}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Active Now</Text>
                <Text style={styles.summaryValue}>{attendanceData?.filter((a: any) => a.status === 'checked_in').length || 0}</Text>
              </View>
            </PremierCard>
          )}

          <SectionHeader title="Export Report" subtitle="Download attendance CSV" />

          <View style={styles.exportButton}>
            <PrimaryButton
              title="Export CSV Report"
              variant="secondary"
              onPress={handleExport}
              style={{width: '100%', marginTop: 16}}
            />
          </View>
        </View>
      </GradientBackground>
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
  gradientContent: {
    padding: 24,
  },
  summaryCard: {
    padding: 24,
    borderRadius: radiuses.lg,
    backgroundColor: COLORS.card,
    ...SHADOW.card,
    marginBottom: 24,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  summaryLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  exportButton: {},
});