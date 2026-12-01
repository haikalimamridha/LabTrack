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
  uid: string;
  nama: string;
  nim: string;
  email: string;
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
};

const kelasPraktikumRef = collection(firestore, "kelasPraktikum");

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

  if (
    !Number.isInteger(gracePeriod) ||
    gracePeriod < 0
  ) {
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
      uid: praktikan.uid,
      nama: praktikan.nama,
      nim: praktikan.nim,
      email: praktikan.email,
    })),
  });
}