import {
  collection, doc, getDocs, onSnapshot, query, runTransaction,
  serverTimestamp, where, writeBatch, updateDoc,
} from "@react-native-firebase/firestore";
import { firestore } from "@/config/firebase";
import type { PenempatanPraktikan } from "@/types/managementLab";

const COLLECTION = "penempatanPraktikan";
const HISTORI_COLLECTION = "historiPenempatanPraktikan";

type InputPenempatan = Omit<PenempatanPraktikan, "id" | "createdAt" | "updatedAt" | "tanggalMulai" | "tanggalSelesai" | "status"> & { status?: "pending" | "active" };

export function buatIdPenempatan(scheduleId: string, nim: string) {
  const nimAman = nim.trim().replace(/[^a-zA-Z0-9_-]/g, "_");
  return `${scheduleId}_${nimAman}`;
}

export async function tempatkanPraktikan(input: InputPenempatan) {
  const nim = input.nim.trim();
  if (!nim) throw new Error("NIM praktikan wajib diisi.");
  if (!input.scheduleId) throw new Error("Jadwal praktikum belum dipilih.");
  const id = buatIdPenempatan(input.scheduleId, nim);
  const ref = doc(firestore, COLLECTION, id);
  const historyRef = doc(collection(firestore, HISTORI_COLLECTION));
  const status = input.uid ? "active" : "pending";
  return runTransaction(firestore, async (tx) => {
    const existing = await tx.get(ref);
    if (existing.exists() && existing.data()?.aktif) throw new Error("Praktikan dengan NIM tersebut sudah terdaftar pada jadwal ini.");
    tx.set(ref, {
      ...input, nim, email: input.email?.trim().toLowerCase() ?? "", id, status,
      aktif: true, tanggalMulai: serverTimestamp(), tanggalSelesai: null,
      createdAt: existing.exists() ? existing.data()?.createdAt : serverTimestamp(), updatedAt: serverTimestamp(),
    });
    tx.set(historyRef, {
      uid: input.uid ?? null, nama: input.nama, nim, mataPraktikumId: input.mataPraktikumId,
      scheduleId: input.scheduleId, kodeJadwal: input.kodeJadwal ?? "", aksi: "penempatan", status,
      ditambahkanOleh: input.ditambahkanOleh, createdAt: serverTimestamp(),
    });
  });
}

export async function tempatkanPraktikanBulk(rows: InputPenempatan[]) {
  const result = { berhasil: 0, duplikat: 0, gagal: 0, errors: [] as string[] };
  for (const row of rows) {
    try { await tempatkanPraktikan(row); result.berhasil += 1; }
    catch (e: any) {
      const message = e?.message ?? "Gagal menyimpan enrollment.";
      if (message.includes("sudah terdaftar")) result.duplikat += 1;
      else result.gagal += 1;
      result.errors.push(`${row.nim}: ${message}`);
    }
  }
  return result;
}

export async function hubungkanEnrollmentPraktikan(nimInput: string, uid: string, emailInput?: string) {
  const nim = nimInput.trim(); const email = emailInput?.trim().toLowerCase() ?? "";
  if (!nim || !uid) return 0;
  const q = query(collection(firestore, COLLECTION), where("nim", "==", nim), where("uid", "==", null), where("aktif", "==", true));
  const snap = await getDocs(q); if (snap.empty) return 0;
  const batch = writeBatch(firestore); let linked = 0;
  snap.docs.forEach((item) => {
    const data = item.data(); const expectedEmail = String(data.email ?? "").trim().toLowerCase();
    if (expectedEmail && expectedEmail !== email) return;
    batch.update(item.ref, { uid, status: "active", updatedAt: serverTimestamp() }); linked += 1;
  });
  if (linked) await batch.commit();
  return linked;
}

export function subscribePraktikanJadwal(scheduleId: string, cb: (data: PenempatanPraktikan[]) => void, onError?: (e: Error) => void) {
  const q = query(collection(firestore, COLLECTION), where("scheduleId", "==", scheduleId), where("aktif", "==", true));
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })) as PenempatanPraktikan[]), (e) => onError?.(e));
}

export function subscribePenempatanSaya(uid: string, cb: (data: PenempatanPraktikan[]) => void, onError?: (e: Error) => void) {
  const q = query(collection(firestore, COLLECTION), where("uid", "==", uid), where("aktif", "==", true));
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })) as PenempatanPraktikan[]), (e) => onError?.(e));
}

export async function nonaktifkanPenempatanPraktikan(id: string) {
  return updateDoc(doc(firestore, COLLECTION, id), { aktif: false, tanggalSelesai: serverTimestamp(), updatedAt: serverTimestamp() });
}
