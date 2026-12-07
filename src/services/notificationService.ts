import {
  doc,
  serverTimestamp,
  setDoc,
} from '@react-native-firebase/firestore';
import { Platform } from 'react-native';
import { API_BASE_URL } from '@/config/api';
import { auth, firestore } from '@/config/firebase';
import { getIdToken } from '@react-native-firebase/auth';
import { getDevicePushTokenSafe } from './notificationHelper';

export type HasilNotifikasi = { ok: boolean; pesan: string };

export async function simpanTokenFCM(uid: string): Promise<HasilNotifikasi> {
  if (!uid) {
    return { ok: false, pesan: 'UID pengguna tidak valid.' };
  }

  try {
    const token = await getDevicePushTokenSafe(uid);

    if (!token) {
      return {
        ok: false,
        pesan: 'Token notifikasi tidak tersedia pada simulator atau perangkat ini.',
      };
    }

    await setDoc(
      doc(firestore, 'notificationTokens', uid),
      {
        token,
        uid,
        platform: Platform.OS,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    return { ok: true, pesan: 'Token notifikasi berhasil disimpan.' };
  } catch (e) {
    console.warn('[notificationService] Gagal simpan token:', e);
    return {
      ok: false,
      pesan: 'Gagal menyimpan token notifikasi. Periksa koneksi internet.',
    };
  }
}

export async function hapusTokenFCM(uid: string): Promise<void> {
  if (!uid) return;
  try {
    await setDoc(
      doc(firestore, 'notificationTokens', uid),
      { token: null, updatedAt: serverTimestamp() },
      { merge: true },
    );
  } catch (e) {
    console.warn('[notificationService] Gagal hapus token FCM:', e);
  }
}

async function kirimViaBackend(payload: {
  uid?: string;
  kelasId?: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) return;

  try {
    const token = await getIdToken(currentUser);
    await fetch(`${API_BASE_URL}/api/notifications/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    console.warn('[notificationService] Gagal kirim notifikasi ke backend:', e);
  }
}

export async function notifikasiSesiDibuka(
  kelasId: string,
  mataPraktikum: string,
  sesiId: string,
): Promise<void> {
  await kirimViaBackend({
    kelasId,
    title: '🔔 Sesi Praktikum Dibuka',
    body: `Sesi ${mataPraktikum} telah dibuka. Segera lakukan presensi!`,
    data: { type: 'sesi_dibuka', sesiId },
  });
}

export async function notifikasiJadwalBerubah(
  kelasId: string,
  mataPraktikum: string,
  sesiId?: string,
): Promise<void> {
  await kirimViaBackend({
    kelasId,
    title: '📅 Jadwal Praktikum Diperbarui',
    body: `Jadwal sesi ${mataPraktikum} telah diperbarui. Cek detail terbaru.`,
    data: { type: 'jadwal_berubah', sesiId: sesiId ?? '' },
  });
}

export async function notifikasiKeputusanIzin(
  uid: string,
  mataPraktikum: string,
  keputusan: 'disetujui' | 'ditolak',
  izinId: string,
): Promise<void> {
  const disetujui = keputusan === 'disetujui';
  await kirimViaBackend({
    uid,
    title: disetujui ? '✅ Izin Disetujui' : '❌ Izin Ditolak',
    body: disetujui
      ? `Izin praktikum ${mataPraktikum} Anda telah disetujui.`
      : `Izin praktikum ${mataPraktikum} Anda ditolak. Periksa keterangan asisten.`,
    data: { type: 'keputusan_izin', izinId, keputusan },
  });
}