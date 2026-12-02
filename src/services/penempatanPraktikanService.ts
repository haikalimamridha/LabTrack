import {
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";

import { firestore } from "@/config/firebase";
import type { PenempatanPraktikan } from "@/types/managementLab";

const COLLECTION = "penempatanPraktikan";
const HISTORI_COLLECTION = "historiPenempatanPraktikan";

// =====================================================
// MENEMPATKAN PRAKTIKAN
// =====================================================

export async function tempatkanPraktikan(
  input: Omit<
    PenempatanPraktikan,
    "id" | "createdAt" | "updatedAt" | "tanggalMulai" | "tanggalSelesai"
  >
) {
  const id = `${input.uid}_${input.mataPraktikumId}`;

  const penempatanRef = doc(firestore, COLLECTION, id);
  const historiRef = doc(collection(firestore, HISTORI_COLLECTION));

  return runTransaction(firestore, async (transaction) => {
    const existing = await transaction.get(penempatanRef);

    if (existing.exists() && existing.data().aktif) {
      throw new Error(
        "Praktikan sudah memiliki penempatan aktif pada mata praktikum ini."
      );
    }

    transaction.set(penempatanRef, {
      ...input,
      id,
      aktif: true,
      tanggalMulai: serverTimestamp(),
      tanggalSelesai: null,
      createdAt: existing.exists()
        ? existing.data().createdAt
        : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    transaction.set(historiRef, {
      uid: input.uid,
      nama: input.nama,
      nim: input.nim,
      mataPraktikumId: input.mataPraktikumId,
      scheduleId: input.scheduleId,
      aksi: "penempatan",
      ditambahkanOleh: input.ditambahkanOleh,
      createdAt: serverTimestamp(),
    });
  });
}

// =====================================================
// REALTIME PRAKTIKAN DALAM SATU JADWAL
// =====================================================

export function subscribePraktikanJadwal(
  scheduleId: string,
  callback: (data: PenempatanPraktikan[]) => void,
  onError?: (error: Error) => void
) {
  const q = query(
    collection(firestore, COLLECTION),
    where("scheduleId", "==", scheduleId),
    where("aktif", "==", true)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const data: PenempatanPraktikan[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as PenempatanPraktikan[];

      callback(data);
    },
    (error) => onError?.(error)
  );
}

// =====================================================
// REALTIME PENEMPATAN AKTIF MILIK PRAKTIKAN
// =====================================================

export function subscribePenempatanSaya(
  uid: string,
  callback: (data: PenempatanPraktikan[]) => void,
  onError?: (error: Error) => void
) {
  const q = query(
    collection(firestore, COLLECTION),
    where("uid", "==", uid),
    where("aktif", "==", true)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const data: PenempatanPraktikan[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as PenempatanPraktikan[];

      callback(data);
    },
    (error) => onError?.(error)
  );
}

// =====================================================
// REALTIME HISTORI PENEMPATAN
// =====================================================

export function subscribeHistoriPenempatan(
  uid: string,
  callback: (data: any[]) => void,
  onError?: (error: Error) => void
) {
  const q = query(
    collection(firestore, HISTORI_COLLECTION),
    where("uid", "==", uid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const data = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));

      callback(data);
    },
    (error) => onError?.(error)
  );
}

// =====================================================
// PINDAH PRAKTIKAN KE JADWAL LAIN
// =====================================================

export async function pindahkanPraktikan(
  penempatanLamaId: string,
  penempatanBaru: Omit<
    PenempatanPraktikan,
    "id" | "createdAt" | "updatedAt" | "tanggalMulai" | "tanggalSelesai"
  >
) {
  const penempatanLamaRef = doc(
    firestore,
    COLLECTION,
    penempatanLamaId
  );

  const penempatanBaruRef = doc(
    firestore,
    COLLECTION,
    `${penempatanBaru.uid}_${penempatanBaru.mataPraktikumId}`
  );

  const historiRef = doc(collection(firestore, HISTORI_COLLECTION));

  return runTransaction(firestore, async (transaction) => {
    const penempatanLama = await transaction.get(penempatanLamaRef);

    if (!penempatanLama.exists()) {
      throw new Error("Penempatan lama tidak ditemukan.");
    }

    const dataLama = penempatanLama.data();

    if (!dataLama.aktif) {
      throw new Error("Penempatan lama sudah tidak aktif.");
    }

    if (dataLama.uid !== penempatanBaru.uid) {
      throw new Error("UID praktikan tidak sesuai.");
    }

    if (
      dataLama.mataPraktikumId !== penempatanBaru.mataPraktikumId
    ) {
      throw new Error(
        "Perpindahan hanya dapat dilakukan dalam mata praktikum yang sama."
      );
    }

    if (dataLama.scheduleId === penempatanBaru.scheduleId) {
      throw new Error(
        "Praktikan sudah berada pada jadwal tersebut."
      );
    }

    const target = await transaction.get(penempatanBaruRef);

    if (
      target.exists() &&
      target.data().aktif &&
      target.id !== penempatanLamaId
    ) {
      throw new Error(
        "Penempatan aktif praktikan sudah ditemukan."
      );
    }

    // Memperbarui dokumen penempatan aktif
    transaction.set(penempatanBaruRef, {
      ...penempatanBaru,
      id: penempatanBaruRef.id,
      aktif: true,
      tanggalMulai: serverTimestamp(),
      tanggalSelesai: null,
      createdAt: target.exists()
        ? target.data().createdAt
        : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Menghapus dokumen lama jika ID dokumennya berbeda
    if (penempatanLamaId !== penempatanBaruRef.id) {
      transaction.delete(penempatanLamaRef);
    }

    // Mencatat histori perpindahan
    transaction.set(historiRef, {
      uid: penempatanBaru.uid,
      nama: penempatanBaru.nama,
      nim: penempatanBaru.nim,
      mataPraktikumId: penempatanBaru.mataPraktikumId,
      scheduleIdLama: dataLama.scheduleId,
      scheduleIdBaru: penempatanBaru.scheduleId,
      aksi: "pemindahan",
      ditambahkanOleh: penempatanBaru.ditambahkanOleh,
      createdAt: serverTimestamp(),
    });
  });
}