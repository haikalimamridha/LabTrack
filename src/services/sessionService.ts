import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where
} from "@react-native-firebase/firestore";

import { API_BASE_URL } from "@/config/api";
import { getIdToken } from "@react-native-firebase/auth";

import { auth, firestore } from "@/config/firebase";
import type { UserProfile } from "@/context/AuthContext";

// ---------------------------------------------------------------------------
// Tipe
// ---------------------------------------------------------------------------

// Di database status disimpan dalam bahasa Inggris (dipakai Security Rules),
// di UI dipetakan ke label Indonesia agar layar yang sudah ada tidak berubah.
export type StatusDb = "draft" | "open" | "closed";
export type StatusSesi = "Belum Dibuka" | "Sedang Berlangsung" | "Selesai";
export type ModePraktikum = "online" | "offline";

const LABEL_STATUS: Record<StatusDb, StatusSesi> = {
  draft: "Belum Dibuka",
  open: "Sedang Berlangsung",
  closed: "Selesai",
};

export type Hasil = { ok: boolean; pesan: string };

/** Toleransi keterlambatan bawaan (menit) bila sesi belum punya pengaturan sendiri. */
export const GRACE_DEFAULT_MENIT = 10;

export type Sesi = {
  id: string; // ID dokumen Firestore (sebelumnya number)
  kelasId: string;
  mataPraktikumId: string;
  mataPraktikum: string; // nama untuk tampilan
  kode: string; // opsional, kosong jika tidak ada
  kelas: string; // kode/nama kelas untuk tampilan, contoh "A"
  scheduleId: string | null;
  labId: string; 
  tanggal: string; // YYYY-MM-DD
  hari: string;
  waktuMulai: string;
  waktuSelesai: string;
  waktu?: string; // Kompatibilitas tampilan ("09.00 - 11.00")
  ruangan?: string; // Kompatibilitas nama ruangan/lab
  status: StatusSesi; // label UI
  statusDb: StatusDb; // nilai asli di database
  openedAt: Date | null;
  closedAt: Date | null;
  modePraktikum: ModePraktikum;
  radiusPresensi: number;
  startAt: Date | null; // waktu mulai sesi (patokan keterlambatan)
  gracePeriodMinutes: number; // toleransi keterlambatan (menit)
};

export type SesiInput = {
  kelasId: string;
  mataPraktikumId: string;
  mataPraktikum: string;
  kelas: string;
  kode?: string;
  scheduleId?: string | null;
  labId: string; 
  tanggal: string;
  hari: string;
  waktuMulai: string;
  waktuSelesai: string;
  modePraktikum?: ModePraktikum;
  radiusPresensi?: number;
  gracePeriodMinutes?: number;
  asprakIds?: string[]; // uid asprak penanggung jawab sesi
  waktu?: string;
  ruangan?: string;
};

export type Jadwal = {
  id: string;
  kelasId: string;
  mataPraktikumId: string;
  mataPraktikum: string;
  kode: string;
  kelas: string;
  labId: string; 
  hari: string;
  waktuMulai: string;
  waktuSelesai: string;
  asisten: string; // nama asprak (tampilan), diisi dari akun yang login
  asprakUid?: string; // uid asprak pembuat/penanggung jawab jadwal
  gracePeriod?: number;
};

export type JadwalInput = Omit<Jadwal, "id">;

export type Kehadiran = {
  id: string;
  sesiId: string;
  uid: string;
  nama: string;
  nim: string;
  status: string; // "hadir" (atau "izin" bila kelak dipakai)
  waktu: Date | null;
};

export type Peserta = { uid: string; nama: string; nim: string };

type Unsubscribe = () => void;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Data = { [field: string]: any };

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

// Firestore Timestamp -> Date (null jika belum terisi, mis. serverTimestamp pending)
const toDate = (v: unknown): Date | null =>
  v && typeof (v as { toDate?: unknown }).toDate === "function"
    ? (v as { toDate: () => Date }).toDate()
    : null;

