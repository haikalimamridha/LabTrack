
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";

import { firestore } from "@/config/firebase";
import type { PenugasanAsprak } from "@/types/managementLab";

const COLLECTION = "penugasanAsprak";

// ============================================================
// ASSIGN ASPRAK TO SCHEDULE
// ============================================================

export async function tugaskanAsprak(
  input: Omit<PenugasanAsprak, "id" | "createdAt" | "updatedAt">
) {
  const id = `${input.uid}_${input.scheduleId}`;

  return setDoc(doc(firestore, COLLECTION, id), {
    ...input,
    aktif: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

// ============================================================
// READ - SCHEDULES ASSIGNED TO ASPRAK
// ============================================================

export function subscribeJadwalAsprak(
  uid: string,
  callback: (data: PenugasanAsprak[]) => void,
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
      const data: PenugasanAsprak[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as PenugasanAsprak[];

      callback(data);
    },
    (error) => onError?.(error)
  );
}

// ============================================================
// READ - ASPRAK ASSIGNED TO SCHEDULE
// ============================================================

export function subscribeAsprakJadwal(
  scheduleId: string,
  callback: (data: PenugasanAsprak[]) => void,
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
      const data: PenugasanAsprak[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as PenugasanAsprak[];

      callback(data);
    },
    (error) => onError?.(error)
  );
}

// ============================================================
// DEACTIVATE ASSIGNMENT
// ============================================================

export async function nonaktifkanPenugasanAsprak(id: string) {
  return updateDoc(doc(firestore, COLLECTION, id), {
    aktif: false,
    updatedAt: serverTimestamp(),
  });
}
