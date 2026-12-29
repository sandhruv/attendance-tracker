import React, {useState} from 'react';
import {Alert, ScrollView, Text, TextInput, View} from 'react-native';
import {useQueryClient} from '@tanstack/react-query';

import {changePassword, logout} from '../api/client';
import {InfoRow, PrimaryButton} from '../components/ui';
import {useAuthStore} from '../store/authStore';
import {errorMessage} from '../utils/errors';
import {COLORS, styles} from '../theme';

export function ProfileScreen(): React.JSX.Element {
  const user = useAuthStore(state => state.user);
  const queryClient = useQueryClient();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submitPassword = async () => {
    setBusy(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      Alert.alert('Password changed', 'Other sessions have been signed out.');
    } catch (error) {
      Alert.alert('Could not change password', errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const signOut = () => {
    Alert.alert('Sign out?', 'You can sign back in with your credentials.', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () =>
          logout()
            .then(() => queryClient.clear())
            .catch(error => Alert.alert('Could not sign out', errorMessage(error))),
      },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.pageContent}>
      <View>
        <Text style={styles.eyebrow}>ACCOUNT</Text>
        <Text style={styles.titleSmall}>{user?.name}</Text>
      </View>
      <View style={styles.card}>
        <InfoRow label="Email" value={user?.email ?? '—'} />
        <InfoRow label="Role" value={user?.role === 'hr' ? 'HR administrator' : 'Employee'} good={user?.role === 'hr'} />
      </View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Change password</Text>
        <Text style={styles.label}>Current password</Text>
        <TextInput
          autoCapitalize="none"
          onChangeText={setCurrentPassword}
          placeholder="Enter current password"
          placeholderTextColor={COLORS.secondary}
          secureTextEntry
          style={styles.input}
          value={currentPassword}
        />
        <Text style={[styles.label, styles.spacedLabel]}>New password (min 8)</Text>
        <TextInput
          autoCapitalize="none"
          onChangeText={setNewPassword}
          placeholder="Enter new password"
          placeholderTextColor={COLORS.secondary}
          secureTextEntry
          style={styles.input}
          value={newPassword}
        />
        <PrimaryButton
          title={busy ? 'Updating…' : 'Update password'}
          disabled={busy || currentPassword.length < 1 || newPassword.length < 8}
          onPress={submitPassword}
        />
      </View>
      <PrimaryButton title="Sign out" variant="danger" onPress={signOut} />
    </ScrollView>
  );
}