function toSesi(id: string, d: Data): Sesi {
  const statusDb = (d.status as StatusDb) ?? "draft";
  const waktuMulai = d.waktuMulai ?? (d.waktu ? d.waktu.split(" - ")[0] : "");
  const waktuSelesai = d.waktuSelesai ?? (d.waktu ? d.waktu.split(" - ")[1] : "");
  const waktu = d.waktu ?? (waktuMulai && waktuSelesai ? `${waktuMulai} - ${waktuSelesai}` : "");

  return {
    id,
    kelasId: d.kelasId ?? "",
    mataPraktikumId: d.mataPraktikumId ?? "",
    mataPraktikum: d.mataPraktikum ?? "",
    kode: d.kode ?? "",
    kelas: d.kelas ?? "",
    scheduleId: d.scheduleId ?? null,
    tanggal: d.tanggal ?? "",
    hari: d.hari ?? "",
    labId: d.labId ?? "",
    waktuMulai,
    waktuSelesai,
    waktu,
    ruangan: d.ruangan ?? "",
    status: LABEL_STATUS[statusDb] ?? "Belum Dibuka",
    statusDb,
    openedAt: toDate(d.openedAt),
    closedAt: toDate(d.closedAt),
    modePraktikum: d.modePraktikum ?? "offline",
    radiusPresensi: d.radiusPresensi ?? 100,
    // Sesi lama belum punya startAt: hitung dari tanggal + waktu mulai.
    startAt: toDate(d.startAt) ?? hitungStartAt(d.tanggal ?? "", waktuMulai),
    gracePeriodMinutes: d.gracePeriodMinutes ?? GRACE_DEFAULT_MENIT,
  };
}

let mataPraktikumCache: Record<string, string> = {};

async function getMataPraktikumMap(
  requiredIds: string[] = [],
): Promise<Record<string, string>> {
  const missing = requiredIds.some((id) => id && !mataPraktikumCache[id]);
  if (Object.keys(mataPraktikumCache).length === 0 || missing) {
    try {
      const snap = await getDocs(collection(firestore, "mataPraktikum"));
      const next: Record<string, string> = {};
      snap.docs.forEach((d) => {
        const nama = d.data()?.nama;
        if (typeof nama === "string" && nama) {
          next[d.id] = nama;
        }
      });
      mataPraktikumCache = next;
    } catch {
      // Abaikan jika gagal memuat nama mata praktikum
    }
  }
  return mataPraktikumCache;
}

const hasJadwalAktif = (d: Data): boolean =>
  Boolean(d.jadwal?.hari && d.jadwal?.jamMulai && d.jadwal?.jamSelesai) ||
  Boolean(d.hari && d.waktuMulai && d.waktuSelesai);

function toJadwal(
  id: string,
  d: Data,
  mkMap: Record<string, string> = {},
): Jadwal {
  const jadwalObj = d.jadwal ?? {};
  const daftarAsprak: Data[] = Array.isArray(d.distribusiAsprak)
    ? d.distribusiAsprak
    : [];
  const asistenNama =
    d.asisten ||
    daftarAsprak
      .map((a) => a?.nama)
      .filter(Boolean)
      .join(", ");
  const asprakUid =
    d.asprakUid || daftarAsprak.find((a) => a?.uid)?.uid || undefined;

  return {
    id,
    kelasId: d.kelasId ?? id,
    mataPraktikumId: d.mataPraktikumId ?? "",
    mataPraktikum:
      d.mataPraktikum || mkMap[d.mataPraktikumId] || d.nama || "",
    kode: d.kode ?? "",
    kelas: d.kelas ?? d.nama ?? d.kode ?? "",
    labId: jadwalObj.laboratoriumId ?? d.labId ?? "",
    hari: jadwalObj.hari ?? d.hari ?? "",
    waktuMulai: jadwalObj.jamMulai ?? d.waktuMulai ?? "",
    waktuSelesai: jadwalObj.jamSelesai ?? d.waktuSelesai ?? "",
    asisten: asistenNama,
    asprakUid,
    gracePeriod: typeof d.gracePeriod === "number" ? d.gracePeriod : undefined,
  };
}

function toKehadiran(id: string, d: Data): Kehadiran {
  return {
    id,
    sesiId: d.sessionId ?? "",
    uid: d.uid ?? "",
    nama: d.nama ?? "",
    nim: d.nim ?? "",
    status: d.status ?? "hadir",
    waktu: toDate(d.createdAt),
  };
}

const BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

/** "2026-11-21" -> "21 November 2026" */
export function formatTanggal(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d || m > 12) return iso;
  return `${d} ${BULAN[m - 1]} ${y}`;
}

export const HARI = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
];

/** Waktu mulai sesi (ms) dari tanggal "YYYY-MM-DD" dan waktu "09.00 - 11.00". */
export const waktuMulaiSesi = (item: Sesi) => {
  const [tahun, bulan, hari] = item.tanggal.split("-").map(Number);
  const [jam, menit] = item.waktuMulai.split(":").map(Number);

  return new Date(
    tahun,
    bulan - 1,
    hari,
    jam,
    menit
  ).getTime();
};

