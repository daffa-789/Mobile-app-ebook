import { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { theme } from '../theme';
import { useAuth } from '../context/AuthContext';
import { OAUTH_CONFIG } from '../config/constants';
import { createSecureOauthState } from '../lib/authUrl';
import { AuthField } from '../components/AuthField';
import { ForgotPasswordView } from '../components/ForgotPasswordView';
import { VerificationScreen } from './VerificationScreen';
import { getErrorMessage } from '../lib/errors';
import type { AuthResult } from '../context/AuthContext';
import type { UserProfile } from '../types';

type AuthScreenProps = {
  initialTab?: 'login' | 'register';
  onAuthSuccess?: (user?: UserProfile) => void;
};

export const AuthScreen = ({ initialTab = 'login', onAuthSuccess }: AuthScreenProps) => {
  const { login, register, requestPasswordReset, startGoogleLogin } = useAuth();
  const [activeTab, setActiveTab] = useState<'login' | 'register'>(initialTab);
  const [viewMode, setViewMode] = useState<'auth' | 'verification' | 'request-reset'>('auth');
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [verificationState, setVerificationState] = useState<{
    mode: 'register' | 'reset-password';
    identifier: string;
    method: string;
    initialDevOtp: string;
  }>({
    mode: 'register',
    identifier: '',
    method: 'email',
    initialDevOtp: '',
  });
  const [sharedEmail, setSharedEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  /* Satu ketukan = satu sesi browser. Tidak ada status tunggu yang ditampilkan:
   * halaman handoff server langsung menarik aplikasi ke depan, dan effect
   * [user] di App.js menutup sheet begitu sesi terisi. */
  const googleSessionRef = useRef(false);

  const handleTabChange = (tab: 'login' | 'register') => {
    setActiveTab(tab);
    setErrorMessage('');
    setNoticeMessage('');
  };

  const handleLoginSubmit = async () => {
    setErrorMessage('');
    setNoticeMessage('');

    const trimmedEmail = sharedEmail.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Masukkan alamat email dan password Anda.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password minimal 8 karakter.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await login(trimmedEmail, password);
      if (res.success) {
        onAuthSuccess?.(res.user);
      } else {
        setErrorMessage(res.error || 'Email atau password belum sesuai.');
      }
    } catch (err) {
      setErrorMessage(getErrorMessage(err, 'Terjadi kesalahan saat masuk.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async () => {
    setErrorMessage('');
    setNoticeMessage('');

    const trimmedName = fullName.trim();
    const trimmedEmail = sharedEmail.trim();
    const cleanPhone = String(phone || '')
      .trim()
      .replace(/[^0-9]/g, '');

    if (!trimmedName) {
      setErrorMessage('Nama lengkap wajib diisi.');
      return;
    }

    if (!trimmedEmail || !/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      setErrorMessage('Masukkan alamat email yang valid.');
      return;
    }

    if (!cleanPhone || cleanPhone.length < 8 || cleanPhone.length > 15) {
      setErrorMessage('Masukkan nomor WhatsApp yang valid (8-15 digit).');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password minimal 8 karakter.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Konfirmasi password belum sesuai.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await register({
        fullName: trimmedName,
        email: trimmedEmail,
        phone: cleanPhone,
        password,
      });

      if (res.success) {
        /* Akun belum dibuat di tahap ini: server baru menyisipkan baris
         * pengguna setelah kode OTP diverifikasi. Jangan pernah mengklaim
         * "Akun berhasil dibuat" di sini. */
        if (res.deliveredBy === 'demo') {
          Alert.alert(
            'Kode verifikasi dibuat',
            res.message ||
              'Pengiriman kode ke email gagal. Tekan Kirim Ulang Kode di layar berikutnya.',
          );
        }
        setVerificationState({
          mode: 'register',
          identifier: res.identifier || trimmedEmail,
          method: res.method || 'email',
          initialDevOtp: res.devOtp || '',
        });
        setViewMode('verification');
      } else {
        setErrorMessage(res.error || 'Pendaftaran belum dapat diproses.');
      }
    } catch (err) {
      setErrorMessage(getErrorMessage(err, 'Gagal melakukan pendaftaran.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleAuth = async () => {
    /* Satu sesi browser pada satu waktu. expo-web-browser melempar galat bila
     * ada sesi lain yang masih menunggu, jadi cegah ketukan berulang. */
    if (googleSessionRef.current) {
      setErrorMessage('Sesi login Google masih berjalan. Tutup browser untuk membatalkan.');
      return;
    }
    setErrorMessage('');
    setNoticeMessage('');
    googleSessionRef.current = true;
    try {
      if (Platform.OS !== 'web') {
        const res = await startGoogleLogin();
        if (res.success) {
          /* Sama seperti login password: tutup sheet dan lanjutkan aksi
           * tertunda. Tanpa ini sesi sudah aktif tapi UI nyangkut di Masuk. */
          onAuthSuccess?.(res.user);
        } else if (!res.cancelled && !res.timedOut) {
          /* Timeout/batal bukan kegagalan: deep link bisa saja baru saja
           * mengisi sesi. Jangan tampilkan teks apa pun di sheet. */
          setErrorMessage(res.error || 'Gagal memulai otorisasi Google.');
        }
        return;
      }

      /* Cabang mobile native sudah `return` di atas, jadi di sini pasti web.
       * Pengecekan `Platform.OS === 'web'` dan fallback `Linking.openURL`
       * dulu tidak pernah tercapai — keduanya dibuang. */
      const clientId = OAUTH_CONFIG.googleClientId;

      let redirectUri = OAUTH_CONFIG.redirectUri;
      if (typeof window !== 'undefined') {
        const origin = window.location.origin;
        if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
          redirectUri = OAUTH_CONFIG.localWebRedirectUri;
        } else {
          redirectUri = `${origin}${OAUTH_CONFIG.callbackPath}`;
        }
      }

      const state = createSecureOauthState();
      /* `Secure` hanya pada HTTPS: localhost dev tetap bisa menerima cookie. */
      const secureFlag =
        typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `google_oauth_state=${encodeURIComponent(state)}; Path=/; Max-Age=600; SameSite=Lax${secureFlag}`;

      // URL OAuth Google dengan prompt=select_account agar pengguna dapat memilih akun Google
      const authUrl =
        `${OAUTH_CONFIG.authUrl}` +
        `?client_id=${encodeURIComponent(clientId)}` +
        `&redirect_uri=${encodeURIComponent(redirectUri)}` +
        `&response_type=code` +
        `&scope=${encodeURIComponent('openid email profile')}` +
        `&state=${encodeURIComponent(state)}` +
        `&access_type=online` +
        `&prompt=select_account`;

      window.location.href = authUrl;
    } catch (err) {
      setErrorMessage(
        'Gagal membuka login Google: ' + getErrorMessage(err, 'Kesalahan tidak diketahui'),
      );
    } finally {
      googleSessionRef.current = false;
    }
  };

  const handleForgotPassword = () => {
    setResetIdentifier(sharedEmail || '');
    setErrorMessage('');
    setViewMode('request-reset');
  };

  const handleRequestResetSubmit = async () => {
    setErrorMessage('');
    const cleanId = resetIdentifier.trim();
    if (!cleanId) {
      setErrorMessage('Masukkan alamat email atau nomor WhatsApp akun Anda.');
      return;
    }
    setIsSubmitting(true);
    try {
      const isEmail = cleanId.includes('@');
      const method = isEmail ? 'email' : 'whatsapp';
      const res = await requestPasswordReset({
        identifier: cleanId,
        method,
      });

      if (res.success) {
        setVerificationState({
          mode: 'reset-password',
          identifier: res.identifier || cleanId,
          method: res.method || method,
          initialDevOtp: res.devOtp || '',
        });
        setViewMode('verification');
      } else {
        setErrorMessage(res.error || 'Gagal mengajukan pemulihan kata sandi.');
      }
    } catch (err) {
      setErrorMessage(getErrorMessage(err, 'Terjadi gangguan koneksi saat mengajukan reset.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (viewMode === 'verification') {
    return (
      <VerificationScreen
        mode={verificationState.mode}
        identifier={verificationState.identifier}
        method={verificationState.method}
        initialDevOtp={verificationState.initialDevOtp}
        onBack={() => setViewMode('auth')}
        onSuccess={(result: AuthResult) => {
          if (result?.user) {
            onAuthSuccess?.(result.user);
          } else {
            setViewMode('auth');
            setActiveTab('login');
            setNoticeMessage(
              verificationState.mode === 'reset-password'
                ? 'Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru.'
                : 'Akun Anda berhasil diverifikasi. Silakan masuk.',
            );
          }
        }}
      />
    );
  }

  if (viewMode === 'request-reset') {
    return (
      <ForgotPasswordView
        identifier={resetIdentifier}
        onChangeIdentifier={setResetIdentifier}
        errorMessage={errorMessage}
        isSubmitting={isSubmitting}
        onSubmit={handleRequestResetSubmit}
        onBack={() => setViewMode('auth')}
      />
    );
  }

  const updateSharedEmail = (val: string) => {
    setSharedEmail(val);
    setErrorMessage('');
  };

  const updatePassword = (val: string) => {
    setPassword(val);
    setErrorMessage('');
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardAvoid}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.authCard}>
          {/* 1:1 Header: Mobile-app-ebook */}
          <View style={styles.brandHeader}>
            <Text style={styles.brandTitle}>Mobile-app-ebook</Text>
          </View>

          {/* 1:1 Segmented Tab Switcher */}
          <View style={styles.tabSwitcher}>
            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'login' && styles.tabButtonActive]}
              onPress={() => handleTabChange('login')}
              activeOpacity={0.8}
            >
              <Text
                style={[styles.tabButtonText, activeTab === 'login' && styles.tabButtonTextActive]}
              >
                Masuk
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'register' && styles.tabButtonActive]}
              onPress={() => handleTabChange('register')}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.tabButtonText,
                  activeTab === 'register' && styles.tabButtonTextActive,
                ]}
              >
                Daftar Akun
              </Text>
            </TouchableOpacity>
          </View>

          {/* Alert Error Box */}
          {errorMessage ? (
            <View style={styles.errorAlert}>
              <Feather name="alert-circle" size={16} color="#C00511" />
              <Text style={styles.errorAlertText}>{errorMessage}</Text>
            </View>
          ) : null}

          {/* Notice Status Box */}
          {noticeMessage ? (
            <View style={styles.noticeAlert}>
              <Feather name="info" size={16} color="#14523A" />
              <Text style={styles.noticeAlertText}>{noticeMessage}</Text>
            </View>
          ) : null}

          {/* Form Content */}
          {activeTab === 'login' ? (
            <View style={styles.formContainer}>
              <AuthField
                label="Alamat email"
                icon="mail"
                value={sharedEmail}
                onChangeText={updateSharedEmail}
                placeholder="nama@email.com"
                autoCapitalize="none"
                keyboardType="email-address"
                editable={!isSubmitting}
              />

              <AuthField
                label="Password"
                rightAction={
                  <TouchableOpacity onPress={handleForgotPassword} disabled={isSubmitting}>
                    <Text style={styles.forgotLink}>Lupa password?</Text>
                  </TouchableOpacity>
                }
                icon="lock"
                value={password}
                onChangeText={updatePassword}
                placeholder="Minimal 8 karakter"
                secureToggle
                editable={!isSubmitting}
              />

              {/* Submit Masuk */}
              <TouchableOpacity
                style={[styles.primaryButton, isSubmitting && styles.primaryButtonDisabled]}
                onPress={handleLoginSubmit}
                disabled={isSubmitting}
                activeOpacity={0.85}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Feather name="log-in" size={16} color="#FFFFFF" />
                    <Text style={styles.primaryButtonText}>Masuk</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.formContainer}>
              <AuthField
                label="Nama lengkap"
                icon="user"
                value={fullName}
                onChangeText={(val) => {
                  setFullName(val);
                  setErrorMessage('');
                }}
                placeholder="Nama Anda"
                editable={!isSubmitting}
              />

              <AuthField
                label="Alamat email"
                icon="mail"
                value={sharedEmail}
                onChangeText={updateSharedEmail}
                placeholder="nama@email.com"
                autoCapitalize="none"
                keyboardType="email-address"
                editable={!isSubmitting}
              />

              <AuthField
                label="Nomor WhatsApp"
                icon="phone"
                value={phone}
                onChangeText={(val) => {
                  setPhone(val);
                  setErrorMessage('');
                }}
                placeholder="081212345678"
                keyboardType="phone-pad"
                editable={!isSubmitting}
              />

              <AuthField
                label="Password"
                icon="lock"
                value={password}
                onChangeText={updatePassword}
                placeholder="Minimal 8 karakter"
                secureToggle
                editable={!isSubmitting}
              />

              <AuthField
                label="Konfirmasi password"
                icon="lock"
                value={confirmPassword}
                onChangeText={(val) => {
                  setConfirmPassword(val);
                  setErrorMessage('');
                }}
                placeholder="Tulis ulang password"
                secureToggle
                editable={!isSubmitting}
              />

              {/* Submit Daftar */}
              <TouchableOpacity
                style={[styles.primaryButton, isSubmitting && styles.primaryButtonDisabled]}
                onPress={handleRegisterSubmit}
                disabled={isSubmitting}
                activeOpacity={0.85}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Feather name="user-plus" size={16} color="#FFFFFF" />
                    <Text style={styles.primaryButtonText}>Daftar Sekarang</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* 1:1 Google Button — tanpa pemisah "atau" dan tanpa tautan footer. */}
          <TouchableOpacity
            style={styles.googleButton}
            onPress={handleGoogleAuth}
            disabled={isSubmitting}
            activeOpacity={0.8}
          >
            <Image
              source={require('../../assets/google-icon.png')}
              style={styles.googleIconImage}
              resizeMode="contain"
            />
            <Text style={styles.googleButtonText}>
              {activeTab === 'register' ? 'Daftar dengan Google' : 'Masuk dengan Google'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  keyboardAvoid: {
    flex: 1,
    backgroundColor: '#FBF8F3',
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#FBF8F3',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 40,
    justifyContent: 'center',
  },
  authCard: {
    backgroundColor: '#FFFDF9',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E4D9C6',
    padding: 22,
    shadowColor: '#14523A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 3,
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#1D1B17',
    fontFamily: theme.typography.serif,
    letterSpacing: -0.5,
  },
  tabSwitcher: {
    flexDirection: 'row',
    backgroundColor: '#F0E8DA',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: '#E4D9C6',
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  tabButtonActive: {
    backgroundColor: '#14523A',
  },
  tabButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#5A544C',
  },
  tabButtonTextActive: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  errorAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FDE8E8',
    borderColor: '#F8B4B4',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
  },
  errorAlertText: {
    flex: 1,
    fontSize: 12,
    color: '#C00511',
    fontWeight: '600',
    lineHeight: 16,
  },
  noticeAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#DCEDE4',
    borderColor: '#B9DBC9',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
  },
  noticeAlertText: {
    flex: 1,
    fontSize: 12,
    color: '#14523A',
    fontWeight: '600',
    lineHeight: 16,
  },
  formContainer: {
    gap: 12,
  },
  forgotLink: {
    fontSize: 11,
    fontWeight: '700',
    color: '#14523A',
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#14523A',
    borderRadius: 14,
    height: 48,
    marginTop: 4,
    shadowColor: '#14523A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryButtonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 16,
    backgroundColor: '#FFFDF9',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E4D9C6',
    height: 48,
  },
  googleIconImage: {
    width: 20,
    height: 20,
  },
  googleButtonText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1D1B17',
  },
});
