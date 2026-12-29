import React from 'react';
import {View, Text, ScrollView, StyleSheet, Platform, Image as ImageComponent} from 'react-native';
import {useAuthStore} from '../store/authStore';
import {PrimaryButton} from '../components/ui';
import {COLORS, SPACING, radiuses, SHADOW, styles} from '../theme';

export function ProfileScreen(): React.JSX.Element {
  const user = useAuthStore(state => state.user);

  if (!user) {
    return null;
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.headerContainer}>
        <View style={styles.avatar}>
          <Text style={styles.avatarInitial}>{(user.name?.split(' ')[0] || 'U').charAt(0)}</Text>
        </View>
        <View style={styles.avatarInfo}>
          <Text style={styles.avatarName}>{user.name || 'User Name'}</Text>
          <Text style={styles.avatarEmail}>{user.email}</Text>
        </View>
      </View>

      <View style={styles.profileSection}>
        <Text style={styles.sectionTitle}>Account Details</Text>
      </View>

      <View style={styles.profileRow}>
        <Text style={styles.profileLabel}>Employee ID</Text>
        <Text style={styles.profileValue}>{user.id || 'N/A'}</Text>
      </View>

      <View style={styles.profileRow}>
        <Text style={styles.profileLabel}>Role</Text>
        <Text style={styles.profileValue}>{user.role?.toUpperCase() || 'Employee'}</Text>
      </View>

      <View style={styles.profileRow}>
        <Text style={styles.profileLabel}>Member Since</Text>
        <Text style={styles.profileValue}>{new Date().toLocaleDateString()}</Text>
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
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 32,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: radiuses.xxl,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  avatarInitial: {
    color: COLORS.primary,
    fontSize: 32,
    fontWeight: 'bold',
  },
  avatarInfo: {
    flex: 1,
  },
  avatarName: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  avatarEmail: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  profileSection: {
    padding: 20,
    borderRadius: radiuses.lg,
    marginBottom: 24,
    backgroundColor: COLORS.card,
    ...SHADOW.card,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.secondary,
    marginBottom: 16,
  },
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  profileLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  profileValue: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '500',
  },
});