import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "@react-native-firebase/firestore";

import { API_BASE_URL } from "@/config/api";
import { getIdToken } from "@react-native-firebase/auth";

import { auth, firestore } from "@/config/firebase";
import type { UserProfile } from "@/context/AuthContext";
import { subscribePenempatanSaya } from "@/services/penempatanPraktikanService";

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
  asprakUid?: string; // kompatibilitas data jadwal lama
  kodeJadwal?: string;
  createdBy?: string;
  gracePeriodMinutes: number;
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

function toJadwal(id: string, d: Data): Jadwal {
  return {
    id,
    kelasId: d.kelasId ?? "",
    mataPraktikumId: d.mataPraktikumId ?? "",
    mataPraktikum: d.mataPraktikum ?? "",
    kode: d.kode ?? "",
    kelas: d.kelas ?? "",
    labId: d.labId ?? "",
    hari: d.hari ?? "",
    waktuMulai: d.waktuMulai ?? "",
    waktuSelesai: d.waktuSelesai ?? "",
    asisten: d.asisten ?? "",
    asprakUid: d.asprakUid ?? undefined,
    kodeJadwal: d.kodeJadwal ?? d.kode ?? "",
    createdBy: d.createdBy ?? undefined,
    gracePeriodMinutes: Number(d.gracePeriodMinutes ?? GRACE_DEFAULT_MENIT),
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

/** kelasId null = semua jadwal. */
export function subscribeJadwal(
  kelasId: string | null,
  cb: (data: Jadwal[]) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  const schedulesCol = collection(firestore, "schedules");
  const penugasanCol = collection(firestore, "penugasanAsprak");

  const jadwalQuery = kelasId
    ? query(schedulesCol, where("kelasId", "==", kelasId))
    : query(schedulesCol);

  const penugasanQuery = query(
    penugasanCol,
    where("aktif", "==", true),
  );

  let daftarJadwal: Jadwal[] = [];
  let daftarPenugasan: any[] = [];

  let jadwalLoaded = false;
  let penugasanLoaded = false;

  const emitData = () => {
    if (!jadwalLoaded || !penugasanLoaded) return;

    const hasil = daftarJadwal.map((jadwal) => {
      const penugasan = daftarPenugasan.filter(
        (item) => item.scheduleId === jadwal.id,
      );

      const namaAsprak = penugasan
        .map((item) => item.nama || item.nim || "Asprak")
        .join(", ");

      return {
        ...jadwal,
        asisten: namaAsprak,
        asprakUid: penugasan.length === 1
          ? penugasan[0].uid
          : undefined,
      };
    });

    cb(hasil);
  };

  const stopJadwal = onSnapshot(
    jadwalQuery,
    (snap) => {
      daftarJadwal = snap.docs.map((d) =>
        toJadwal(d.id, d.data()),
      );

      jadwalLoaded = true;
      emitData();
    },
    onError,
  );

  const stopPenugasan = onSnapshot(
    penugasanQuery,
    (snap) => {
      daftarPenugasan = snap.docs.map((d) => d.data());

      penugasanLoaded = true;
      emitData();
    },
    onError,
  );

  return () => {
    stopJadwal();
    stopPenugasan();
  };
}


/**
 * Listener jadwal berdasarkan enrollment aktif milik Praktikan.
 * Setiap scheduleId diambil secara langsung agar Security Rules
 * dapat memeriksa hak akses Praktikan terhadap dokumen tersebut.
 */
export function subscribeJadwalPenempatan(
  uid: string,
  cb: (data: Jadwal[]) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  const stopJadwal = new Map<string, Unsubscribe>();
  const jadwalPerId = new Map<string, Jadwal>();

  const emit = () => {
    cb(Array.from(jadwalPerId.values()));
  };

  const stopPenempatan = subscribePenempatanSaya(
    uid,
    (penempatan) => {
      const scheduleIds = new Set(
        penempatan
          .map((item) => item.scheduleId)
          .filter((id): id is string => Boolean(id)),
      );

      // Hentikan listener untuk enrollment yang sudah tidak aktif.
      for (const [scheduleId, stop] of stopJadwal.entries()) {
        if (!scheduleIds.has(scheduleId)) {
          stop();
          stopJadwal.delete(scheduleId);
          jadwalPerId.delete(scheduleId);
        }
      }

      // Pasang listener untuk setiap jadwal yang baru ditemukan.
      for (const scheduleId of scheduleIds) {
        if (stopJadwal.has(scheduleId)) continue;

        const stop = onSnapshot(
          doc(firestore, "schedules", scheduleId),
          (snap) => {
            if (snap.exists()) {
              jadwalPerId.set(
                scheduleId,
                toJadwal(snap.id, snap.data()),
              );
            } else {
              jadwalPerId.delete(scheduleId);
            }

            emit();
          },
          onError,
        );

        stopJadwal.set(scheduleId, stop);
      }

      // Jika Praktikan belum punya enrollment aktif.
      if (scheduleIds.size === 0) {
        jadwalPerId.clear();
        emit();
      }
    },
    onError,
  );

  return () => {
    stopPenempatan();
    stopJadwal.forEach((stop) => stop());
    stopJadwal.clear();
    jadwalPerId.clear();
  };
}

/** Hanya jadwal milik asprak ini (FR-11). */
export function subscribeJadwalAsprak(
  uid: string,
  cb: (data: Jadwal[]) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  // Jadwal Asprak ditentukan dari collection penugasanAsprak, bukan asprakUid
  // pada dokumen schedules. Setelah daftar penugasan berubah, ambil jadwal terkait.
  const tugasQuery = query(
    collection(firestore, "penugasanAsprak"),
    where("uid", "==", uid),
    where("aktif", "==", true),
  );
  let requestId = 0;
  return onSnapshot(tugasQuery, async (tugasSnap) => {
    const currentRequest = ++requestId;
    try {
      // Ambil nama Asprak dari dokumen penugasan, karena field `asisten`
      // pada schedules merupakan field lama dan tidak otomatis diperbarui.
      const namaPerJadwal = new Map<string, string[]>();
      tugasSnap.docs.forEach((tugas) => {
        const data = tugas.data();
        const scheduleId = String(data.scheduleId ?? "");
        if (!scheduleId) return;
        const nama = String(data.nama ?? "").trim();
        if (!nama) return;
        const daftarNama = namaPerJadwal.get(scheduleId) ?? [];
        if (!daftarNama.includes(nama)) daftarNama.push(nama);
        namaPerJadwal.set(scheduleId, daftarNama);
      });
      const ids = new Set(tugasSnap.docs.map((d) => String(d.data().scheduleId ?? "")).filter(Boolean));
      if (!ids.size) { cb([]); return; }
      const jadwalSnap = await getDocs(collection(firestore, "schedules"));
      if (currentRequest !== requestId) return;
      cb(jadwalSnap.docs
        .filter((d) => ids.has(d.id))
        .map((d) => {
          const jadwal = toJadwal(d.id, d.data());
          const namaAsprak = namaPerJadwal.get(d.id) ?? [];
          return { ...jadwal, asisten: namaAsprak.length ? namaAsprak.join(", ") : (jadwal.asisten || "Belum ditugaskan") };
        }));
    } catch (e) {
      onError(e as Error);
    }
  }, onError);
}

/**
 * Listener jadwal berdasarkan laboratorium.
 */
export function subscribeJadwalLab(
  labId: string,
  cb: (data: Jadwal[]) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  const q = query(
    collection(firestore, "schedules"),
    where("labId", "==", labId),
  );

  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => toJadwal(d.id, d.data())));
    },
    onError,
  );
}


