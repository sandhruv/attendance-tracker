import {create} from 'zustand';

import type {AuthResponse, User} from '../types/api';

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: User | null;
  ready: boolean;
  setAuth: (auth: AuthResponse) => void;
  setAccessToken: (token: string) => void;
  setReady: (ready: boolean) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>(set => ({
  accessToken: null,
  refreshToken: null,
  user: null,
  ready: false,
  setAuth: auth =>
    set({
      accessToken: auth.access_token,
      refreshToken: auth.refresh_token,
      user: auth.user,
      ready: true,
    }),
  setAccessToken: accessToken => set({accessToken}),
  setReady: ready => set({ready}),
  clear: () =>
    set({
      accessToken: null,
      refreshToken: null,
      user: null,
      ready: true,
    }),
}));
