import React from 'react';
import {View, Text, ScrollView, StyleSheet, Platform, RefreshControl, TouchableOpacity} from 'react-native';
import {useAuthStore} from '../store/authStore';
import {useQuery} from '@tanstack/react-query';
import {PrimaryButton} from '../components/ui';
import {COLORS, SPACING, radiuses, SHADOW, styles, SectionHeader, PremiumCard} from '../theme';

export function AttendanceHistory(): React.JSX.Element {
  const user = useAuthStore(state => state.user);
  const [dateRange, setDateRange] = React.useState({
    start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    end: new Date(),
  });

  const {data: attendanceData, isLoading, refetch} = useQuery({
    queryKey: ['attendance-history', dateRange],
    queryFn: async () => {
      const response = await fetchAttendanceCsv({
        start_date: dateRange.start.toISOString().split('T')[0],
        end_date: dateRange.end.toISOString().split('T')[0],
      });
      return response;
    },
    enabled: !!user,
  });

  const handleExport = () => {
    try {
      const blob = new Blob([attendanceData || ''], {type: 'text/csv;charset=utf-8;'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'attendance-history.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      Alert.alert('Error', 'Failed to export attendance history');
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
          onRefresh={() => refetch()}
          tintColor={COLORS.primary}
        />
      )}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Attendance History</Text>
        <Text style={styles.headerSubtitle}>View recorded attendance</Text>
      </View>

      <PremierCard style={styles.dateSelector}>
        <View style={styles.dateRow}>
          <Text style={styles.dateLabel}>From</Text>
          <Text style={styles.dateValue}>{dateRange.start.toLocaleDateString()}</Text>
          <TouchableOpacity onPress={() => {/* open date picker */}} style={{padding: 4}}>
            <Text style={styles.dateArrow}>▼</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.dateRow}>
          <Text style={styles.dateLabel}>To</Text>
          <Text style={styles.dateValue}>{dateRange.end.toLocaleDateString()}</Text>
          <TouchableOpacity onPress={() => {/* open date picker */}} style={{padding: 4}}>
            <Text style={styles.dateArrow}>▼</Text>
          </TouchableOpacity>
        </View>
      </PremierCard>

      {isLoading ? (
        <PremierCard>
          <Text style={{padding: 20, color: COLORS.secondary}}>Loading attendance data...</Text>
        </PremierCard>
      ) : (
        <View style={styles.attendanceList}>
          {attendanceData?.split('\n').map((row: string, index: number) => {
            if (index === 0) return null; // skip header
            const columns = row.split(',');
            return (
              <PremierCard key={index} style={styles.attendanceItem}>
                <View style={styles.itemContent}>
                  <Text style={styles.employeeName}>{columns[1] || 'Employee'}</Text>
                  <Text style={styles.checkInTime}>${columns[2] || '--:--'}</Text>
                </View>
                <View style={styles.itemStatus}>
                  <Circle status={columns[3] || 'stale'} />
                </View>
              </PremierCard>
            );
          })}
          {!(attendanceData && attendanceData.length > 0) && (
            <Text style={styles.emptyState}>No attendance records found</Text>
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
  dateSelector: {
    padding: 20,
    borderRadius: radiuses.lg,
    backgroundColor: COLORS.card,
    ...SHADOW.card,
    marginBottom: 24,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 8,
  },
  dateLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  dateValue: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '500',
    marginRight: 8,
  },
  dateArrow: {
    color: COLORS.secondary,
    fontSize: 10,
  },
  attendanceList: {
    marginTop: 24,
  },
  attendanceItem: {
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
  itemContent: {
    flex: 1,
    marginRight: 12,
  },
  employeeName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  checkInTime: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  itemStatus: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  emptyState: {
    padding: 20,
    textAlign: 'center',
    color: COLORS.textMuted,
  },
});