/**
 * Mengubah format waktu HH:mm menjadi menit.
 */

function waktuKeMenit(waktu: string): number {
  const match = waktu.trim().match(/^(\d{1,2})[.:](\d{2})$/);

  if (!match) {
    throw new Error(`Format waktu tidak valid: ${waktu}`);
  }

  const jam = Number(match[1]);
  const menit = Number(match[2]);

  if (jam > 23 || menit > 59) {
    throw new Error(`Format waktu tidak valid: ${waktu}`);
  }

  return jam * 60 + menit;
}


/**
 * Memeriksa apakah jadwal bentrok dengan jadwal lain.
 * Jadwal bentrok jika hari dan lab sama serta waktunya beririsan.
 */

async function cekJadwalBentrok(
  input: Pick<JadwalInput, "hari" | "labId" | "waktuMulai" | "waktuSelesai">,
  excludeId?: string,
): Promise<void> {
  const snapshot = await getDocs(
    collection(firestore, "schedules"),
  );

  const mulaiBaru = waktuKeMenit(input.waktuMulai);
  const selesaiBaru = waktuKeMenit(input.waktuSelesai);

  console.log("=== DEBUG CEK JADWAL BENTROK ===");
  console.log("Input jadwal baru:", input);
  console.log("Jumlah jadwal terbaca:", snapshot.size);

  const jadwalBentrok = snapshot.docs.find((d) => {
    if (excludeId && d.id === excludeId) return false;

    const data = d.data();

    console.log("Membandingkan dengan:", {
      id: d.id,
      hari: data.hari,
      labId: data.labId,
      waktuMulai: data.waktuMulai,
      waktuSelesai: data.waktuSelesai,
    });

    const hariSama =
      String(data.hari ?? "").trim().toLowerCase() ===
      input.hari.trim().toLowerCase();

    const labSama = data.labId === input.labId;

    if (!hariSama || !labSama) return false;

    const mulaiLama = waktuKeMenit(data.waktuMulai);
    const selesaiLama = waktuKeMenit(data.waktuSelesai);

    const bentrok =
      mulaiBaru < selesaiLama &&
      selesaiBaru > mulaiLama;

    console.log("Hasil perbandingan:", {
      hariSama,
      labSama,
      mulaiBaru,
      selesaiBaru,
      mulaiLama,
      selesaiLama,
      bentrok,
    });

    return bentrok;
  });

  if (jadwalBentrok) {
    const data = jadwalBentrok.data();

    throw new Error(
      `Jadwal bentrok dengan jadwal ${data.mataPraktikum ?? "lainnya"} ` +
      `(${data.kelas ?? "-"}) di laboratorium yang sama, ` +
      `pada ${data.waktuMulai}–${data.waktuSelesai}.`,
    );
  }
}



