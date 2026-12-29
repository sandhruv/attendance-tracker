import React from 'react';
import {ActivityIndicator, Pressable, Text, View} from 'react-native';

import {COLORS, styles} from '../theme';

export function PrimaryButton({
  title,
  onPress,
  disabled = false,
  variant = 'primary',
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{disabled}}
      disabled={disabled}
      onPress={onPress}
      style={[styles.primaryButton, variant === 'secondary' && styles.secondaryButton, variant === 'danger' && styles.dangerButton, disabled && styles.disabledButton]}>
      <Text style={[styles.primaryButtonText, variant === 'secondary' && styles.secondaryButtonText]}>{title}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.filterChip, selected && styles.filterChipSelected]}>
      <Text style={[styles.filterText, selected && styles.filterTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export function InfoRow({label, value, good}: {label: string; value: string; good?: boolean}): React.JSX.Element {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.bodyText}>{label}</Text>
      <Text style={[styles.infoValue, good && styles.goodText]}>{value}</Text>
    </View>
  );
}

export function StatCard({label, value}: {label: string; value: number | string}): React.JSX.Element {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statNumber}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function StatusPill({value, tone = 'stale'}: {value: string; tone?: 'good' | 'stale' | 'danger'}): React.JSX.Element {
  return (
    <Text
      style={[
        styles.statusPill,
        tone === 'good' ? styles.statusPillGood : tone === 'danger' ? styles.statusPillDanger : styles.statusPillStale,
      ]}>
      {value}
    </Text>
  );
}

export function EmptyState({text}: {text: string}): React.JSX.Element {
  return <Text style={styles.emptyState}>{text}</Text>;
}

export function ErrorState({message, onRetry}: {message: string; onRetry: () => void}): React.JSX.Element {
  return (
    <View style={styles.errorBox}>
      <Text style={styles.errorText}>{message}</Text>
      <Pressable onPress={onRetry} accessibilityRole="button">
        <Text style={styles.linkText}>Try again</Text>
      </Pressable>
    </View>
  );
}

export function Skeleton({height = 16, width = '100%' as number | `${number}%`}: {height?: number; width?: number | `${number}%`}): React.JSX.Element {
  return <View style={[styles.skeleton, {height, width}]} />;
}

export function ListSkeleton({rows = 4}: {rows?: number}): React.JSX.Element {
  return (
    <View style={{gap: 10, paddingHorizontal: 20}}>
      {Array.from({length: rows}).map((_, index) => (
        <View key={index} style={styles.employeeCard}>
          <Skeleton height={18} width="55%" />
          <View style={{height: 8}} />
          <Skeleton height={12} width="80%" />
          <View style={{height: 8}} />
          <Skeleton height={12} width="40%" />
        </View>
      ))}
    </View>
  );
}

export function OfflineBanner({offline}: {offline: boolean}): React.JSX.Element | null {
  if (!offline) {
    return null;
  }
  return (
    <View style={styles.offlineBanner}>
      <Text style={styles.offlineBannerText}>You are offline · changes will sync when connected</Text>
    </View>
  );
}

export function Loader(): React.JSX.Element {
  return (
    <View style={styles.centered}>
      <ActivityIndicator size="large" color={COLORS.primary} />
    </View>
  );
}
