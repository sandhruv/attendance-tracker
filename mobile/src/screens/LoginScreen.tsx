import React, {useState} from 'react';
import {ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {Controller, useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {z} from 'zod';

import {PrimaryButton} from '../components/ui';
import {logout, login} from '../api/client';
import {COLORS, SPACING, styles} from '../theme';
import {errorMessage} from '../utils/errors';
import {useFonts, Inter} from '@expo-google-fonts/inter';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});
type LoginValues = z.infer<typeof loginSchema>;

export function LoginScreen(): React.JSX.Element {
  const [busy, setBusy] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const {control, handleSubmit, formState: {errors}} = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {email: '', password: ''},
  });

  const submit = async (values: LoginValues) => {
    setBusy(true);
    try {
      const user = await login(values.email.trim(), values.password);
      if (user.role !== 'employee' && user.role !== 'hr') {
        await logout();
        throw new Error('This account has an unsupported role.');
      }
    } catch (error) {
      Alert.alert('Sign in failed', errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.loginContent} keyboardShouldPersistTaps="handled">
        <View style={styles.brandMark}>
          <Text style={[styles.brandMarkText, {fontSize: 32}]}>AT</Text>
        </View>
        <Text style={styles.eyebrow}>ATTENDTRACK</Text>
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>Sign in to manage your workday.</Text>
        <View style={styles.card}>
          <Text style={styles.label}>Work email</Text>
          <Controller
            control={control}
            name="email"
            render={({field: {onChange, onBlur, value}}) => (
              <TextInput
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                onBlur={onBlur}
                onChangeText={onChange}
                placeholder="you@company.com"
                placeholderTextColor={COLORS.secondary}
                style={styles.input}
                value={value}
              />
            )}
          />
          {errors.email ? <Text style={styles.errorText}>{errors.email.message}</Text> : null}
          <Text style={[styles.label, styles.spacedLabel]}>Password</Text>
          <Controller
            control={control}
            name="password"
            render={({field: {onChange, onBlur, value}}) => (
              <TextInput
                autoCapitalize="none"
                onBlur={onBlur}
                onChangeText={onChange}
                placeholder="Enter your password"
                placeholderTextColor={COLORS.secondary}
                secureTextEntry={!passwordVisible}
                style={styles.input}
                value={value}
              />
            )}
          />
          <Pressable onPress={() => setPasswordVisible(value => !value)} accessibilityRole="button">
            <Text style={styles.linkText}>{passwordVisible ? 'Hide password' : 'Show password'}</Text>
          </Pressable>
          {errors.password ? <Text style={styles.errorText}>{errors.password.message}</Text> : null}
          <PrimaryButton title="Sign in" disabled={busy} onPress={handleSubmit(submit)} />
          {busy ? <ActivityIndicator style={styles.inlineLoader} color={COLORS.primary} /> : null}
        </View>
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Location transparency</Text>
          <Text style={styles.noticeText}>
            Location is collected only during an active, confirmed shift. A persistent Android
            notification indicates tracking, and authorized HR staff can view recorded locations.
          </Text>
        </View>
        <Text style={styles.footer}>Use your organization-provided account.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}