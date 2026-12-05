
import {
  addDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  where,
  doc,
  updateDoc,
  getDoc,
} from "@react-native-firebase/firestore";

import { firestore } from "@/config/firebase";

// ==============================
// TYPE
// ==============================

export type JadwalKelasPraktikum = {
  hari: string;
  jamMulai: string;
  jamSelesai: string;
  laboratoriumId: string;
  laboratoriumNama: string;
};

export type Asprak = {
  uid: string;
  nama: string;
  nim: string;
  email: string;
};

export type Praktikan = {
  // null berarti mahasiswa belum memiliki akun LabTrack.
  uid: string | null;
  nama: string;
  nim: string;
  email: string;
  statusAkun?: "terdaftar" | "belum_terdaftar";
};

export type KelasPraktikum = {
  id: string;
  nama: string;
  kode: string;
  mataPraktikumId: string;
  aktif: boolean;
  gracePeriod: number;
  jadwal?: JadwalKelasPraktikum;
  distribusiAsprak?: Asprak[];
  distribusiPraktikan?: Praktikan[];
  asprakIds?: string[];
  praktikanIds?: string[];
};

const kelasPraktikumRef = collection(firestore, "kelasPraktikum");

// ==============================
// TYPE BULK INSERT
// ==============================

export type BulkKelasJadwalRow = {
  kode: string;
  nama: string;
  gracePeriod: number;
  hari: string;
  jamMulai: string;
  jamSelesai: string;
  laboratoriumKode: string;
  laboratoriumId: string;
  laboratoriumNama: string;
};

export type BulkDistribusiRow = {
  nim: string;
  nama?: string;
  email?: string;
  kodeKelas: string;
};

export type BulkResult = {
  berhasil: number;
  gagal: number;
  detail: {
    baris: number;
    data: string;
    status: "berhasil" | "gagal";
    pesan: string;
  }[];
};

// ==============================
// UTILITAS
// ==============================

const normalisasi = (value: string) =>
  value.trim().toLowerCase();

const waktuValid = (mulai: string, selesai: string) =>
  /^\d{2}:\d{2}$/.test(mulai) &&
  /^\d{2}:\d{2}$/.test(selesai) &&
  mulai < selesai;

// ==============================
// CEK DUPLIKAT
// ==============================

export async function cekKelasPraktikumDuplikat(
  mataPraktikumId: string,
  kode: string
): Promise<boolean> {
  const q = query(
    kelasPraktikumRef,
    where("mataPraktikumId", "==", mataPraktikumId)
  );

  const snapshot = await getDocs(q);
  const kodeNormalized = kode.trim().toLowerCase();

  return snapshot.docs.some((document) => {
    const data = document.data();

    return String(data.kode ?? "").trim().toLowerCase() === kodeNormalized;
  });
}

// ==============================
// TAMBAH KELAS PRAKTIKUM
// ==============================

export async function tambahKelasPraktikum(data: {
  nama: string;
  kode: string;
  mataPraktikumId: string;
  gracePeriod: number;
}) {
  const nama = data.nama.trim();
  const kode = data.kode.trim();
  const mataPraktikumId = data.mataPraktikumId.trim();
  const gracePeriod = data.gracePeriod;

  if (!nama || !kode || !mataPraktikumId) {
    throw new Error("Data kelas belum lengkap.");
  }

  if (!Number.isInteger(gracePeriod) || gracePeriod < 0) {
    throw new Error(
      "Grace Period harus berupa angka bulat dan tidak boleh negatif."
    );
  }

  const duplikat = await cekKelasPraktikumDuplikat(
    mataPraktikumId,
    kode
  );

  if (duplikat) {
    throw new Error("Kode kelas sudah digunakan pada mata praktikum ini.");
  }

  const docRef = await addDoc(kelasPraktikumRef, {
    nama,
    kode,
    mataPraktikumId,
    gracePeriod,
    aktif: true,
    asprakIds: [],
    praktikanIds: [],
    createdAt: serverTimestamp(),
  });

  return docRef.id;
}