/** Date waktu mulai dari tanggal "YYYY-MM-DD" dan waktu "HH:mm". null jika format salah. */
export function hitungStartAt(tanggal: string, waktuMulai: string): Date | null {
  const [tahun, bulan, hari] = tanggal.split("-").map(Number);
  const [jam, menit] = waktuMulai.split(":").map(Number);
  if (![tahun, bulan, hari, jam, menit].every(Number.isFinite)) return null;
  return new Date(tahun, bulan - 1, hari, jam, menit);
}

/**
 * Terlambat bila presensi SETELAH akhir masa toleransi (startAt + grace).
 * Presensi tepat di akhir toleransi dihitung tepat waktu (pakai ">", bukan ">=").
 * hadirAt harus waktu server (createdAt), bukan jam perangkat.
 */
export function hitungTerlambat(
  hadirAt: Date,
  sesi: Pick<Sesi, "startAt" | "gracePeriodMinutes">,
): boolean {
  if (!sesi.startAt) return false;
  const batas = sesi.startAt.getTime() + sesi.gracePeriodMinutes * 60_000;
  return hadirAt.getTime() > batas;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Beberapa tanggal terdekat (mulai hari ini) yang jatuh pada hari tertentu. */
export function tanggalHari(hari: string, jumlah = 6): string[] {
  const indeks = HARI.indexOf(hari);
  if (indeks < 0) return [];

  const target = (indeks + 1) % 7; // HARI mulai Senin, getDay() mulai Minggu = 0
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  while (d.getDay() !== target) d.setDate(d.getDate() + 1);

  const hasil: string[] = [];
  for (let i = 0; i < jumlah; i++) {
    hasil.push(
      `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`,
    );
    d.setDate(d.getDate() + 7);
  }
  return hasil;
}

/** Format wajib "09.00 - 11.00", jam selesai harus setelah jam mulai. */
export function waktuValid(w: string): boolean {
  const m = w.match(/^(\d{2})\.(\d{2})\s*-\s*(\d{2})\.(\d{2})$/);
  if (!m) return false;
  const [, h1, m1, h2, m2] = m.map(Number);
  if (h1 > 23 || h2 > 23 || m1 > 59 || m2 > 59) return false;
  return h2 * 60 + m2 > h1 * 60 + m1;
}

export function pesanError(
  e: unknown,
  pesanDitolak = "Akses ditolak.",
): string {
  const error = e as { code?: string; message?: string } | null;
  const code = error?.code ?? "";

  if (code.includes("permission-denied")) return pesanDitolak;

  if (code.includes("unavailable") || code.includes("network")) {
    return "Tidak dapat terhubung ke server. Periksa koneksi internet.";
  }

  if (error?.message) return error.message;

  return "Terjadi kesalahan. Coba lagi.";
}

// ---------------------------------------------------------------------------
// Jadwal
// ---------------------------------------------------------------------------

/** kelasId null = semua jadwal. Membaca dari koleksi `kelasPraktikum`. */
export function subscribeJadwal(
  kelasId: string | null,
  cb: (data: Jadwal[]) => void,
  onError: (e: Error) => void,
  uid?: string | null,
): Unsubscribe {
  const q = query(
    collection(firestore, "kelasPraktikum"),
    where("aktif", "==", true),
  );
  return onSnapshot(
    q,
    async (snap) => {
      const docs = snap.docs.filter((docSnap) => {
        const d = docSnap.data();
        if (!hasJadwalAktif(d)) return false;
        if (!kelasId && !uid) return true;

        const praktikanIds: string[] = Array.isArray(d.praktikanIds)
          ? d.praktikanIds
          : [];
        const distribusiPraktikan: Data[] = Array.isArray(d.distribusiPraktikan)
          ? d.distribusiPraktikan
          : [];

        const cocokUid =
          !!uid &&
          (praktikanIds.includes(uid) ||
            distribusiPraktikan.some((p) => p?.uid === uid));
        const cocokKelas =
          !!kelasId &&
          (docSnap.id === kelasId || d.kelasId === kelasId || d.kode === kelasId);

        return cocokUid || cocokKelas;
      });

      const mkIds = docs
        .map((docSnap) => docSnap.data().mataPraktikumId)
        .filter((id): id is string => typeof id === "string" && !!id);
      const mkMap = await getMataPraktikumMap(mkIds);

      cb(docs.map((d) => toJadwal(d.id, d.data(), mkMap)));
    },
    onError,
  );
}

/** Hanya jadwal milik asprak ini dari koleksi `kelasPraktikum` (FR-11). */
export function subscribeJadwalAsprak(
  uid: string,
  cb: (data: Jadwal[]) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  const q = query(
    collection(firestore, "kelasPraktikum"),
    where("aktif", "==", true),
  );
  return onSnapshot(
    q,
    async (snap) => {
      const docs = snap.docs.filter((docSnap) => {
        const d = docSnap.data();
        if (!hasJadwalAktif(d)) return false;

        const asprakIds: string[] = Array.isArray(d.asprakIds)
          ? d.asprakIds
          : [];
        const distribusiAsprak: Data[] = Array.isArray(d.distribusiAsprak)
          ? d.distribusiAsprak
          : [];

        return (
          asprakIds.includes(uid) ||
          distribusiAsprak.some((a) => a?.uid === uid) ||
          d.asprakUid === uid
        );
      });

      const mkIds = docs
        .map((docSnap) => docSnap.data().mataPraktikumId)
        .filter((id): id is string => typeof id === "string" && !!id);
      const mkMap = await getMataPraktikumMap(mkIds);

      cb(docs.map((d) => toJadwal(d.id, d.data(), mkMap)));
    },
    onError,
  );
}

/**
 * Listener jadwal berdasarkan laboratorium dari koleksi `kelasPraktikum`.
 */
export function subscribeJadwalLab(
  labId: string,
  cb: (data: Jadwal[]) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  const q = query(
    collection(firestore, "kelasPraktikum"),
    where("aktif", "==", true),
    where("jadwal.laboratoriumId", "==", labId),
  );

  return onSnapshot(
    q,
    async (snap) => {
      const docs = snap.docs.filter((docSnap) => hasJadwalAktif(docSnap.data()));
      const mkIds = docs
        .map((docSnap) => docSnap.data().mataPraktikumId)
        .filter((id): id is string => typeof id === "string" && !!id);
      const mkMap = await getMataPraktikumMap(mkIds);

      cb(docs.map((d) => toJadwal(d.id, d.data(), mkMap)));
    },
    onError,
  );
}

export const buatJadwal = (input: JadwalInput) =>
  addDoc(collection(firestore, "kelasPraktikum"), {
    nama: input.kelas,
    kode: input.kode || input.kelas,
    kelasId: input.kelasId,
    mataPraktikumId: input.mataPraktikumId,
    mataPraktikum: input.mataPraktikum,
    aktif: true,
    gracePeriod: input.gracePeriod ?? GRACE_DEFAULT_MENIT,
    jadwal: {
      hari: input.hari,
      jamMulai: input.waktuMulai,
      jamSelesai: input.waktuSelesai,
      laboratoriumId: input.labId,
      laboratoriumNama: "",
    },
    asprakIds: input.asprakUid ? [input.asprakUid] : [],
    distribusiAsprak: input.asprakUid
      ? [{ uid: input.asprakUid, nama: input.asisten, nim: "", email: "" }]
      : [],
    praktikanIds: [],
    createdAt: serverTimestamp(),
  });

export const ubahJadwal = (id: string, input: Partial<JadwalInput>) => {
  const payload: Data = {};
  if (input.kelas !== undefined) {
    payload.nama = input.kelas;
    payload.kelas = input.kelas;
  }
  if (input.kode !== undefined) payload.kode = input.kode || input.kelas;
  if (input.kelasId !== undefined) payload.kelasId = input.kelasId;
  if (input.mataPraktikumId !== undefined)
    payload.mataPraktikumId = input.mataPraktikumId;
  if (input.mataPraktikum !== undefined)
    payload.mataPraktikum = input.mataPraktikum;
  if (input.hari !== undefined) payload["jadwal.hari"] = input.hari;
  if (input.waktuMulai !== undefined)
    payload["jadwal.jamMulai"] = input.waktuMulai;
  if (input.waktuSelesai !== undefined)
    payload["jadwal.jamSelesai"] = input.waktuSelesai;
  if (input.labId !== undefined)
    payload["jadwal.laboratoriumId"] = input.labId;

  return updateDoc(doc(firestore, "kelasPraktikum", id), payload);
};

export const hapusJadwal = (id: string) =>
  deleteDoc(doc(firestore, "kelasPraktikum", id));

// ---------------------------------------------------------------------------
// Sesi
// ---------------------------------------------------------------------------

/** kelasId null = semua sesi (untuk asprak). Diurutkan tanggal terbaru dulu. */
export function subscribeSesi(
  kelasId: string | null,
  cb: (data: Sesi[]) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  const col = collection(firestore, "sessions");
  const q = kelasId ? query(col, where("kelasId", "==", kelasId)) : query(col);
  return onSnapshot(
    q,
    (snap) =>
      cb(
        snap.docs
          .map((d) => toSesi(d.id, d.data()))
          .sort((a, b) => b.tanggal.localeCompare(a.tanggal)),
      ),
    onError,
  );
}

/** Hanya sesi yang menjadi tanggung jawab asprak ini (FR-11). */
export function subscribeSesiAsprak(
  uid: string,
  cb: (data: Sesi[]) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  const q = query(
    collection(firestore, "sessions"),
    where("asprakIds", "array-contains", uid),
  );
  return onSnapshot(
    q,
    (snap) =>
      cb(
        snap.docs
          .map((d) => toSesi(d.id, d.data()))
          .sort((a, b) => b.tanggal.localeCompare(a.tanggal)),
      ),
    onError,
  );
}

/**
 * Listener sesi berdasarkan laboratorium.
 */
export function subscribeSesiLab(
  labId: string,
  cb: (data: Sesi[]) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  const q = query(
    collection(firestore, "sessions"),
    where("labId", "==", labId),
  );

  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => toSesi(d.id, d.data())));
    },
    onError,
  );
}

