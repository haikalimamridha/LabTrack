import { useEffect, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import {
  HARI,
  pesanError,
  subscribeJadwal,
  subscribeJadwalAsprak,
  type Jadwal,
} from "@/services/sessionService";

const urutkan = (a: Jadwal, b: Jadwal) =>
  HARI.indexOf(a.hari) - HARI.indexOf(b.hari) || a.waktuMulai.localeCompare(b.waktuMulai);

/**
 * Jadwal real-time.
 * - praktikan: hanya jadwal kelasnya sendiri
 * - asprak: hanya jadwal yang menjadi tanggung jawabnya (asprakUid)
 */
export function useJadwal() {
  const { profile } = useAuth();
  const uid = profile?.uid ?? null;
  const role = profile?.role ?? null;
  const kelasId = profile?.kelasId ?? null;

  const [jadwal, setJadwal] = useState<Jadwal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Praktikan tetap bisa melihat jadwal dari kelasPraktikum (distribusiPraktikan)
  // meskipun belum memiliki kelasId pada profil lama.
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

    const stop =
      role === "asprak"
        ? subscribeJadwalAsprak(uid, onData, onError)
        : subscribeJadwal(kelasId, onData, onError, role === "praktikan" ? uid : null);

    return stop;
  }, [uid, role, kelasId, tanpaKelas]);

  return { jadwal, loading, error, tanpaKelas };
}
