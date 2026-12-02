'use client';
// src/components/auth/AuthModal.tsx
import { useState, useRef } from 'react';
import {
  User,
  Mail,
  Lock,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Cloud,
  Upload,
  Link2,
  Unlink,
  Info,
  Camera,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useAuthStore } from '../../store/authStore';
import { useGameStore } from '../../store/gameStore';
import { useTranslation } from '../../lib/i18n';
import { compressImageFile } from '../../lib/imageUpload';
import { cn } from '../../lib/utils';

function GoogleLogo({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

const ERROR_MESSAGES: Record<'id' | 'en', Record<string, string>> = {
  id: {
    NAME_TOO_SHORT: 'Nama minimal 2 karakter.',
    INVALID_EMAIL: 'Format email tidak valid.',
    PASSWORD_TOO_SHORT: 'Kata sandi minimal 6 karakter.',
    EMAIL_EXISTS: 'Email ini sudah terdaftar. Silakan masuk.',
    INVALID_CREDENTIALS: 'Email atau kata sandi salah.',
    GOOGLE_ONLY_ACCOUNT: 'Akun ini dibuat lewat Google. Masuk dengan Google atau atur kata sandi.',
    GOOGLE_ALREADY_LINKED: 'Akun Google tersebut sudah tertaut ke akun lain.',
    SET_PASSWORD_FIRST: 'Atur kata sandi dulu sebelum memutuskan akun Google agar tidak terkunci.',
    MISSING_FIELDS: 'Mohon isi email dan kata sandi.',
    TOO_MANY_REQUESTS: 'Terlalu banyak percobaan. Silakan tunggu beberapa menit lalu coba lagi.',
    NETWORK_ERROR: 'Koneksi ke server gagal.',
  },
  en: {
    NAME_TOO_SHORT: 'Name must be at least 2 characters.',
    INVALID_EMAIL: 'Please enter a valid email address.',
    PASSWORD_TOO_SHORT: 'Password must be at least 6 characters.',
    EMAIL_EXISTS: 'This email is already registered. Please sign in.',
    INVALID_CREDENTIALS: 'Invalid email or password.',
    GOOGLE_ONLY_ACCOUNT: 'This account uses Google Sign-In. Sign in with Google or set a password.',
    GOOGLE_ALREADY_LINKED: 'That Google account is already linked to another player.',
    SET_PASSWORD_FIRST: 'Please set an account password before unlinking Google.',
    MISSING_FIELDS: 'Please fill in email and password.',
    TOO_MANY_REQUESTS: 'Too many attempts. Please wait a few minutes and try again.',
    NETWORK_ERROR: 'Network request failed.',
  },
};

export default function AuthModal() {
  const {
    user,
    googleConfigured,
    authModalOpen,
    authModalTab,
    authNotice,
    cloudUpdatedAt,
    closeAuthModal,
    setAuthModalTab,
    setAuthNotice,
    register,
    login,
    logout,
    setPassword,
    updateAvatar,
    unlinkGoogle,
    saveToCloud,
    loadFromCloud,
  } = useAuthStore();

  const gameState = useGameStore();
  const { t, language } = useTranslation();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPasswordValue] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setBusy(true);
      const dataUrl = await compressImageFile(file, 256);
      const res = await updateAvatar(dataUrl);
      if (res.ok) {
        setAuthNotice({
          type: 'success',
          text: language === 'id' ? 'Foto profil berhasil diperbarui.' : 'Profile photo updated.',
        });
      } else {
        setAuthNotice({ type: 'error', text: errText(res.error) });
      }
    } catch (err) {
      setAuthNotice({ type: 'error', text: err instanceof Error ? err.message : 'Upload gagal.' });
    } finally {
      setBusy(false);
    }
  };

  const errText = (code?: string) =>
    (code && ERROR_MESSAGES[language][code]) ||
    (language === 'id' ? 'Terjadi kesalahan. Coba lagi.' : 'Something went wrong.');

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setAuthNotice(null);
    const res = await register(name, email, password);
    setBusy(false);
    if (!res.ok) {
      setAuthNotice({ type: 'error', text: errText(res.error) });
    } else {
      setAuthNotice({
        type: 'success',
        text: language === 'id'
          ? 'Akun berhasil dibuat! Anda dapat menautkan akun Google di bawah.'
          : 'Account created! You can link your Google account below.',
      });
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setAuthNotice(null);
    const res = await login(email, password);
    setBusy(false);
    if (!res.ok) {
      setAuthNotice({ type: 'error', text: errText(res.error) });
    } else {
      setAuthNotice({
        type: 'success',
        text: language === 'id' ? 'Berhasil masuk ke akun Anda.' : 'Signed in successfully.',
      });
    }
  };

  const handleGoogleAuth = (mode: 'login' | 'link') => {
    if (!googleConfigured) {
      setAuthNotice({
        type: 'info',
        text: language === 'id'
          ? 'Google OAuth belum aktif karena GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET di .env.local masih kosong. Isi kredensial Google Cloud OAuth lalu restart server.'
          : 'Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET in .env.local and restart the server.',
      });
      return;
    }
    window.location.href = `/api/auth/google?mode=${mode}`;
  };

  const handleUnlinkGoogle = async () => {
    setBusy(true);
    const res = await unlinkGoogle();
    setBusy(false);
    if (!res.ok) {
      setAuthNotice({ type: 'error', text: errText(res.error) });
    } else {
      setAuthNotice({
        type: 'success',
        text: language === 'id' ? 'Tautan akun Google diputuskan.' : 'Google account unlinked.',
      });
    }
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await setPassword(newPassword);
    setBusy(false);
    if (!res.ok) {
      setAuthNotice({ type: 'error', text: errText(res.error) });
    } else {
      setNewPassword('');
      setAuthNotice({
        type: 'success',
        text: language === 'id' ? 'Kata sandi akun berhasil disimpan.' : 'Account password saved.',
      });
    }
  };

  const handleCloudSave = async () => {
    if (!gameState.airline) return;
    setBusy(true);
    const ok = await saveToCloud(gameState);
    setBusy(false);
    setAuthNotice({
      type: ok ? 'success' : 'error',
      text: ok
        ? (language === 'id' ? 'Progres maskapai disimpan ke cloud akun Anda!' : 'Airline progress saved to your account cloud!')
        : (language === 'id' ? 'Gagal menyimpan ke cloud.' : 'Cloud save failed.'),
    });
  };

  const handleCloudLoad = async () => {
    setBusy(true);
    const loaded = await loadFromCloud();
    setBusy(false);
    if (loaded) {
      gameState.loadSaveState(loaded);
      closeAuthModal();
    } else {
      setAuthNotice({
        type: 'info',
        text: language === 'id' ? 'Belum ada save maskapai di cloud akun ini.' : 'No cloud save found for this account yet.',
      });
    }
  };

  const modalTitle = user ? t('accountTab') : t('signInRegister');

  return (
    <Modal isOpen={authModalOpen} onClose={closeAuthModal} title={modalTitle} size="md">
      <div className="space-y-4">
        {authNotice && (
          <div
            className={cn(
              'rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2',
              authNotice.type === 'success'
                ? 'bg-emerald-900/20 border-emerald-700/50 text-emerald-300'
                : authNotice.type === 'error'
                  ? 'bg-red-900/20 border-red-700/50 text-red-300'
                  : 'bg-blue-900/20 border-blue-700/50 text-blue-300'
            )}
          >
            {authNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : authNotice.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{authNotice.text}</span>
          </div>
        )}

        {!user ? (
          <>
            {/* Tabs: Sign In / Register */}
            <div className="grid grid-cols-2 gap-1 bg-[#0a0f1e] border border-[#1e293b] p-1 rounded-xl">
              {(['login', 'register'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setAuthModalTab(tab)}
                  className={cn(
                    'py-2 rounded-lg text-xs font-semibold transition-all',
                    authModalTab === tab
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  )}
                >
                  {tab === 'login' ? t('loginTab') : t('registerTab')}
                </button>
              ))}
            </div>

            {authModalTab === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('emailLabel')}</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="pilot@airline.com"
                      className="w-full bg-[#0a0f1e] border border-[#1e293b] rounded-lg pl-9 pr-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('passwordLabel')}</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPasswordValue(e.target.value)}
                      placeholder="••••••"
                      className="w-full bg-[#0a0f1e] border border-[#1e293b] rounded-lg pl-9 pr-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
                <Button type="submit" disabled={busy} className="w-full">
                  {t('signInBtn')}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('fullNameLabel')}</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Budi Santoso"
                      className="w-full bg-[#0a0f1e] border border-[#1e293b] rounded-lg pl-9 pr-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('emailLabel')}</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="pilot@airline.com"
                      className="w-full bg-[#0a0f1e] border border-[#1e293b] rounded-lg pl-9 pr-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('passwordLabel')}</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPasswordValue(e.target.value)}
                      placeholder="Min. 6 karakter"
                      className="w-full bg-[#0a0f1e] border border-[#1e293b] rounded-lg pl-9 pr-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
                <Button type="submit" variant="success" disabled={busy} className="w-full">
                  {t('createAccountBtn')}
                </Button>
              </form>
            )}

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-[#1e293b]" />
              <span className="shrink mx-3 text-[11px] uppercase tracking-wider text-slate-500">
                {language === 'id' ? 'atau' : 'or'}
              </span>
              <div className="flex-grow border-t border-[#1e293b]" />
            </div>

            <button
              type="button"
              onClick={() => handleGoogleAuth('login')}
              className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg bg-[#0a0f1e] border border-[#1e293b] hover:border-blue-500 text-sm font-medium text-slate-200 transition-all"
            >
              <GoogleLogo />
              <span>{t('continueWithGoogle')}</span>
            </button>

            {!googleConfigured && (
              <p className="text-[11px] text-slate-500 text-center">
                {t('googleSetupWarning')}
              </p>
            )}
          </>
        ) : (
          /* Signed-in Account Profile & Google Linking */
          <div className="space-y-4">
            <div className="flex items-center gap-3.5 bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-4">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <div className="relative shrink-0">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="w-12 h-12 rounded-full border border-[#1e293b] object-cover"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-blue-300 font-bold text-lg">
                    {user.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => avatarInputRef.current?.click()}
                  title={language === 'id' ? 'Upload Foto Profil' : 'Upload Profile Photo'}
                  className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-blue-600 hover:bg-blue-500 text-white border border-white/20 flex items-center justify-center"
                >
                  <Camera className="w-3 h-3" />
                </button>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-100 truncate">{user.name}</p>
                <p className="text-xs text-slate-400 truncate">{user.email}</p>
              </div>
              <Button
                size="xs"
                variant="outline"
                onClick={async () => {
                  await logout();
                  setAuthNotice(null);
                }}
              >
                <LogOut className="w-3.5 h-3.5" /> {t('logoutBtn')}
              </Button>
            </div>

            {/* Google Account Link Box */}
            <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <GoogleLogo className="w-5 h-5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-100">
                      {user.googleLinked ? t('googleLinkedBadge') : t('googleNotLinked')}
                    </p>
                    <p className="text-xs text-slate-400 truncate">
                      {user.googleLinked
                        ? user.googleEmail
                        : (language === 'id'
                          ? 'Tautkan akun Google untuk login cepat satu klik.'
                          : 'Link your Google account for one-click sign-in.')}
                    </p>
                  </div>
                </div>

                {user.googleLinked ? (
                  <Button size="xs" variant="danger" disabled={busy} onClick={handleUnlinkGoogle}>
                    <Unlink className="w-3.5 h-3.5" /> {t('unlinkGoogleBtn')}
                  </Button>
                ) : (
                  <Button size="xs" variant="primary" onClick={() => handleGoogleAuth('link')}>
                    <Link2 className="w-3.5 h-3.5" /> {t('linkGoogleBtn')}
                  </Button>
                )}
              </div>

              {!googleConfigured && !user.googleLinked && (
                <p className="text-[11px] text-amber-400/90 border-t border-[#1e293b] pt-2">
                  {t('googleSetupWarning')}
                </p>
              )}
            </div>

            {!user.hasPassword && (
              <form onSubmit={handleSetPassword} className="bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-4 space-y-2.5">
                <p className="text-xs font-semibold text-slate-300">{t('setPasswordTitle')}</p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t('passwordLabel')}
                    className="flex-1 bg-[#111827] border border-[#1e293b] rounded-lg px-3 py-1.5 text-xs text-slate-100"
                  />
                  <Button size="xs" type="submit" disabled={busy}>
                    {language === 'id' ? 'Simpan' : 'Save'}
                  </Button>
                </div>
              </form>
            )}

            {/* Cloud Save Sync */}
            <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Cloud className="w-4 h-4 text-cyan-400" />
                  {language === 'id' ? 'Sinkronisasi Cloud Akun' : 'Account Cloud Sync'}
                </span>
                {cloudUpdatedAt && (
                  <span className="text-[11px] text-slate-500">
                    {new Date(cloudUpdatedAt).toLocaleTimeString()}
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                {gameState.airline && (
                  <Button size="xs" variant="primary" className="flex-1" disabled={busy} onClick={handleCloudSave}>
                    <Cloud className="w-3.5 h-3.5" /> {t('saveToCloud')}
                  </Button>
                )}
                <Button size="xs" variant="outline" className="flex-1" disabled={busy} onClick={handleCloudLoad}>
                  <Upload className="w-3.5 h-3.5" /> {t('loadFromCloud')}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
