import { NativeModules } from 'react-native';

const defaultApiUrl = 'https://attendance-tracker-afxg.onrender.com/api/v1';
const configuredUrl = NativeModules.LocationTracking?.apiBaseUrl as
  | string
  | undefined;

export const API_BASE_URL = configuredUrl ?? defaultApiUrl;