export const buatSesi = (input: SesiInput) =>
  addDoc(collection(firestore, "sessions"), {
    ...input,
    kode: input.kode ?? "",
    scheduleId: input.scheduleId ?? null,
    modePraktikum: input.modePraktikum ?? "offline",
    radiusPresensi: input.radiusPresensi ?? 100,
    startAt: hitungStartAt(input.tanggal, input.waktuMulai),
    gracePeriodMinutes: input.gracePeriodMinutes ?? GRACE_DEFAULT_MENIT,
    status: "draft" satisfies StatusDb,
    createdAt: serverTimestamp(),
  });

export const ubahSesiDb = (id: string, input: Partial<SesiInput>) =>
  updateDoc(doc(firestore, "sessions", id), input);

/** Menghapus sesi beserta seluruh catatan presensinya (agar tidak ada data yatim). */
export async function hapusSesiDb(id: string): Promise<void> {
  const snap = await getDocs(
    query(collection(firestore, "attendance"), where("sessionId", "==", id)),
  );
  await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  await deleteDoc(doc(firestore, "sessions", id));
}

export const bukaSesiDb = (id: string) =>
  updateDoc(doc(firestore, "sessions", id), {
    status: "open" satisfies StatusDb,
    openedAt: serverTimestamp(),
  });

