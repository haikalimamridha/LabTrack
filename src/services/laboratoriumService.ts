import {
  collection,
  addDoc,
  doc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
} from "@react-native-firebase/firestore";

import { firestore } from "@/config/firebase";

// TIPE LABORATORIUM
export type Laboratorium = {
  id: string;
  nama: string;
  kode: string;
  gedung: string;
  lantai: number;
  latitude: number;
  longitude: number;
  radiusPresensiMeter: number;
  gracePeriodMenit: number;
  deskripsi: string;
  aktif: boolean;
};

// INPUT LABORATORIUM
export type LaboratoriumInput = Omit<
  Laboratorium,
  "id"
>;

// COLLECTION
const COLLECTION = "laboratorium";

// LISTEN LABORATORIUM REALTIME
export function listenLaboratorium(
  callback: (data: Laboratorium[]) => void,
  onError?: (error: Error) => void
) {
  const labRef = collection(firestore, COLLECTION);

  return onSnapshot(
    labRef,
    (snapshot) => {
      const data: Laboratorium[] = snapshot.docs
        .map((item) => ({
          id: item.id,
          ...item.data(),
        }) as Laboratorium)
        .filter(
          (lab) =>
            lab.aktif &&
            Number.isFinite(lab.latitude) &&
            Number.isFinite(lab.longitude) &&
            (lab.latitude !== 0 || lab.longitude !== 0)
        );

      callback(data);
    },
    (error) => {
      onError?.(error);
    }
  );
}

// LISTEN SEMUA LABORATORIUM UNTUK PENGELOLAAN
export function listenSemuaLaboratorium(
  callback: (data: Laboratorium[]) => void,
  onError?: (error: Error) => void
) {
  const labRef = collection(firestore, COLLECTION);

  return onSnapshot(
    labRef,
    (snapshot) => {
      const data: Laboratorium[] = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }) as Laboratorium);

      callback(data);
    },
    (error) => {
      onError?.(error);
    }
  );
}

// TAMBAH LABORATORIUM
export async function tambahLaboratorium(
  input: LaboratoriumInput
) {
  return addDoc(collection(firestore, COLLECTION), {
    ...input,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

// EDIT LABORATORIUM
export async function ubahLaboratorium(
  id: string,
  input: Partial<LaboratoriumInput>
) {
  return updateDoc(doc(firestore, COLLECTION, id), {
    ...input,
    updatedAt: serverTimestamp(),
  });
}

// NONAKTIFKAN LABORATORIUM
export async function nonaktifkanLaboratorium(
  id: string
) {
  return updateDoc(doc(firestore, COLLECTION, id), {
    aktif: false,
    updatedAt: serverTimestamp(),
  });
}

// AKTIFKAN KEMBALI LABORATORIUM
export async function aktifkanLaboratorium(
  id: string
) {
  return updateDoc(doc(firestore, COLLECTION, id), {
    aktif: true,
    updatedAt: serverTimestamp(),
  });
}

// HAPUS LABORATORIUM PERMANEN
export async function hapusLaboratorium(id: string) {
  return deleteDoc(doc(firestore, COLLECTION, id));
}