// ==============================
// GET KELAS BERDASARKAN MATA PRAKTIKUM
// ==============================

export async function getKelasPraktikumByMataPraktikum(
  mataPraktikumId: string
): Promise<KelasPraktikum[]> {
  const q = query(
    kelasPraktikumRef,
    where("mataPraktikumId", "==", mataPraktikumId),
    where("aktif", "==", true)
  );

  const snapshot = await getDocs(q);

  return snapshot.docs.map((document) => {
    const data = document.data();

    return {
      id: document.id,
      nama: data.nama,
      kode: data.kode,
      mataPraktikumId: data.mataPraktikumId,
      aktif: data.aktif,
      gracePeriod: data.gracePeriod ?? 0,
      jadwal: data.jadwal,
      distribusiAsprak: data.distribusiAsprak ?? [],
      distribusiPraktikan: data.distribusiPraktikan ?? [],
    };
  });
}

// ==============================
// GET SEMUA KELAS PRAKTIKUM AKTIF
// ==============================

export async function getSemuaKelasPraktikumAktif(): Promise<KelasPraktikum[]> {
  const q = query(
    kelasPraktikumRef,
    where("aktif", "==", true)
  );

  const snapshot = await getDocs(q);

  return snapshot.docs.map((document) => {
    const data = document.data();

    return {
      id: document.id,
      nama: data.nama,
      kode: data.kode,
      mataPraktikumId: data.mataPraktikumId,
      aktif: data.aktif,
      gracePeriod: data.gracePeriod ?? 0,
      jadwal: data.jadwal,
      distribusiAsprak: data.distribusiAsprak ?? [],
      distribusiPraktikan: data.distribusiPraktikan ?? [],
    };
  });
}

// ==============================
// SIMPAN JADWAL & LABORATORIUM
// ==============================

export async function simpanJadwalKelasPraktikum(
  id: string,
  jadwal: JadwalKelasPraktikum
) {
  await updateDoc(doc(firestore, "kelasPraktikum", id), {
    jadwal,
  });
}

// ==============================
// GET KELAS PRAKTIKUM BY ID
// ==============================

export async function getKelasPraktikumById(
  id: string
): Promise<KelasPraktikum | null> {
  const snapshot = await getDoc(doc(firestore, "kelasPraktikum", id));

  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data();

  return {
    id: snapshot.id,
    nama: data.nama,
    kode: data.kode,
    mataPraktikumId: data.mataPraktikumId,
    aktif: data.aktif,
    gracePeriod: data.gracePeriod ?? 0,
    jadwal: data.jadwal,
    distribusiAsprak: data.distribusiAsprak ?? [],
    distribusiPraktikan: data.distribusiPraktikan ?? [],
  };
}

// ==============================
// GET SEMUA USER ASPRAK
// ==============================

