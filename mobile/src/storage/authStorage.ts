import * as Keychain from 'react-native-keychain';

import type { AuthResponse } from '../types/api';

const SERVICE = 'com.attendtrack.mobile.auth';

export async function saveAuth(auth: AuthResponse): Promise<void> {
  const saved = await Keychain.setGenericPassword(
    'attendtrack',
    JSON.stringify(auth),
    {
      service: SERVICE,
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    },
  );
  if (!saved) {
    throw new Error('Secure token storage was unavailable.');
  }
}

export async function loadAuth(): Promise<AuthResponse | null> {
  const credentials = await Keychain.getGenericPassword({service: SERVICE});
  if (!credentials) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(credentials.password);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'access_token' in parsed &&
      'refresh_token' in parsed &&
      'user' in parsed
    ) {
      return parsed as AuthResponse;
    }
    await clearAuth();
    return null;
  } catch {
    await clearAuth();
    return null;
  }
}

export async function clearAuth(): Promise<void> {
  await Keychain.resetGenericPassword({service: SERVICE});
}