export async function buatJadwal(input: JadwalInput) {
  const mulai = waktuKeMenit(input.waktuMulai);
  const selesai = waktuKeMenit(input.waktuSelesai);

  if (mulai >= selesai) {
    throw new Error("Jam selesai harus lebih besar dari jam mulai.");
  }

  // Periksa bentrok hari, laboratorium, dan waktu.
  await cekJadwalBentrok(input);

  return addDoc(collection(firestore, "schedules"), {
    ...input,
    gracePeriodMinutes:
      input.gracePeriodMinutes ?? GRACE_DEFAULT_MENIT,
    createdAt: serverTimestamp(),
  });
}


/**
 * Import jadwal secara atomik. Semua baris divalidasi terhadap jadwal lama
 * dan satu sama lain sebelum satu pun dokumen ditulis.
 */
export async function buatJadwalBulk(inputs: JadwalInput[]) {
  if (!inputs.length) throw new Error("Tidak ada baris jadwal untuk diimpor.");
  if (inputs.length > 450) throw new Error("Maksimal 450 jadwal per sekali import.");

  const snapshot = await getDocs(collection(firestore, "schedules"));
  const existing = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as any));
  const parsed = inputs.map((input, index) => {
    const mulai = waktuKeMenit(input.waktuMulai);
    const selesai = waktuKeMenit(input.waktuSelesai);
    if (mulai >= selesai) {
      throw new Error(`Baris ${index + 2}: jam selesai harus lebih besar dari jam mulai.`);
    }
    if (!input.kelas?.trim() || !input.mataPraktikumId || !input.labId || !input.hari) {
      throw new Error(`Baris ${index + 2}: data jadwal belum lengkap.`);
    }
    if (!Number.isInteger(input.gracePeriodMinutes) || input.gracePeriodMinutes < 0 || input.gracePeriodMinutes > 180) {
      throw new Error(`Baris ${index + 2}: grace period harus 0 sampai 180 menit.`);
    }
    return { input, mulai, selesai, line: index + 2 };
  });

  for (let i = 0; i < parsed.length; i++) {
    const a = parsed[i];
    const conflictExisting = existing.find((old) => {
      const sameDay = String(old.hari ?? "").trim().toLowerCase() === a.input.hari.trim().toLowerCase();
      if (!sameDay || old.labId !== a.input.labId) return false;
      const oldStart = waktuKeMenit(String(old.waktuMulai ?? ""));
      const oldEnd = waktuKeMenit(String(old.waktuSelesai ?? ""));
      return a.mulai < oldEnd && a.selesai > oldStart;
    });
    if (conflictExisting) {
      throw new Error(`Baris ${a.line}: bentrok dengan jadwal ${conflictExisting.mataPraktikum ?? "lainnya"} (Kelas ${conflictExisting.kelas ?? "-"}) ${conflictExisting.waktuMulai}–${conflictExisting.waktuSelesai}.`);
    }
    for (let j = 0; j < i; j++) {
      const b = parsed[j];
      const sameDay = a.input.hari.trim().toLowerCase() === b.input.hari.trim().toLowerCase();
      if (sameDay && a.input.labId === b.input.labId && a.mulai < b.selesai && a.selesai > b.mulai) {
        throw new Error(`Baris ${a.line}: bentrok dengan baris ${b.line} pada CSV (laboratorium dan waktunya sama/beririsan).`);
      }
    }
  }

  const batch = writeBatch(firestore);
  parsed.forEach(({ input }) => {
    const ref = doc(collection(firestore, "schedules"));
    batch.set(ref, {
      ...input,
      gracePeriodMinutes: input.gracePeriodMinutes ?? GRACE_DEFAULT_MENIT,
      createdAt: serverTimestamp(),
    });
  });
  await batch.commit();
  return inputs.length;
}


