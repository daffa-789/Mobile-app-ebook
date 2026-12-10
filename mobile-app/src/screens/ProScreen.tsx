import { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useBooks } from '../context/BookContext';
import {
  createPaymentCharge,
  checkPaymentStatus,
  cancelPayment,
  getQrImageUrl,
} from '../api/payments.ts';
import { generateQrPng } from '../lib/qr.ts';
import { formatRupiah } from '../lib/catalog.ts';
import { formatWIB } from '../../../shared/date.ts';
import { getProDurationSummary } from '../lib/proMembership.ts';
import { copyTextWithToast } from '../lib/clipboard.ts';
import { getErrorMessage } from '../lib/errors';

type PaymentOrder = {
  orderId: string;
  qrString?: string;
  expiredAt?: string;
  qrMidtransUrl?: string;
  qrImageUrl?: string;
  grossAmount?: number;
};

type ProScreenProps = {
  onOpenAuth?: (action?: () => void) => void;
};

export const ProScreen = ({ onOpenAuth }: ProScreenProps) => {
  const { user, isPro, entitlementNow, refreshSession } = useAuth();
  const { refreshSubscriptions } = useBooks();

  const [activeOrder, setActiveOrder] = useState<PaymentOrder | null>(null);
  const [localQrUri, setLocalQrUri] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');

  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  /* Satu permintaan status dalam satu waktu: kalau jaringan lambat, tick
   * 5 detik berikutnya tidak boleh menumpuk request yang sama. */
  const pollBusyRef = useRef(false);

  // Bersihkan polling saat unmount
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []);

  // Hitung mundur masa berlaku QRIS (15 menit standar Midtrans)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (secondsLeft > 0) {
      timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    }
    /* Polling TIDAK dihentikan ketika hitung mundur mencapai nol. Server yang
     * memutuskan status akhir; pembayaran yang masuk di detik terakhir tetap
     * harus mengaktifkan Pro. Polling berhenti sendiri saat server
     * melaporkan status final (lihat startPollingStatus). */
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  // Polling status transaksi setiap 5 detik
  const startPollingStatus = (orderId: string) => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);

    pollBusyRef.current = false;
    pollIntervalRef.current = setInterval(async () => {
      if (pollBusyRef.current) return;
      pollBusyRef.current = true;
      try {
        const res = await checkPaymentStatus(orderId);
        if (res?.isPaid || res?.status === 'success' || res?.status === 'settlement') {
          if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
          setActiveOrder(null);
          setLocalQrUri(null);
          await refreshSession();
          await refreshSubscriptions();
          Alert.alert(
            'Pembayaran Berhasil!',
            'Alhamdulillah, pembayaran langganan Pro Anda telah terverifikasi. Seluruh kitab kini terbuka penuh.',
          );
        } else if (res?.status === 'expire' || res?.status === 'cancel' || res?.status === 'deny') {
          /* Status final dari server: QR sudah tidak bisa dibayar. Berhenti
           * polling supaya tidak relata ke gateway selamanya. */
          if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
          setActiveOrder(null);
          setLocalQrUri(null);
          setErrorMessage('Kode QRIS sudah kedaluwarsa. Silakan buat tagihan baru.');
        }
      } catch (err) {
        console.warn(
          '[ProScreen] Gagal memeriksa status berkala:',
          getErrorMessage(err, 'Kesalahan tidak diketahui'),
        );
      } finally {
        pollBusyRef.current = false;
      }
    }, 5000);
  };

  /* Handler terbaru disimpan di ref: aksi yang dijalankan ulang setelah login
   * harus memakai `user`/`isPro` dari render terkini, bukan closure lama. */
  const chargeRef = useRef<(() => Promise<void>) | null>(null);
  chargeRef.current = async (): Promise<void> => {
    if (isPro) {
      Alert.alert(
        'Paket Aktif',
        'Anda telah memiliki keanggotaan Pro aktif. Nikmati akses tanpa batas ke seluruh kitab.',
      );
      return;
    }

    setErrorMessage('');
    setIsGenerating(true);

    try {
      const res: PaymentOrder & { message?: string } = await createPaymentCharge({
        planId: 'monthly',
        phone: user?.phone,
      });

      if (res?.orderId) {
        setActiveOrder(res);

        // Hasilkan gambar QR murni JS dari payload EMVCo jika tersedia
        if (res.qrString) {
          try {
            const { dataUri } = generateQrPng(res.qrString, { cellSize: 5, margin: 4 });
            setLocalQrUri(dataUri);
          } catch (qrErr) {
            console.warn('[ProScreen] Gagal generate QR lokal:', qrErr);
          }
        }

        // Hitung selisih detik masa berlaku
        if (res.expiredAt) {
          const diffMs = new Date(res.expiredAt).getTime() - Date.now();
          setSecondsLeft(Math.max(0, Math.floor(diffMs / 1000)));
        } else {
          setSecondsLeft(15 * 60); // 15 menit fallback
        }

        startPollingStatus(res.orderId);
      } else {
        setErrorMessage(res.message || 'Gagal membuat tagihan QRIS.');
      }
    } catch (err) {
      setErrorMessage(
        getErrorMessage(err, 'Tidak dapat terhubung ke gateway pembayaran Midtrans.'),
      );
    } finally {
      setIsGenerating(false);
    }
  };

  /* Tamu boleh melihat halaman Pro, tapi tidak boleh membuat tagihan QRIS.
   * Aksi diteruskan ke sheet login lalu dijalankan ulang setelah masuk. */
  const handleSubscribePress = () => {
    if (!user) {
      onOpenAuth?.(() => chargeRef.current?.());
      return;
    }
    return chargeRef.current?.();
  };

  /* Tombol X = satu ketukan langsung membatalkan tagihan, tanpa dialog
   * konfirmasi. Tampilan sengaja dibuat paling minimal. */
  const handleCancelOrder = async () => {
    if (!activeOrder?.orderId) return;
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    pollBusyRef.current = false;
    try {
      /* Tunggu konfirmasi server dulu. Dulu UI dihapus lebih dulu sehingga
       * tagihan bisa tetap aktif di Midtrans padahal layar sudah bersih. */
      await cancelPayment(activeOrder.orderId);
      setActiveOrder(null);
      setLocalQrUri(null);
      setSecondsLeft(0);
      setErrorMessage('');
    } catch (err) {
      setErrorMessage(getErrorMessage(err, 'Gagal membatalkan tagihan. Coba lagi.'));
      startPollingStatus(activeOrder.orderId);
    }
  };

  const formatCountdown = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  /* Galat konfigurasi (kunci kosong / kunci produksi + flag sandbox) tidak
   * akan sembuh dengan mencoba ulang berkali-kali. Beri petunjuk yang tepat
   * supaya pengguna tidak mengira ini gangguan jaringan. */
  const isConfigError = /konfigurasi|belum dikonfigurasi|MIDTRANS_|kunci sandbox/i.test(
    errorMessage,
  );

  /* Tautan yang disalin HARUS URL gambar PNG, bukan payload EMVCo `qrString`.
   * Server mengirim `qrMidtransUrl` (URL publik Midtrans) khusus sandbox;
   * URL proxy `/qris/:id/qr.png` hanya cadangan. */
  const simulatorQrLink =
    activeOrder?.qrMidtransUrl ||
    (activeOrder?.qrImageUrl && activeOrder?.orderId ? getQrImageUrl(activeOrder.orderId) : null) ||
    '';
  /* Ringkasan durasi paket (30 hari) atau sisa hari langganan untuk badge di
   * sebelah "Paket Bulanan" dan panel status saat membership Pro aktif. */
  const durationSummary = getProDurationSummary({
    isPro,
    user,
    now: entitlementNow,
  });
  /* Tanggal berakhir langganan, diformat lokal (WIB). */
  const expiryText = durationSummary.expiresAtIso
    ? formatWIB(durationSummary.expiresAtIso, { withSeconds: false })
    : null;
  /* Satu-satunya aksi di kartu QRIS: salin tautan gambar, lalu popup
   * "berhasil di salin". Detailnya ada di lib/clipboard.ts supaya layar
   * ini tetap fokus pada tampilan. */
  const handleCopyQrLink = async () => {
    const result = await copyTextWithToast(simulatorQrLink);
    if (!result.success) {
      Alert.alert('Gagal Menyalin', result.error || 'Coba lagi beberapa saat.');
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.cardWrapper}>
        <View style={styles.proCard}>
          {/* Header Paket + Durasi Masa Langganan */}
          <View style={styles.planHeaderRow}>
            <Text style={styles.planTitle}>Paket Bulanan</Text>
            <View
              style={[styles.durationBadge, isPro && styles.durationBadgeActive]}
              accessibilityLabel={`Masa langganan: ${durationSummary.badgeLabel}`}
            >
              <Feather
                name={isPro ? 'check-circle' : 'clock'}
                size={12}
                color={isPro ? '#14523A' : '#854D0E'}
              />
              <Text style={[styles.durationBadgeText, isPro && styles.durationBadgeTextActive]}>
                {durationSummary.badgeLabel}
              </Text>
            </View>
          </View>

          {/* Harga */}
          <View style={styles.priceRow}>
            <Text style={styles.priceNumber}>Rp 25.000</Text>
            <Text style={styles.pricePeriod}>/bulan</Text>
          </View>

          {/* Garis Pembatas */}
          <View style={styles.divider} />

          {/* Daftar Fitur Keunggulan */}
          <View style={styles.featuresList}>
            <View style={styles.featureItem}>
              <View style={styles.checkCircle}>
                <Feather name="check" size={12} color="#14523A" />
              </View>
              <Text style={styles.featureText}>Seluruh kitab bertanda Pro terbuka penuh</Text>
            </View>

            <View style={styles.featureItem}>
              <View style={styles.checkCircle}>
                <Feather name="check" size={12} color="#14523A" />
              </View>
              <Text style={styles.featureText}>Dukungan pelanggan standar</Text>
            </View>
          </View>

          {/* Error Message */}
          {errorMessage ? (
            <View style={styles.errorBox}>
              <Feather name="alert-circle" size={16} color="#DC2626" style={styles.errorBoxIcon} />
              <View style={styles.errorBoxContent}>
                <Text style={styles.errorBoxText}>{errorMessage}</Text>
                <Text style={styles.errorBoxHint}>
                  {isConfigError
                    ? 'Pembayaran belum bisa diproses sampai konfigurasi Midtrans diperbaiki. Hubungi admin/aplikasi perlu diperbarui.'
                    : 'Periksa koneksi internet, lalu coba lagi.'}
                </Text>
                {!isConfigError ? (
                  <TouchableOpacity
                    style={styles.retryButton}
                    onPress={handleSubscribePress}
                    disabled={isGenerating}
                    activeOpacity={0.7}
                  >
                    <Feather name="refresh-cw" size={12} color="#B91C1C" />
                    <Text style={styles.retryButtonText}>Coba Lagi</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* Tampilan QRIS Saat Transaksi Aktif */}
          {activeOrder ? (
            <View style={styles.qrisSection}>
              <View style={styles.qrisHeader}>
                <View style={styles.qrisHeaderText}>
                  <Text style={styles.qrisTitle}>Pindai QRIS untuk Membayar</Text>
                  <Text style={styles.qrisSubtitle}>
                    Buka GoPay, OVO, Dana, BCA, atau aplikasi m-banking pilihan Anda.
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.qrisCloseBtn}
                  onPress={handleCancelOrder}
                  activeOpacity={0.7}
                  accessibilityLabel="Batalkan tagihan"
                  accessibilityRole="button"
                >
                  <Feather name="x" size={18} color="#5A544C" />
                </TouchableOpacity>
              </View>

              {/* Box Gambar QR */}
              <View style={styles.qrImageContainer}>
                {localQrUri ? (
                  <Image source={{ uri: localQrUri }} style={styles.qrImage} resizeMode="contain" />
                ) : activeOrder.qrMidtransUrl ? (
                  <Image
                    source={{ uri: activeOrder.qrMidtransUrl }}
                    style={styles.qrImage}
                    resizeMode="contain"
                  />
                ) : (
                  <ActivityIndicator size="large" color="#14523A" />
                )}
              </View>

              {/* Timer Masa Berlaku */}
              <View style={styles.timerWrap}>
                <Feather name="clock" size={14} color="#B8860B" />
                <Text style={styles.timerText}>
                  {secondsLeft > 0
                    ? `Berlaku hingga: ${formatCountdown(secondsLeft)}`
                    : 'Kode QRIS telah kedaluwarsa'}
                </Text>
              </View>

              {/* Nominal Pembayaran */}
              <View style={styles.amountWrap}>
                <Text style={styles.amountLabel}>Total Tagihan:</Text>
                <Text style={styles.amountValue}>
                  {formatRupiah(activeOrder.grossAmount || 25000)}
                </Text>
              </View>

              {/* Satu-satunya aksi: salin tautan gambar QR. Tidak ada judul
                  simulator, petunjuk tempel, alamat, maupun tombol lain. */}
              {simulatorQrLink ? (
                <TouchableOpacity
                  style={styles.copyLinkBtn}
                  onPress={handleCopyQrLink}
                  activeOpacity={0.85}
                  accessibilityLabel="Salin tautan"
                  accessibilityRole="button"
                >
                  <Feather name="copy" size={14} color="#FBF8F3" />
                  <Text style={styles.copyLinkBtnText}>Salin Tautan</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : isPro ? (
            <View style={styles.activeMembershipWrap}>
              {durationSummary.detailTitle ? (
                <View style={styles.membershipInfoBox}>
                  <Feather
                    name="calendar"
                    size={14}
                    color="#14523A"
                    style={styles.membershipInfoIcon}
                  />
                  <View style={styles.membershipInfoContent}>
                    <Text style={styles.membershipInfoTitle}>{durationSummary.detailTitle}</Text>
                    {expiryText ? (
                      <Text style={styles.membershipInfoDate}>{expiryText}</Text>
                    ) : null}
                  </View>
                </View>
              ) : null}
              <TouchableOpacity
                style={styles.activePlanButton}
                onPress={handleSubscribePress}
                activeOpacity={0.8}
              >
                <Feather name="check" size={16} color="#14523A" />
                <Text style={styles.activePlanText}>Paket Sedang Aktif</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.subscribeButton, isGenerating && styles.subscribeButtonDisabled]}
              onPress={handleSubscribePress}
              disabled={isGenerating}
              activeOpacity={0.85}
            >
              {isGenerating ? (
                <ActivityIndicator color="#FBF8F3" />
              ) : (
                <>
                  <Text style={styles.subscribeButtonText}>Berlangganan Sekarang</Text>
                  <Feather name="arrow-right" size={16} color="#FBF8F3" />
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FBF8F3', // 1:1 Canvas Cream Hangat
  },
  contentContainer: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 32,
    paddingBottom: 96,
    justifyContent: 'center',
  },
  cardWrapper: {
    width: '100%',
    alignItems: 'center',
  },
  proCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFDF9',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E4D9C6',
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  planHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  planTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1D1B17',
  },
  durationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FBF4DC',
    borderWidth: 1,
    borderColor: '#E5C877',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  durationBadgeActive: {
    backgroundColor: '#DCEDE4',
    borderColor: '#B9DBC9',
  },
  durationBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#854D0E',
  },
  durationBadgeTextActive: {
    color: '#14523A',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  priceNumber: {
    fontSize: 28,
    fontWeight: '900',
    color: '#1D1B17',
    letterSpacing: -0.5,
  },
  pricePeriod: {
    fontSize: 13,
    fontWeight: '600',
    color: '#5A544C',
  },
  divider: {
    height: 1,
    backgroundColor: '#F0E8DA',
    marginVertical: 20,
  },
  featuresList: {
    gap: 14,
    marginBottom: 24,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#DCEDE4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    fontSize: 13,
    color: '#1D1B17',
    fontWeight: '500',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FEE2E2',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  errorBoxIcon: {
    marginTop: 1,
  },
  errorBoxContent: {
    flex: 1,
  },
  errorBoxText: {
    fontSize: 12,
    color: '#B91C1C',
    fontWeight: '600',
    lineHeight: 17,
  },
  errorBoxHint: {
    fontSize: 11,
    color: '#B91C1C',
    opacity: 0.8,
    marginTop: 6,
    lineHeight: 15,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    marginTop: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FFF1F1',
  },
  retryButtonText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B91C1C',
  },
  subscribeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#14523A',
    borderRadius: 14,
    height: 48,
    shadowColor: '#14523A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  subscribeButtonDisabled: {
    opacity: 0.6,
  },
  subscribeButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FBF8F3',
  },
  activeMembershipWrap: {
    gap: 12,
  },
  membershipInfoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#F0F7F3',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#B9DBC9',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  membershipInfoIcon: {
    marginTop: 2,
  },
  membershipInfoContent: {
    flex: 1,
  },
  membershipInfoTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#14523A',
    lineHeight: 17,
  },
  membershipInfoDate: {
    fontSize: 11,
    fontWeight: '500',
    color: '#5A544C',
    marginTop: 2,
    lineHeight: 16,
  },

  activePlanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#DCEDE4',
    borderRadius: 14,
    height: 48,
  },
  activePlanText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#14523A',
  },
  // QRIS Payment Section
  qrisSection: {
    marginTop: 8,
    alignItems: 'center',
    backgroundColor: '#FAF5EE',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E4D9C6',
  },
  qrisHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    width: '100%',
    marginBottom: 14,
  },
  qrisHeaderText: {
    flex: 1,
    alignItems: 'center',
    paddingRight: 8,
  },
  qrisCloseBtn: {
    padding: 4,
    marginTop: -2,
  },
  qrisTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1D1B17',
    textAlign: 'center',
    marginBottom: 4,
  },
  qrisSubtitle: {
    fontSize: 11,
    color: '#7C756C',
    textAlign: 'center',
    lineHeight: 16,
  },
  qrImageContainer: {
    width: 220,
    height: 220,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E4D9C6',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 12,
  },
  qrImage: {
    width: 200,
    height: 200,
  },
  timerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  timerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#854D0E',
  },
  amountWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
  },
  amountLabel: {
    fontSize: 12,
    color: '#5A544C',
  },
  amountValue: {
    fontSize: 15,
    fontWeight: '900',
    color: '#14523A',
  },
  copyLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    height: 44,
    borderRadius: 12,
    backgroundColor: '#14523A',
  },
  copyLinkBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FBF8F3',
  },
});