export async function getSemuaAsprak(): Promise<Asprak[]> {
  const usersRef = collection(firestore, "users");
  const q = query(usersRef, where("role", "==", "asprak"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((document) => {
    const data = document.data();

    return {
      uid: data.uid || document.id,
      nama: data.nama || "",
      nim: data.nim || "",
      email: data.email || "",
    };
  });
}

// ==============================
// SIMPAN DISTRIBUSI ASPRAK
// ==============================

export async function simpanDistribusiAsprak(
  id: string,
  daftarAsprak: Asprak[]
) {
  await updateDoc(doc(firestore, "kelasPraktikum", id), {
    distribusiAsprak: daftarAsprak.map((asprak) => ({
      uid: asprak.uid,
      nama: asprak.nama,
      nim: asprak.nim,
      email: asprak.email,
    })),
    asprakIds: daftarAsprak.map((asprak) => asprak.uid).filter(Boolean),
  });
}

// ==============================
// GET SEMUA USER PRAKTIKAN
// ==============================

export async function getSemuaPraktikan(): Promise<Praktikan[]> {
  const usersRef = collection(firestore, "users");
  const q = query(usersRef, where("role", "==", "praktikan"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((document) => {
    const data = document.data();

    return {
      uid: data.uid || document.id,
      nama: data.nama || "",
      nim: data.nim || "",
      email: data.email || "",
      statusAkun: "terdaftar",
    };
  });
}

// ==============================
// SIMPAN DISTRIBUSI PRAKTIKAN
// ==============================

export async function simpanDistribusiPraktikan(
  id: string,
  daftarPraktikan: Praktikan[]
) {
  await updateDoc(doc(firestore, "kelasPraktikum", id), {
    distribusiPraktikan: daftarPraktikan.map((praktikan) => ({
      uid: praktikan.uid ?? null,
      nama: praktikan.nama,
      nim: praktikan.nim,
      email: praktikan.email,
      statusAkun:
        praktikan.uid && praktikan.statusAkun !== "belum_terdaftar"
          ? "terdaftar"
          : "belum_terdaftar",
    })),
    praktikanIds: daftarPraktikan
      .map((praktikan) => praktikan.uid)
      .filter((uid): uid is string => Boolean(uid)),
  });
}
// ======================================================
// BULK 1: TAMBAH KELAS + JADWAL + LABORATORIUM
// ======================================================

export async function bulkTambahKelasDenganJadwal(
  mataPraktikumId: string,
  rows: BulkKelasJadwalRow[]
): Promise<BulkResult> {
  const result: BulkResult = {
    berhasil: 0,
    gagal: 0,
    detail: [],
  };

  const kodeDalamFile = new Set<string>();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const kodeNormalized = normalisasi(row.kode);

    try {
      if (
        !row.kode.trim() ||
        !row.nama.trim() ||
        !mataPraktikumId.trim()
      ) {
        throw new Error("Kode, nama, atau mata praktikum kosong.");
      }

      if (kodeDalamFile.has(kodeNormalized)) {
        throw new Error("Kode kelas duplikat dalam file.");
      }

      kodeDalamFile.add(kodeNormalized);

      if (
        !Number.isInteger(row.gracePeriod) ||
        row.gracePeriod < 0
      ) {
        throw new Error("Grace Period tidak valid.");
      }

      if (!row.hari.trim()) {
        throw new Error("Hari praktikum belum diisi.");
      }

      if (!waktuValid(row.jamMulai, row.jamSelesai)) {
        throw new Error("Format atau rentang waktu tidak valid.");
      }

      if (!row.laboratoriumId || !row.laboratoriumNama) {
        throw new Error("Laboratorium belum valid.");
      }

      const duplikat = await cekKelasPraktikumDuplikat(
        mataPraktikumId,
        row.kode
      );

      if (duplikat) {
        throw new Error(`Kode ${row.kode} sudah terdaftar.`);
      }

      await addDoc(kelasPraktikumRef, {
        nama: row.nama.trim(),
        kode: row.kode.trim(),
        mataPraktikumId,
        gracePeriod: row.gracePeriod,
        aktif: true,
        asprakIds: [],
        praktikanIds: [],
        jadwal: {
          hari: row.hari.trim(),
          jamMulai: row.jamMulai,
          jamSelesai: row.jamSelesai,
          laboratoriumId: row.laboratoriumId,
          laboratoriumNama: row.laboratoriumNama,
        },
        createdAt: serverTimestamp(),
      });

      result.berhasil++;

      result.detail.push({
        baris: i + 1,
        data: row.kode,
        status: "berhasil",
        pesan: "Kelas dan jadwal berhasil dibuat.",
      });
    } catch (error: any) {
      result.gagal++;

      result.detail.push({
        baris: i + 1,
        data: row.kode || "(tanpa kode)",
        status: "gagal",
        pesan: error?.message ?? "Gagal menyimpan kelas.",
      });
    }
  }

  return result;
}

// ======================================================
// BULK DISTRIBUSI PRAKTIKAN / ASPRAK
// ======================================================

async function bulkDistribusi(
  rows: BulkDistribusiRow[],
  role: "praktikan" | "asprak"
): Promise<BulkResult> {
  const result: BulkResult = { berhasil: 0, gagal: 0, detail: [] };

  // Ambil seluruh profil agar NIM milik role lain tidak dianggap pending.
  const usersSnapshot = await getDocs(collection(firestore, "users"));
  const allUsers = usersSnapshot.docs.map((document) => {
    const data = document.data();
    return {
      uid: String(data.uid || document.id),
      nama: String(data.nama || ""),
      nim: String(data.nim || ""),
      email: String(data.email || ""),
      role: String(data.role || ""),
    };
  });

  const kelasSnapshot = await getDocs(kelasPraktikumRef);
  const kelasList: KelasPraktikum[] = kelasSnapshot.docs.map((document) => {
    const data = document.data();
    return {
      id: document.id,
      nama: data.nama,
      kode: data.kode,
      mataPraktikumId: data.mataPraktikumId,
      aktif: data.aktif,
      gracePeriod: data.gracePeriod ?? 0,
      jadwal: data.jadwal,
      distribusiAsprak: data.distribusiAsprak ?? [],
      distribusiPraktikan: data.distribusiPraktikan ?? [],
    };
  });

  const kelasByKode = new Map<string, KelasPraktikum>();
  const kodeAmbigu = new Set<string>();
  kelasList.filter((k) => k.aktif).forEach((kelas) => {
    const key = normalisasi(kelas.kode);
    if (kelasByKode.has(key)) kodeAmbigu.add(key);
    else kelasByKode.set(key, kelas);
  });

  const userByNim = new Map<string, (typeof allUsers)[number]>();
  allUsers.forEach((user) => {
    if (user.nim) userByNim.set(normalisasi(user.nim), user);
  });

  type DistribusiEntry = {
    uid: string | null;
    nama: string;
    nim: string;
    email: string;
    statusAkun?: "terdaftar" | "belum_terdaftar";
  };

  const staged = new Map<string, {
    kelas: KelasPraktikum;
    daftar: DistribusiEntry[];
    rows: { baris: number; data: string; nim: string }[];
  }>();

  const nimDalamFile = new Set<string>();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const dataLabel = row.nim || "(tanpa NIM)";

    try {
      const nim = normalisasi(row.nim ?? "");
      const kodeKelas = normalisasi(row.kodeKelas ?? "");

      if (!nim || !kodeKelas) throw new Error("NIM dan kode kelas wajib diisi.");
      if (nimDalamFile.has(nim)) throw new Error("NIM duplikat dalam file CSV.");
      if (kodeAmbigu.has(kodeKelas)) throw new Error("Kode kelas ambigu. Periksa kode kelas di database.");

      const kelas = kelasByKode.get(kodeKelas);
      if (!kelas || !kelas.aktif) throw new Error("Kelas tidak ditemukan atau tidak aktif.");

      const matchedUser = userByNim.get(nim);
      if (matchedUser && matchedUser.role !== role) {
        throw new Error(`NIM sudah terdaftar dengan role ${matchedUser.role}, bukan ${role}.`);
      }
      const user = matchedUser;
      if (!user && role === "asprak") {
        throw new Error(`Asprak dengan NIM ${row.nim} belum memiliki akun.`);
      }
      if (!user && role === "praktikan" && !(row.nama ?? "").trim()) {
        throw new Error("Nama wajib diisi untuk Praktikan yang belum memiliki akun.");
      }

      const entry: DistribusiEntry = user
        ? {
            uid: user.uid,
            nama: user.nama || (row.nama ?? "").trim(),
            nim: user.nim,
            email: user.email || "",
            ...(role === "praktikan" ? { statusAkun: "terdaftar" as const } : {}),
          }
        : {
            uid: null,
            nama: (row.nama ?? "").trim(),
            nim: row.nim.trim(),
            email: (row.email ?? "").trim(),
            statusAkun: "belum_terdaftar",
          };

      const daftarDiKelasLain = kelasList.find((kelasLain) => {
        if (kelasLain.id === kelas.id) return false;
        const daftar = role === "praktikan"
          ? kelasLain.distribusiPraktikan ?? []
          : kelasLain.distribusiAsprak ?? [];
        return daftar.some((item) =>
          normalisasi(item.nim ?? "") === nim ||
          (!!entry.uid && item.uid === entry.uid)
        );
      });
      if (daftarDiKelasLain) {
        throw new Error(`NIM sudah terdistribusi ke kelas ${daftarDiKelasLain.kode}.`);
      }

      const current = staged.get(kelas.id);
      if (current) {
        if (current.daftar.some((item) => normalisasi(item.nim) === nim)) {
          throw new Error("NIM sudah ada dalam distribusi kelas ini.");
        }
        current.daftar.push(entry);
        current.rows.push({ baris: i + 1, data: dataLabel, nim });
      } else {
        const existing = (role === "praktikan"
          ? kelas.distribusiPraktikan ?? []
          : kelas.distribusiAsprak ?? []) as DistribusiEntry[];

        if (existing.some((item) =>
          normalisasi(item.nim ?? "") === nim ||
          (!!entry.uid && item.uid === entry.uid)
        )) {
          throw new Error("NIM sudah terdaftar pada kelas ini.");
        }

        staged.set(kelas.id, {
          kelas,
          daftar: [...existing, entry],
          rows: [{ baris: i + 1, data: dataLabel, nim }],
        });
      }

      nimDalamFile.add(nim);
    } catch (error: any) {
      result.gagal++;
      result.detail.push({
        baris: i + 1,
        data: dataLabel,
        status: "gagal",
        pesan: error?.message ?? "Data tidak valid.",
      });
    }
  }

  for (const [kelasId, item] of staged.entries()) {
    try {
      const field = role === "praktikan" ? "distribusiPraktikan" : "distribusiAsprak";
      const idsField = role === "praktikan" ? "praktikanIds" : "asprakIds";
      await updateDoc(doc(firestore, "kelasPraktikum", kelasId), {
        [field]: item.daftar.map((entry) => ({
          uid: entry.uid,
          nama: entry.nama,
          nim: entry.nim,
          email: entry.email,
          ...(role === "praktikan"
            ? { statusAkun: entry.uid ? "terdaftar" : "belum_terdaftar" }
            : {}),
        })),
        [idsField]: item.daftar
          .map((entry) => entry.uid)
          .filter((uid): uid is string => Boolean(uid)),
      });

      result.berhasil += item.rows.length;
      item.rows.forEach((row) => {
        const entry = item.daftar.find((e) => normalisasi(e.nim) === row.nim);
        result.detail.push({
          baris: row.baris,
          data: row.data,
          status: "berhasil",
          pesan: role === "praktikan" && !entry?.uid
            ? `Ditambahkan ke ${item.kelas.kode} sebagai pending registration.`
            : `Berhasil didistribusikan ke ${item.kelas.kode}.`,
        });
      });
    } catch (error: any) {
      result.gagal += item.rows.length;
      item.rows.forEach((row) => result.detail.push({
        baris: row.baris,
        data: row.data,
        status: "gagal",
        pesan: error?.message ?? "Gagal menyimpan distribusi ke Firebase.",
      }));
    }
  }

  result.detail.sort((a, b) => a.baris - b.baris);
  return result;
}

// ======================================================
// BULK 2: DISTRIBUSI PRAKTIKAN
// ======================================================

export async function bulkDistribusiPraktikan(
  rows: BulkDistribusiRow[]
): Promise<BulkResult> {
  return bulkDistribusi(rows, "praktikan");
}

// ======================================================
// BULK 3: DISTRIBUSI ASPRAK
// ======================================================

export async function bulkDistribusiAsprak(
  rows: BulkDistribusiRow[]
): Promise<BulkResult> {
  return bulkDistribusi(rows, "asprak");
}