export async function ubahJadwal(
  id: string,
  input: Partial<JadwalInput>,
) {
  // Ambil jadwal yang sedang diedit.
  const jadwalRef = doc(firestore, "schedules", id);
  const jadwalSnap = await getDoc(jadwalRef);

  if (!jadwalSnap.exists()) {
    throw new Error("Jadwal tidak ditemukan.");
  }

  // Gabungkan data lama dengan perubahan baru.
  const jadwalLama = toJadwal(
    jadwalSnap.id,
    jadwalSnap.data(),
  );

  const jadwalBaru = {
    ...jadwalLama,
    ...input,
  };

  // Validasi rentang waktu.
  const mulai = waktuKeMenit(jadwalBaru.waktuMulai);
  const selesai = waktuKeMenit(jadwalBaru.waktuSelesai);

  if (mulai >= selesai) {
    throw new Error("Jam selesai harus lebih besar dari jam mulai.");
  }

  // Periksa bentrok, kecualikan jadwal yang sedang diedit.
  await cekJadwalBentrok(jadwalBaru, id);

  // Simpan perubahan.
  return updateDoc(jadwalRef, input);
}


export const hapusJadwal = (id: string) =>
  deleteDoc(doc(firestore, "schedules", id));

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


/**
 * Listener sesi berdasarkan beberapa scheduleId milik Praktikan.
 * Setiap jadwal dapat memiliki banyak sesi.
 */
export function subscribeSesiJadwal(
  scheduleIds: string[],
  cb: (data: Sesi[]) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  const ids = [...new Set(scheduleIds.filter(Boolean))];
  const stops: Unsubscribe[] = [];
  const sesiPerJadwal = new Map<string, Sesi[]>();

  const emit = () => {
    const gabungan = new Map<string, Sesi[] extends never ? never : Sesi>();

    sesiPerJadwal.forEach((daftar) => {
      daftar.forEach((sesi) => gabungan.set(sesi.id, sesi));
    });

    cb(
      Array.from(gabungan.values()).sort((a, b) =>
        b.tanggal.localeCompare(a.tanggal),
      ),
    );
  };

  if (ids.length === 0) {
    cb([]);
    return () => {};
  }

  ids.forEach((scheduleId) => {
    const q = query(
      collection(firestore, "sessions"),
      where("scheduleId", "==", scheduleId),
    );

    const stop = onSnapshot(
      q,
      (snap) => {
        sesiPerJadwal.set(
          scheduleId,
          snap.docs.map((d) => toSesi(d.id, d.data())),
        );
        emit();
      },
      onError,
    );

    stops.push(stop);
  });

  return () => {
    stops.forEach((stop) => stop());
  };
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