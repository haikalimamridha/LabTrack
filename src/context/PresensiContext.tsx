
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  catatKehadiran,
  pesanError,
  subscribeKehadiranSaya,
  subscribeSesiJadwal,
  type Sesi,
} from "../services/sessionService";

import { subscribePenempatanSaya } from "../services/penempatanPraktikanService";
import { useAuth } from "./AuthContext";

export type Presensi = {
  sesiId: string;
  waktuHadir: string;
};

export type HasilPresensi = {
  ok: boolean;
  pesan: string;
  terlambat?: boolean;
  nominalDenda?: number;
  tagihanId?: string | null;
  waktuHadir?: string;
};

type PresensiContextType = {
  daftarSesi: Sesi[];
  riwayat: Presensi[];
  loading: boolean;
  error: string | null;
  sudahPresensi: (sesiId: string) => boolean;
  lakukanPresensi: (sesiId: string) => Promise<HasilPresensi>;
};

const PresensiContext = createContext<PresensiContextType | null>(null);

export function PresensiProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const uid = profile?.uid ?? null;
  const role = profile?.role ?? null;

  const [daftarSesi, setDaftarSesi] = useState<Sesi[]>([]);
  const [riwayat, setRiwayat] = useState<Presensi[]>([]);
  const [sesiSiap, setSesiSiap] = useState(false);
  const [riwayatSiap, setRiwayatSiap] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);

    if (!uid || role !== "praktikan") {
      setDaftarSesi([]);
      setRiwayat([]);
      setSesiSiap(true);
      setRiwayatSiap(true);
      return;
    }

    setDaftarSesi([]);
    setRiwayat([]);
    setSesiSiap(false);
    setRiwayatSiap(false);

    const onErr = (e: Error) => {
      console.error("Listener presensi gagal:", e);
      setError(pesanError(e, "Kamu tidak punya akses ke data ini."));
      setSesiSiap(true);
      setRiwayatSiap(true);
    };

    let stopSesiJadwal: (() => void) | null = null;

    // Ambil semua penempatan aktif milik Praktikan berdasarkan UID.
    const stopPenempatan = subscribePenempatanSaya(
      uid,
      (penempatan) => {
        const scheduleIds = [
          ...new Set(
            penempatan
              .filter(
                (item) =>
                  item.aktif &&
                  item.uid === uid &&
                  item.status === "active" &&
                  !!item.scheduleId,
              )
              .map((item) => item.scheduleId as string),
          ),
        ];

        // Hentikan listener jadwal sebelumnya jika enrollment berubah.
        stopSesiJadwal?.();

        setDaftarSesi([]);
        setSesiSiap(false);

        // Ambil semua sesi dari jadwal yang diikuti Praktikan.
        stopSesiJadwal = subscribeSesiJadwal(
          scheduleIds,
          (data) => {
            setDaftarSesi(data);
            setSesiSiap(true);
          },
          onErr,
        );
      },
      onErr,
    );

    // Riwayat presensi tetap berdasarkan UID.
    const stopRiwayat = subscribeKehadiranSaya(
      uid,
      (data) => {
        setRiwayat(
          data.map((k) => ({
            sesiId: k.sesiId,
            waktuHadir: (k.waktu ?? new Date()).toISOString(),
          })),
        );
        setRiwayatSiap(true);
      },
      onErr,
    );

    return () => {
      stopPenempatan();
      stopSesiJadwal?.();
      stopRiwayat();
    };
  }, [uid, role]);

  const sudahPresensi = (sesiId: string) =>
    riwayat.some((r) => r.sesiId === sesiId);

  const lakukanPresensi = async (
    sesiId: string,
  ): Promise<HasilPresensi> => {
    if (!profile) {
      return { ok: false, pesan: "Kamu belum login." };
    }

    const sesi = daftarSesi.find((s) => s.id === sesiId);

    if (!sesi) {
      return { ok: false, pesan: "Sesi tidak ditemukan." };
    }

    if (sesi.statusDb !== "open") {
      return {
        ok: false,
        pesan: "Presensi gagal: sesi tidak sedang dibuka.",
      };
    }

    if (sudahPresensi(sesiId)) {
      return {
        ok: false,
        pesan: "Presensi gagal: kamu sudah presensi di sesi ini.",
      };
    }

    try {
      const hasil = await catatKehadiran(sesi, profile);

      return {
        ok: true,
        pesan: hasil.message ?? "Presensi berhasil dicatat!",
        terlambat: hasil.data?.terlambat ?? false,
        nominalDenda: hasil.data?.nominalDenda ?? 0,
        tagihanId: hasil.data?.tagihanId ?? null,
        waktuHadir: hasil.data?.waktuHadir,
      };
    } catch (e) {
      console.error("Presensi gagal:", e);

      return {
        ok: false,
        pesan: pesanError(
          e,
          "Presensi gagal: sesi sudah ditutup atau kamu sudah presensi.",
        ),
      };
    }
  };

  return (
    <PresensiContext.Provider
      value={{
        daftarSesi,
        riwayat,
        loading: !(sesiSiap && riwayatSiap),
        error,
        sudahPresensi,
        lakukanPresensi,
      }}
    >
      {children}
    </PresensiContext.Provider>
  );
}

export function usePresensi() {
  const ctx = useContext(PresensiContext);

  if (!ctx) {
    throw new Error(
      "usePresensi harus dipakai di dalam PresensiProvider",
    );
  }

  return ctx;
}
