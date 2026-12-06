import { useEffect, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import {
  HARI,
  pesanError,
  subscribeJadwal,
  subscribeJadwalAsprak,
  subscribeJadwalPenempatan,
  type Jadwal,
} from "@/services/sessionService";

const urutkan = (a: Jadwal, b: Jadwal) =>
  HARI.indexOf(a.hari) - HARI.indexOf(b.hari) ||
  a.waktuMulai.localeCompare(b.waktuMulai);

/**
 * Jadwal real-time.
 * - praktikan: jadwal dari enrollment aktif berdasarkan scheduleId
 * - asprak: jadwal yang menjadi tanggung jawabnya
 * - role lainnya: mempertahankan mekanisme lama
 */
export function useJadwal() {
  const { profile } = useAuth();

  const uid = profile?.uid ?? null;
  const role = profile?.role ?? null;
  const kelasId = profile?.kelasId ?? null;

  const [jadwal, setJadwal] = useState<Jadwal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // kelasId tidak lagi menjadi syarat Praktikan untuk memperoleh jadwal.
  // Properti ini dipertahankan agar halaman yang menggunakannya tidak rusak.
  const tanpaKelas = false;

  useEffect(() => {
    setError(null);

    if (!uid || !role) {
      setJadwal([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const onData = (data: Jadwal[]) => {
      setJadwal([...data].sort(urutkan));
      setLoading(false);
    };

    const onError = (e: Error) => {
      console.error("Listener jadwal gagal:", e);
      setError(pesanError(e, "Kamu tidak punya akses ke data jadwal."));
      setLoading(false);
    };

    let stop: () => void;

    if (role === "asprak") {
      stop = subscribeJadwalAsprak(uid, onData, onError);
    } else if (role === "praktikan") {
      stop = subscribeJadwalPenempatan(uid, onData, onError);
    } else {
      stop = subscribeJadwal(kelasId, onData, onError);
    }

    return stop;
  }, [uid, role, kelasId]);

  return { jadwal, loading, error, tanpaKelas };
}