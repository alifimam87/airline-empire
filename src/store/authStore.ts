// src/store/authStore.ts
import { create } from 'zustand';
import type { GameState } from '../types';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  hasPassword: boolean;
  googleLinked: boolean;
  googleEmail?: string;
  avatarUrl?: string;
  createdAt: string;
}

export type AuthTab = 'login' | 'register' | 'account';

interface AuthStore {
  user: AuthUser | null;
  localAvatarUrl: string | null;
  googleConfigured: boolean;
  loading: boolean;
  initialized: boolean;
  authModalOpen: boolean;
  authModalTab: AuthTab;
  authNotice: { type: 'success' | 'error' | 'info'; text: string } | null;
  cloudUpdatedAt: string | null;

  fetchMe: () => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  setPassword: (password: string) => Promise<{ ok: boolean; error?: string }>;
  updateAvatar: (avatarUrl: string | null) => Promise<{ ok: boolean; error?: string }>;
  unlinkGoogle: () => Promise<{ ok: boolean; error?: string }>;
  saveToCloud: (state: GameState, slot?: number) => Promise<boolean>;
  loadFromCloud: () => Promise<GameState | null>;
  openAuthModal: (tab?: AuthTab) => void;
  closeAuthModal: () => void;
  setAuthModalTab: (tab: AuthTab) => void;
  setAuthNotice: (notice: { type: 'success' | 'error' | 'info'; text: string } | null) => void;
}

export const useAuthStore = create<AuthStore>((set, get) => ({
  user: null,
  localAvatarUrl:
    typeof window !== 'undefined' ? window.localStorage.getItem('airline-empire-ceo-avatar') : null,
  googleConfigured: false,
  loading: false,
  initialized: false,
  authModalOpen: false,
  authModalTab: 'login',
  authNotice: null,
  cloudUpdatedAt: null,

  fetchMe: async () => {
    set({ loading: true });
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { user: AuthUser | null; googleConfigured: boolean };
        set({
          user: data.user,
          googleConfigured: data.googleConfigured,
          initialized: true,
          loading: false,
        });
        return;
      }
    } catch {
      // keep unauthenticated state
    }
    set({ initialized: true, loading: false });
  },

  register: async (name, email, password) => {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = (await res.json()) as { user?: AuthUser; error?: string };
      if (!res.ok || !data.user) {
        return { ok: false, error: data.error || 'REGISTER_FAILED' };
      }
      set({ user: data.user, authModalTab: 'account' });
      return { ok: true };
    } catch {
      return { ok: false, error: 'NETWORK_ERROR' };
    }
  },

  login: async (email, password) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { user?: AuthUser; error?: string };
      if (!res.ok || !data.user) {
        return { ok: false, error: data.error || 'LOGIN_FAILED' };
      }
      set({ user: data.user, authModalTab: 'account' });
      return { ok: true };
    } catch {
      return { ok: false, error: 'NETWORK_ERROR' };
    }
  },

  logout: async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    set({ user: null, authModalTab: 'login', cloudUpdatedAt: null });
  },

  setPassword: async (password) => {
    try {
      const res = await fetch('/api/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { user?: AuthUser; error?: string };
      if (!res.ok || !data.user) {
        return { ok: false, error: data.error || 'FAILED' };
      }
      set({ user: data.user });
      return { ok: true };
    } catch {
      return { ok: false, error: 'NETWORK_ERROR' };
    }
  },

  unlinkGoogle: async () => {
    try {
      const res = await fetch('/api/auth/google/unlink', { method: 'POST' });
      const data = (await res.json()) as { user?: AuthUser; error?: string };
      if (!res.ok || !data.user) {
        return { ok: false, error: data.error || 'UNLINK_FAILED' };
      }
      set({ user: data.user });
      return { ok: true };
    } catch {
      return { ok: false, error: 'NETWORK_ERROR' };
    }
  },

  updateAvatar: async (avatarUrl) => {
    if (typeof window !== 'undefined') {
      if (avatarUrl) {
        window.localStorage.setItem('airline-empire-ceo-avatar', avatarUrl);
      } else {
        window.localStorage.removeItem('airline-empire-ceo-avatar');
      }
    }
    set({ localAvatarUrl: avatarUrl });

    if (!get().user) {
      return { ok: true };
    }

    try {
      const res = await fetch('/api/auth/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatarUrl }),
      });
      const data = (await res.json()) as { user?: AuthUser; error?: string };
      if (!res.ok || !data.user) {
        return { ok: false, error: data.error || 'UPLOAD_FAILED' };
      }
      set({ user: data.user });
      return { ok: true };
    } catch {
      return { ok: false, error: 'NETWORK_ERROR' };
    }
  },

  saveToCloud: async (state, slot) => {
    if (!get().user) return false;
    try {
      const res = await fetch('/api/cloud-save', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state, slot }),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { updatedAt?: string };
      set({ cloudUpdatedAt: data.updatedAt ?? new Date().toISOString() });
      return true;
    } catch {
      return false;
    }
  },

  loadFromCloud: async () => {
    if (!get().user) return null;
    try {
      const res = await fetch('/api/cloud-save', { cache: 'no-store' });
      if (!res.ok) return null;
      const data = (await res.json()) as { activeState?: GameState | null; updatedAt?: string };
      if (data.updatedAt) set({ cloudUpdatedAt: data.updatedAt });
      return data.activeState ?? null;
    } catch {
      return null;
    }
  },

  openAuthModal: (tab) => {
    const currentUser = get().user;
    set({
      authModalOpen: true,
      authModalTab: tab ?? (currentUser ? 'account' : 'login'),
    });
  },

  closeAuthModal: () => set({ authModalOpen: false, authNotice: null }),
  setAuthModalTab: (tab) => set({ authModalTab: tab, authNotice: null }),
  setAuthNotice: (notice) => set({ authNotice: notice }),
}));