export const tutupSesiDb = (id: string) =>
  updateDoc(doc(firestore, "sessions", id), {
    status: "closed" satisfies StatusDb,
    closedAt: serverTimestamp(),
  });

// ---------------------------------------------------------------------------
// Presensi
// ---------------------------------------------------------------------------

/** Rekap kehadiran satu sesi (untuk asprak). */
export function subscribeKehadiranSesi(
  sesiId: string,
  cb: (data: Kehadiran[]) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  const q = query(
    collection(firestore, "attendance"),
    where("sessionId", "==", sesiId),
  );
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => toKehadiran(d.id, d.data()))),
    onError,
  );
}

/** Seluruh presensi milik satu praktikan (untuk riwayat & menonaktifkan tombol). */
export function subscribeKehadiranSaya(
  uid: string,
  cb: (data: Kehadiran[]) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  const q = query(collection(firestore, "attendance"), where("uid", "==", uid));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => toKehadiran(d.id, d.data()))),
    onError,
  );
}

/** Daftar praktikan satu kelas, untuk menghitung "hadir X dari Y". */
export function subscribePesertaKelas(
  kelasId: string,
  cb: (data: Peserta[]) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  const q = query(
    collection(firestore, "users"),
    where("kelasId", "==", kelasId),
    where("role", "==", "praktikan"),
  );
  return onSnapshot(
    q,
    (snap) =>
      cb(
        snap.docs
          .map((d) => {
            const x = d.data();
            return { uid: d.id, nama: x.nama ?? "", nim: x.nim ?? "" };
          })
          .sort((a, b) => a.nim.localeCompare(b.nim)),
      ),
    onError,
  );
}


export async function catatKehadiran(
  sesi: Sesi,
  _profile: UserProfile
) {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error('Pengguna belum login.');
  }

  // Ambil Firebase ID Token untuk autentikasi backend.
  const token = await getIdToken(currentUser);

  const response = await fetch(`${API_BASE_URL}/api/presensi`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      sesiId: sesi.id,
    }),
  });
  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || 'Gagal mencatat presensi.'
    );
  }

  return result;
}