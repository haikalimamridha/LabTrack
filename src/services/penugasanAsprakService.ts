import { collection, doc, getDocs, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from "@react-native-firebase/firestore";
import { firestore } from "@/config/firebase";
import type { PenugasanAsprak } from "@/types/managementLab";

const COLLECTION = "penugasanAsprak";
export async function tugaskanAsprak(input: Omit<PenugasanAsprak, "id" | "createdAt" | "updatedAt">) {
  const id = `${input.uid}_${input.scheduleId}`;
  return setDoc(doc(firestore, COLLECTION, id), { ...input, id, aktif: true, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}
export async function tugaskanAsprakBulk(rows: Array<Omit<PenugasanAsprak, "id" | "createdAt" | "updatedAt">>) {
  const result = { berhasil: 0, duplikat: 0, gagal: 0, errors: [] as string[] };
  for (const row of rows) {
    try {
      const snap = await getDocs(query(collection(firestore, COLLECTION), where("uid", "==", row.uid), where("scheduleId", "==", row.scheduleId), where("aktif", "==", true)));
      if (!snap.empty) { result.duplikat++; continue; }
      await tugaskanAsprak(row); result.berhasil++;
    } catch (e: any) { result.gagal++; result.errors.push(`${row.nim || row.nama}: ${e?.message ?? "Gagal menugaskan Asprak."}`); }
  }
  return result;
}
export function subscribeAsprakJadwal(scheduleId: string, cb: (data: PenugasanAsprak[]) => void, onError?: (e: Error) => void) {
  const q = query(collection(firestore, COLLECTION), where("scheduleId", "==", scheduleId), where("aktif", "==", true));
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })) as PenugasanAsprak[]), (e) => onError?.(e));
}
export function subscribeJadwalAsprak(uid: string, cb: (data: PenugasanAsprak[]) => void, onError?: (e: Error) => void) {
  const q = query(collection(firestore, COLLECTION), where("uid", "==", uid), where("aktif", "==", true));
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })) as PenugasanAsprak[]), (e) => onError?.(e));
}
export async function nonaktifkanPenugasanAsprak(id: string) {
  return updateDoc(doc(firestore, COLLECTION, id), { aktif: false, updatedAt: serverTimestamp() });
}
