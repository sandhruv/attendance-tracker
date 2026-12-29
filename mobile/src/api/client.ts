import axios, {
  AxiosError,
  InternalAxiosRequestConfig,
} from 'axios';
import {NativeModules, Platform} from 'react-native';

import {API_BASE_URL} from '../config/api';
import {clearAuth, saveAuth} from '../storage/authStorage';
import type {AuthResponse, User} from '../types/api';
import {useAuthStore} from '../store/authStore';

declare module 'axios' {
  export interface InternalAxiosRequestConfig {
    _attendtrackRetried?: boolean;
  }
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
  headers: {'Content-Type': 'application/json'},
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshInFlight: Promise<string | null> | null = null;

api.interceptors.response.use(
  response => response,
  async (error: AxiosError) => {
    const original = error.config;
    if (
      error.response?.status !== 401 ||
      !original ||
      original._attendtrackRetried ||
      original.url?.includes('/auth/login') ||
      original.url?.includes('/auth/refresh')
    ) {
      throw error;
    }
    original._attendtrackRetried = true;
    if (!refreshInFlight) {
      refreshInFlight = refreshAccessToken().finally(() => {
        refreshInFlight = null;
      });
    }
    const token = await refreshInFlight;
    if (!token) {
      throw error;
    }
    original.headers.Authorization = `Bearer ${token}`;
    return api.request(original);
  },
);

async function refreshAccessToken(): Promise<string | null> {
  const state = useAuthStore.getState();
  if (!state.refreshToken) {
    return null;
  }
  try {
    const {data} = await axios.post<AuthResponse>(
      `${API_BASE_URL}/auth/refresh`,
      {refresh_token: state.refreshToken},
      {timeout: 15_000},
    );
    await saveAuth(data);
    state.setAuth(data);
    return data.access_token;
  } catch {
    await clearLocalAuth();
    return null;
  }
}

async function clearLocalAuth(): Promise<void> {
  try {
    if (Platform.OS === 'android' && NativeModules.LocationTracking?.clearSyncCredentials) {
      await NativeModules.LocationTracking.stopTracking();
      await NativeModules.LocationTracking.clearSyncCredentials();
    }
  } finally {
    await clearAuth();
    useAuthStore.getState().clear();
  }
}

export async function login(email: string, password: string): Promise<User> {
  const {data} = await api.post<AuthResponse>('/auth/login', {email, password});
  await saveAuth(data);
  useAuthStore.getState().setAuth(data);
  return data.user;
}

export async function logout(): Promise<void> {
  const state = useAuthStore.getState();
  try {
    if (state.refreshToken) {
      await api.post('/auth/logout', {refresh_token: state.refreshToken});
    }
  } finally {
    await clearLocalAuth();
  }
}


export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await api.post('/auth/change-password', {
    current_password: currentPassword,
    new_password: newPassword,
    refresh_token: useAuthStore.getState().refreshToken,
  });
}

export async function createEmployee(payload: {name: string; email: string; password: string; role: 'employee' | 'hr'}) {
  const {data} = await api.post('/hr/employees', payload);
  return data;
}

export async function updateEmployee(employeeId: string, payload: {name?: string; role?: string; is_active?: boolean}) {
  const {data} = await api.patch(`/hr/employees/${employeeId}`, payload);
  return data;
}

export async function resetEmployeePassword(employeeId: string, newPassword: string): Promise<void> {
  await api.post(`/hr/employees/${employeeId}/reset-password`, {new_password: newPassword});
}

export async function fetchAttendanceCsv(params: {start_date?: string; end_date?: string}): Promise<string> {
  const token = useAuthStore.getState().accessToken;
  const query = new URLSearchParams();
  if (params.start_date) {
    query.set('start_date', params.start_date);
  }
  if (params.end_date) {
    query.set('end_date', params.end_date);
  }
  const suffix = query.toString() ? `?${query.toString()}` : '';
  const response = await fetch(`${API_BASE_URL}/hr/attendance-export${suffix}`, {
    headers: {Authorization: `Bearer ${token}`},
  });
  if (!response.ok) {
    throw new Error('CSV export failed');
  }
  return response.text();
}


export async function createLeave(payload: {start_date: string; end_date: string; type: string; reason: string}) {
  const {data} = await api.post('/leave', payload);
  return data;
}

export async function fetchMyLeaves(): Promise<import('../types/api').LeavePage> {
  const {data} = await api.get('/leave', {params: {page: 1, page_size: 50}});
  return data;
}

export async function fetchLeaveRequests(params: {status?: string} = {}): Promise<import('../types/api').LeavePage> {
  const {data} = await api.get('/hr/leave-requests', {params: {page: 1, page_size: 100, ...params}});
  return data;
}

export async function reviewLeave(leaveId: string, status: 'approved' | 'rejected', note?: string) {
  const {data} = await api.patch(`/hr/leave-requests/${leaveId}`, {status, ...(note ? {note} : {})});
  return data;
}
