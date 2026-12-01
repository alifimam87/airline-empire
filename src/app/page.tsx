'use client';
// src/app/page.tsx
import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import LoadingScreen from '@/components/screens/LoadingScreen';
import AuthModal from '@/components/auth/AuthModal';
import { useGameStore } from '@/store/gameStore';
import { useUIStore, applyThemeToDom } from '@/store/uiStore';
import { useAuthStore } from '@/store/authStore';

const GameLayout = dynamic(() => import('@/components/layout/GameLayout'), { ssr: false });
const NewGameScreen = dynamic(() => import('@/components/screens/NewGameScreen'), { ssr: false });

export default function Home() {
  const [hydrated, setHydrated] = useState(false);
  const airline = useGameStore((s) => s.airline);
  const theme = useUIStore((s) => s.theme);
  const language = useUIStore((s) => s.language);
  const { fetchMe, openAuthModal, setAuthNotice } = useAuthStore();

  useEffect(() => {
    setHydrated(true);
    applyThemeToDom(theme);
  }, [theme]);

  useEffect(() => {
    fetchMe().then(() => {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams(window.location.search);
      const googleSuccess = params.get('googleSuccess');
      const googleLinked = params.get('googleLinked');
      const authError = params.get('authError');

      if (googleSuccess === '1') {
        setAuthNotice({
          type: 'success',
          text: language === 'id' ? 'Berhasil masuk dengan akun Google!' : 'Signed in with Google!',
        });
        openAuthModal('account');
      } else if (googleLinked === '1') {
        setAuthNotice({
          type: 'success',
          text: language === 'id' ? 'Akun Google berhasil ditautkan!' : 'Google account linked successfully!',
        });
        openAuthModal('account');
      } else if (authError) {
        const msgMap: Record<string, string> = {
          google_not_configured: language === 'id'
            ? 'Google OAuth belum dikonfigurasi di .env.local.'
            : 'Google OAuth is not configured in .env.local.',
          google_already_linked: language === 'id'
            ? 'Akun Google ini sudah terhubung ke akun lain.'
            : 'This Google account is already linked to another account.',
          google_cancelled: language === 'id'
            ? 'Login Google dibatalkan.'
            : 'Google sign-in was cancelled.',
        };
        setAuthNotice({
          type: 'error',
          text: msgMap[authError] || `Auth error: ${authError}`,
        });
        openAuthModal('login');
      }

      if (googleSuccess || googleLinked || authError) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    });
  }, [fetchMe, language, openAuthModal, setAuthNotice]);

  if (!hydrated) return <LoadingScreen />;
  return (
    <>
      {!airline ? <NewGameScreen /> : <GameLayout />}
      <AuthModal />
    </>
  );
}
