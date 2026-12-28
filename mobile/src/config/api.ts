import { NativeModules } from 'react-native';

const developmentUrl = 'http://10.0.2.2:8000/api/v1';
const configuredUrl = NativeModules.LocationTracking?.apiBaseUrl as
  | string
  | undefined;

export const API_BASE_URL = configuredUrl ?? developmentUrl;
